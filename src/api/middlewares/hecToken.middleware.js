import crypto from "node:crypto";

// Mã truy cập riêng cho plugin hec_push, mỗi máy một mã. Trong .env chỉ lưu SHA-256 của mã:
//   HEC_PUSH_TOKENS=ten-may-1:<sha256>,ten-may-2:<sha256>
// Tạo mã: node src/script/createHecToken.js <ten-may>. Thu hồi: xóa mục đó rồi khởi động lại.
export const parseHecTokens = (raw = "") => raw.split(",").map(s => s.trim()).filter(Boolean).map(item => {
    const [name, hash] = item.split(":");
    if (!name || !/^[0-9a-f]{64}$/.test(hash || "")) throw new Error("HEC_PUSH_TOKENS sai định dạng, cần tên:sha256");
    return { name, hash: Buffer.from(hash, "hex") };
});

export const hecTokenAuth = (req, res, next) => {
    let tokens;
    try {
        tokens = parseHecTokens(process.env.HEC_PUSH_TOKENS);
    } catch (err) {
        console.error("❌ [HEC]", err.message);
        return res.status(503).json({ error: "API nhận kết quả HEC cấu hình sai" });
    }
    if (!tokens.length) return res.status(503).json({ error: "API nhận kết quả HEC chưa được bật" });

    const token = /^Bearer (\S+)$/.exec(req.headers.authorization || "")?.[1];
    if (!token) return res.status(401).json({ error: "Thiếu mã truy cập" });
    const digest = crypto.createHash("sha256").update(token).digest();
    const match = tokens.find(t => crypto.timingSafeEqual(t.hash, digest));
    if (!match) return res.status(401).json({ error: "Mã truy cập không đúng" });

    req.hecSource = match.name;
    next();
};
