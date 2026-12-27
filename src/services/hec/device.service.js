import crypto from "node:crypto";
import mongoose from "mongoose";
import HecDevice from "../../core/entities/HecDevice.js";
import HecRun from "../../core/entities/HecRun.js";
import { QUOTA } from "../../api/config/hec.js";
import { HecError } from "./error.js";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const MAX_NAME = 100;

const text = (v, max) => (typeof v === "string" ? v.replace(/[\x00-\x1f\x7f]/g, " ").trim().replace(/\s+/g, " ").slice(0, max) : null);

export const publicView = d => ({ device_id: String(d._id), machine_name: d.machine_name, status: d.status });

/** Máy tự đăng ký. Gọi lại với đúng cặp mã cũ thì trả về chính máy đó. */
export const registerDevice = async (body, ip) => {
    const machine_name = text(body?.machine_name, MAX_NAME);
    const app_version = text(body?.app_version, 50), os_version = text(body?.os_version, 100);
    if (!UUID.test(body?.install_id ?? "") || !/^[0-9a-f]{64}$/.test(body?.token_sha256 ?? "") || !machine_name || app_version === null || os_version === null) {
        throw new HecError(422, "Thông tin máy không hợp lệ");
    }
    const { install_id, token_sha256 } = body;
    for (let attempt = 0; ; attempt++) {
        const rows = await HecDevice.find({ $or: [{ install_id }, { token_sha256 }] }).lean();
        if (rows.length) {
            const [d] = rows;
            if (rows.length > 1 || d.install_id !== install_id || d.token_sha256 !== token_sha256) {
                throw new HecError(409, "install_id hoặc mã đã gắn với máy khác");
            }
            await HecDevice.updateOne({ _id: d._id }, { $set: { machine_name, app_version, os_version, ip, last_seen_at: new Date() } });
            return publicView({ ...d, machine_name });
        }
        // Trùng tên hoặc IP với máy đã bị khóa thì phải chờ người quản trị duyệt
        const suspect = await HecDevice.exists({ status: "revoked", $or: [{ machine_name }, ...(ip ? [{ ip }] : [])] });
        try {
            const d = await HecDevice.create({ install_id, token_sha256, machine_name, app_version, os_version, ip, status: suspect ? "pending" : "approved", last_seen_at: new Date() });
            return publicView(d);
        } catch (err) {
            if (err.code !== 11000 || attempt) throw err;       // hai yêu cầu giống nhau tới cùng lúc: đọc lại
        }
    }
};

export const findByToken = token => HecDevice.findOne({ token_sha256: crypto.createHash("sha256").update(token).digest("hex") }).lean();

/** Ghi lần gọi gần nhất, tối đa mỗi phút một lần. Không đổi updatedAt vì đó không phải là thay đổi của máy. */
export const touch = device => {
    if (device.last_seen_at && Date.now() - device.last_seen_at < 60_000) return;
    HecDevice.updateOne({ _id: device._id }, { $set: { last_seen_at: new Date() } }, { timestamps: false }).catch(() => {});
};

const windowStart = () => new Date(Date.now() - QUOTA.hours * 3600e3);
export const ownerFilter = owner => (owner.device_id ? { device_id: owner.device_id } : { device_id: null, source: owner.source });

/** Chặn khi thêm lần chạy này sẽ vượt hạn mức; Retry-After là lúc đủ số liệu cũ ra khỏi cửa sổ 24 giờ. */
export const checkQuota = async (owner, values) => {
    const runs = await HecRun.find({ ...ownerFilter(owner), createdAt: { $gte: windowStart() } }, { createdAt: 1, value_count: 1 }).sort({ createdAt: 1 }).lean();
    let count = runs.length, total = runs.reduce((a, r) => a + (r.value_count ?? 0), 0);
    const over = () => count + 1 > QUOTA.runs || total + values > QUOTA.values;
    if (!over()) return;
    let freed = null;
    for (const r of runs) {
        count--; total -= r.value_count ?? 0; freed = r;
        if (!over()) break;
    }
    const wait = freed ? Math.ceil((freed.createdAt.getTime() + QUOTA.hours * 3600e3 - Date.now()) / 1000) : QUOTA.hours * 3600;
    throw new HecError(429, `Đã hết hạn mức ${QUOTA.hours} giờ của máy này`, { retryAfter: Math.max(wait, 1) });
};

/** Danh sách máy kèm mức dùng 24 giờ, cho trang quản trị. Không trả SHA-256 của mã và install_id. */
export const listDevices = async () => {
    const [devices, used, totals] = await Promise.all([
        HecDevice.find({}, { token_sha256: 0, install_id: 0 }).sort({ createdAt: -1 }).lean(),
        HecRun.aggregate([
            { $match: { createdAt: { $gte: windowStart() } } },
            { $group: { _id: { d: "$device_id", s: { $cond: ["$device_id", null, "$source"] } }, runs: { $sum: 1 }, values: { $sum: { $ifNull: ["$value_count", 0] } } } },
        ]),
        HecRun.aggregate([
            { $match: { status: "complete" } },
            { $group: { _id: { d: "$device_id", s: { $cond: ["$device_id", null, "$source"] } }, runs: { $sum: 1 }, last: { $max: "$completed_at" } } },
        ]),
    ]);
    const key = g => (g._id.d ? String(g._id.d) : `tay:${g._id.s ?? ""}`);
    const usedBy = new Map(used.map(g => [key(g), g])), totalBy = new Map(totals.map(g => [key(g), g]));
    const usage = k => ({
        used_values: usedBy.get(k)?.values ?? 0, used_runs: usedBy.get(k)?.runs ?? 0,
        total_runs: totalBy.get(k)?.runs ?? 0, last_run_at: totalBy.get(k)?.last ?? null,
    });
    // Mã cấp tay không có bản ghi máy nhưng vẫn cần thấy là có máy đang gửi bằng mã đó
    const manual = [...new Set([...usedBy.keys(), ...totalBy.keys()])].filter(k => k.startsWith("tay:"))
        .map(k => ({ _id: null, machine_name: k.slice(4), manual: true, status: "approved", ...usage(k) }));
    return {
        quota: QUOTA,
        items: [...devices.map(d => ({ ...d, manual: false, ...usage(String(d._id)) })), ...manual],
    };
};

export const setDeviceStatus = async (id, status) => {
    const before = mongoose.isValidObjectId(id) ? await HecDevice.findByIdAndUpdate(id, { $set: { status } }, { returnDocument: "before" }).lean() : null;
    if (!before) throw new HecError(404, "Không có máy này");
    const after = await HecDevice.findById(id, { token_sha256: 0, install_id: 0 }).lean();
    return { before, after };
};
