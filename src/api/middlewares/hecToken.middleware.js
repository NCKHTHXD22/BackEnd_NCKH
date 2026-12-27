import crypto from "node:crypto";

import { findByToken, touch } from "../../services/hec/device.service.js";

// Hai loại mã truy cập cho plugin hec_push, mỗi máy một mã:
// - Máy tự đăng ký qua /api/v1/devices/register (bảng hecdevices), duyệt và khóa trên trang quản trị.
// - Mã cấp tay cho bản plugin cũ. Trong .env chỉ lưu SHA-256 của mã:
//   HEC_PUSH_TOKENS=ten-may-1:<sha256>,ten-may-2:<sha256>
// Tạo mã: node src/script/createHecToken.js <ten-may>. Thu hồi: xóa mục đó rồi khởi động lại.
export const parseHecTokens = (raw = "") => raw.split(",").map(s => s.trim()).filter(Boolean).map(item => {
    const [name, hash] = item.split(":");
    if (!name || !/^[0-9a-f]{64}$/.test(hash || "")) throw new Error("HEC_PUSH_TOKENS sai định dạng, cần tên:sha256");
    return { name, hash: Buffer.from(hash, "hex") };
});

/** Nhận ra máy từ mã. req.hecOwner = { source, device_id, status }; device_id null là mã cấp tay. */
export const hecIdentify = async (req, res, next) => {
    let tokens;
    try {
        tokens = parseHecTokens(process.env.HEC_PUSH_TOKENS);
    } catch (err) {
        console.error("❌ [HEC]", err.message);
        return res.status(503).json({ error: "API nhận kết quả HEC cấu hình sai" });
    }
    const token = /^Bearer (\S+)$/.exec(req.headers.authorization || "")?.[1];
    if (!token) return res.status(401).json({ error: "Thiếu mã truy cập" });
    const digest = crypto.createHash("sha256").update(token).digest();
    const match = tokens.find(t => crypto.timingSafeEqual(t.hash, digest));
    if (match) {
        req.hecOwner = { source: match.name, device_id: null, status: "approved" };
        return next();
    }
    try {
        const device = await findByToken(token);
        if (!device) return res.status(401).json({ error: "Mã truy cập không đúng" });
        touch(device);
        req.hecOwner = { source: device.machine_name, device_id: device._id, status: device.status };
        next();
    } catch (err) {
        console.error("❌ [HEC]", err.message);
        res.status(500).json({ error: "Lỗi máy chủ" });
    }
};

/** Chỉ máy đã duyệt mới được gửi số liệu. */
export const hecApproved = (req, res, next) => {
    if (req.hecOwner.status === "approved") return next();
    res.status(403).json({ error: "Máy chưa được phép gửi", status: req.hecOwner.status });
};
