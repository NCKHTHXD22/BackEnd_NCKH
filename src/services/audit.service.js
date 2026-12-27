import AdminAuditLog from "../core/entities/AdminAuditLog.js";

// Không bao giờ ghi các trường này vào nhật ký
const SECRET = /password|passwd|token|secret|cookie|api_?key|install_id/i;

const scrub = (value, depth = 0) => {
    if (value === null || value === undefined) return value;
    if (value instanceof Date) return value;
    if (typeof value?.toHexString === "function") return value.toHexString();
    if (typeof value.toObject === "function") return scrub(value.toObject(), depth);
    if (Array.isArray(value)) return value.slice(0, 50).map(v => scrub(v, depth + 1));
    if (typeof value === "object") {
        if (depth > 4) return undefined;
        return Object.fromEntries(Object.entries(value).filter(([k]) => !SECRET.test(k)).map(([k, v]) => [k, scrub(v, depth + 1)]));
    }
    return typeof value === "string" && value.length > 500 ? `${value.slice(0, 500)}…` : value;
};

/** Chỉ giữ các trường thật sự khác nhau giữa trước và sau. */
export const diff = (before = {}, after = {}) => {
    const a = {}, b = {};
    for (const key of new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})])) {
        if (JSON.stringify(before?.[key]) === JSON.stringify(after?.[key])) continue;
        a[key] = before?.[key] ?? null;
        b[key] = after?.[key] ?? null;
    }
    return { before: a, after: b };
};

const write = async (admin, { action, target_type, target_id, target_label, before, after }) => {
    try {
        await AdminAuditLog.create({
            admin_id: admin?._id, admin_name: admin?.name || admin?.username || "",
            action, target_type, target_id: target_id == null ? undefined : String(target_id),
            target_label: target_label == null ? undefined : String(target_label).slice(0, 200),
            before: scrub(before), after: scrub(after),
        });
    } catch (err) {
        // Nhật ký hỏng thì thao tác vẫn đã xong, chỉ báo ra log máy chủ
        console.error("❌ [AUDIT]", action, err.message);
    }
};

/** Ghi nhật ký cho thao tác của req.admin. Gọi sau khi đã đổi dữ liệu xong. */
export const audit = async (req, entry) => {
    req.audited = true;
    await write(req.admin, entry);
};

/**
 * Lưới an toàn gắn trong adminAuth: thao tác ghi nào thành công mà controller quên gọi audit() vẫn có một dòng nhật ký.
 */
export const auditFallback = (req, res) => {
    if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return;
    res.on("finish", () => {
        if (req.audited || res.statusCode >= 400) return;
        write(req.admin, { action: "other", target_type: "route", target_label: `${req.method} ${req.originalUrl.split("?")[0]}` });
    });
};

export const listAudit = async ({ target_type, admin_id, q, from, to, page = 1, limit = 30 }) => {
    const filter = {};
    if (target_type) filter.target_type = { $in: String(target_type).split(",") };   // vd. hec_run,device
    if (admin_id) filter.admin_id = String(admin_id);
    const range = {};
    if (from && !Number.isNaN(Date.parse(from))) range.$gte = new Date(from);
    if (to && !Number.isNaN(Date.parse(to))) range.$lte = new Date(to);
    if (Object.keys(range).length) filter.at = range;
    if (q) {
        const rx = new RegExp(String(q).slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
        filter.$or = [{ target_label: rx }, { admin_name: rx }];
    }
    const size = Math.min(Math.max(Number(limit) || 30, 1), 100), at = Math.max(Number(page) || 1, 1);
    const [items, total] = await Promise.all([
        AdminAuditLog.find(filter).sort({ at: -1, _id: -1 }).skip((at - 1) * size).limit(size).lean(),
        AdminAuditLog.countDocuments(filter),
    ]);
    return { items, total, page: at, limit: size };
};
