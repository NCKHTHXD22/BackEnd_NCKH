import crypto from "node:crypto";
import mongoose from "mongoose";
import HecRun from "../core/entities/HecRun.js";
import HecSeries from "../core/entities/HecSeries.js";
import HecChunk from "../core/entities/HecChunk.js";
import { HecError } from "./hec/error.js";
import { checkQuota, ownerFilter } from "./hec/device.service.js";
import { suggestLake } from "./hec/lakes.js";
import { checkRun } from "./hec/checks.js";

export { HecError };

const MAX_VALUES = 1_000_000;           // tổng số giá trị của một lần chạy
const MAX_SERIES = 2_000;
const MAX_VALUES_PER_CHUNK = 100_000;
const TRANSPORT_KEYS = ["payload_sha256", "chunk_count", "values_per_chunk"];

// ---------------------------------------------------------------- JSON giữ nguyên cách viết số
// Plugin băm JSON do Python tạo ra (12.0, 1e-05). JSON.parse rồi stringify sẽ thành 12 và 0.00001 nên
// SHA-256 không khớp. Ở đây mỗi số được giữ dưới dạng chuỗi có tiền tố NUL, đổi sang Number sau.
const NUM = "\u0000";
const TOKEN = /"[^"\\]*(?:\\.[^"\\]*)*"|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g;

export const parseRaw = text => {
    try {
        return JSON.parse(text.replace(TOKEN, t => (t[0] === '"' ? t : `"\\u0000${t}"`)));
    } catch {
        throw new HecError(400, "JSON không hợp lệ");
    }
};

export const toPlain = node => {
    if (typeof node === "string") return node.startsWith(NUM) ? Number(node.slice(1)) : node;
    if (Array.isArray(node)) return node.map(toPlain);
    if (node && typeof node === "object") return Object.fromEntries(Object.entries(node).map(([k, v]) => [k, toPlain(v)]));
    return node;
};

/** Giống json.dumps(sort_keys=True, separators=(",", ":"), ensure_ascii=False) của Python. */
export const canonical = node => {
    if (typeof node === "string") return node.startsWith(NUM) ? node.slice(1) : JSON.stringify(node);
    if (Array.isArray(node)) return `[${node.map(canonical).join(",")}]`;
    if (node && typeof node === "object") {
        const keys = Object.keys(node).sort((a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b)));
        return `{${keys.map(k => `${JSON.stringify(k)}:${canonical(node[k])}`).join(",")}}`;
    }
    return JSON.stringify(node);
};

// ---------------------------------------------------------------- Kiểm tra dữ liệu
const need = (ok, message) => { if (!ok) throw new HecError(422, message); };
const isInt = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
const isText = v => typeof v === "string" && v.length > 0 && v.length <= 200;
// Bắt buộc có múi giờ, nếu không server đặt múi giờ khác sẽ hiểu sai 7 giờ
const isTime = v => typeof v === "string" && /(Z|[+-]\d{2}:\d{2})$/.test(v) && !Number.isNaN(Date.parse(v));

export const validateHead = head => {
    need(head && typeof head === "object" && !Array.isArray(head), "Nội dung phải là một đối tượng JSON");
    need(head.schema_version === 1, "schema_version không được hỗ trợ");
    need(/^[0-9a-f]{64}$/.test(head.payload_sha256), "payload_sha256 không hợp lệ");
    for (const key of ["engine", "project", "run_name"]) need(isText(head[key]), `Thiếu hoặc sai ${key}`);
    need(isTime(head.executed_at), "executed_at phải có múi giờ");
    need(isTime(head.period?.start) && isTime(head.period?.end), "period phải có start, end kèm múi giờ");
    need(Array.isArray(head.series) && head.series.length >= 1 && head.series.length <= MAX_SERIES, "Số chuỗi không hợp lệ");
    let total = 0;
    for (const s of head.series) {
        need(isText(s?.location) && isText(s.parameter), "Chuỗi thiếu location hoặc parameter");
        need(isTime(s.start), `${s.location}/${s.parameter}: start phải có múi giờ`);
        need(isInt(s.interval_seconds, 1, 366 * 86400), `${s.location}/${s.parameter}: interval_seconds không hợp lệ`);
        need(isInt(s.count, 1, MAX_VALUES), `${s.location}/${s.parameter}: count không hợp lệ`);
        total += s.count;
    }
    need(total <= MAX_VALUES, `Quá ${MAX_VALUES} giá trị; hãy chọn bớt vị trí trong plugin`);
    need(isInt(head.values_per_chunk, 1, MAX_VALUES_PER_CHUNK), "values_per_chunk không hợp lệ");
    need(head.chunk_count === Math.ceil(total / head.values_per_chunk), "chunk_count không khớp số giá trị");
};

/** Ghép các gói (đã xếp theo thứ tự) thành payload gốc; số vẫn giữ nguyên cách viết. */
export const assemble = (head, bodies) => {
    const series = head.series.map(s => ({ ...s, values: [] }));
    for (const body of bodies) {
        need(Array.isArray(body?.parts), "Gói thiếu parts");
        for (const part of body.parts) {
            const target = series[toPlain(part?.series_index)];
            need(target && Array.isArray(part.values), "Gói trỏ tới chuỗi không có");
            need(toPlain(part.offset) === target.values.length, "Các gói không nối tiếp nhau");
            need(part.values.every(v => v === null || (typeof v === "string" && v.startsWith(NUM))), "Giá trị phải là số hoặc null");
            for (const v of part.values) target.values.push(v);
        }
    }
    for (const s of series) need(s.values.length === toPlain(s.count), "Số giá trị không khớp count");
    const payload = { ...head, series };
    for (const key of TRANSPORT_KEYS) delete payload[key];
    return payload;
};

export const sha256 = payload => crypto.createHash("sha256").update(canonical(payload)).digest("hex");

// ---------------------------------------------------------------- Ba bước nhận kết quả
const findRun = async id => {
    const run = mongoose.isValidObjectId(id) ? await HecRun.findById(id).lean() : null;
    if (!run) throw new HecError(404, "Không có lần chạy này");
    return run;
};

/** owner: { source: tên máy, device_id: null nếu dùng mã cấp tay } */
export const createRun = async (text, owner) => {
    const head = toPlain(parseRaw(text));
    validateHead(head);

    const key = { payload_sha256: head.payload_sha256 };
    const value_count = head.series.reduce((a, s) => a + s.count, 0);
    // Gửi lại lần chạy đã có thì không tính thêm vào hạn mức
    if (!await HecRun.exists(key)) await checkQuota(owner, value_count);
    const fields = {
        status: "uploading",
        source: owner.source,
        device_id: owner.device_id ?? null,
        engine: head.engine,
        engine_version: head.engine_version,
        project: head.project,
        run_name: head.run_name,
        executed_at: new Date(head.executed_at),
        period_start: new Date(head.period.start),
        period_end: new Date(head.period.end),
        // Đổi thành mảng vì tên vị trí có thể chứa dấu chấm, không hợp làm khóa trong MongoDB
        locations: Object.entries(head.summary?.locations ?? {}).map(([name, s]) => ({ ...s, name })),
        series_count: head.series.length,
        value_count,
        head_raw: text,
        chunk_count: head.chunk_count,
        values_per_chunk: head.values_per_chunk,
    };
    let run;
    try {
        run = await HecRun.findOneAndUpdate(key, { $setOnInsert: { ...fields, review_status: "pending", is_active: false, ...suggestLake(head.run_name, head.series) } }, { upsert: true, returnDocument: "after" }).lean();
    } catch (err) {
        if (err.code !== 11000) throw err;      // hai yêu cầu giống nhau tới cùng lúc
        run = await HecRun.findOne(key).lean();
    }
    if (run.status !== "complete" && run.values_per_chunk !== head.values_per_chunk) {
        // Plugin đổi cỡ gói thì các gói cũ không ghép được nữa
        await HecChunk.deleteMany({ run_id: run._id });
        await HecRun.updateOne({ _id: run._id, status: "uploading" }, { $set: fields });
    }
    const chunks = await HecChunk.find({ run_id: run._id }, { index: 1 }).sort({ index: 1 }).lean();
    return { run_id: String(run._id), status: run.status, received_chunks: chunks.map(c => c.index) };
};

export const putChunk = async (id, chunk, text) => {
    const run = await findRun(id);
    if (run.status === "complete") return;      // gửi lại sau khi đã xong
    const index = /^\d+$/.test(chunk ?? "") ? Number(chunk) : -1;
    need(index >= 0 && index < run.chunk_count, "Số thứ tự gói không hợp lệ");
    need(Array.isArray(parseRaw(text)?.parts), "Gói thiếu parts");
    await HecChunk.updateOne({ run_id: run._id, index }, { $set: { body: text, created_at: new Date() } }, { upsert: true });
};

export const completeRun = async id => {
    const run = await findRun(id);
    if (run.status === "complete") return;
    const chunks = await HecChunk.find({ run_id: run._id }).sort({ index: 1 }).lean();
    if (chunks.length !== run.chunk_count) throw new HecError(409, `Mới nhận ${chunks.length}/${run.chunk_count} gói`);

    let payload;
    try {
        payload = assemble(parseRaw(run.head_raw), chunks.map(c => parseRaw(c.body)));
        need(sha256(payload) === run.payload_sha256, "SHA-256 không khớp nội dung đã nhận");
    } catch (err) {
        // Bỏ các gói hỏng để lần gửi sau bắt đầu lại từ đầu
        if (err instanceof HecError) await HecChunk.deleteMany({ run_id: run._id });
        throw err;
    }

    await Promise.all(payload.series.map((s, index) => {
        const { start, ...rest } = toPlain(s);
        return HecSeries.replaceOne({ run_id: run._id, index }, { ...rest, run_id: run._id, index, start: new Date(start) }, { upsert: true });
    }));
    // Chấm tự động chỉ để gợi ý: hỏng thì vẫn nhận số liệu, trang quản trị sẽ chấm lại khi mở
    let checks;
    try {
        checks = checkRun(toPlain(payload.series));
    } catch (err) {
        console.error("❌ [HEC] Chấm tự động:", err.message);
    }
    // Đánh dấu xong sau cùng: nơi đọc chỉ lấy lần chạy 'complete' nên không thấy số liệu dở dang
    await HecRun.updateOne({ _id: run._id }, { $set: { status: "complete", completed_at: new Date(), ...(checks && { checks }) }, $unset: { head_raw: 1 } });
    await HecChunk.deleteMany({ run_id: run._id });
    console.log(`✅ [HEC] Nhận xong ${run.engine} "${run.run_name}" từ ${run.source}: ${payload.series.length} chuỗi`);
};

/** Các lần chạy của chính máy đang hỏi. Không kèm phần duyệt: đó là việc nội bộ của trang quản trị. */
export const listRuns = async owner => {
    const hidden = { head_raw: 0, checks: 0, review_status: 0, review_note: 0, reviewed_by: 0, reviewed_at: 0, is_active: 0, lake_id: 0, lake_location: 0, device_id: 0 };
    const runs = await HecRun.find(ownerFilter(owner), hidden).sort({ createdAt: -1 }).limit(50).lean();
    return runs.map(({ _id, ...run }) => ({ run_id: String(_id), ...run }));
};
