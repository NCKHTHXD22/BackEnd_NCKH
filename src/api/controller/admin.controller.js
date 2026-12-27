import { postRepo } from "../../infrastructure/repositories/post.repo.js";
import { userRepo } from "../../infrastructure/repositories/user.repo.js";
import { adminRepo } from "../../infrastructure/repositories/admin.repo.js";
import { notificationRepo } from "../../infrastructure/repositories/notification.repo.js";
import { sendExpoPush } from "../../services/expoPush.service.js";
import { audit, diff } from "../../services/audit.service.js";

/* POSTS */
export const getPendingPosts = async (req, res) => {
    try {
        const posts = await postRepo.findWithPopulate({ status: "pending" });
        res.json(posts);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

export const getApprovedPosts = async (req, res) => {
    try {
        const posts = await postRepo.findWithPopulate({ status: "approved" });
        res.json(posts);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

export const getRejectedPosts = async (req, res) => {
    try {
        const posts = await postRepo.findWithPopulate({ status: "rejected" });
        res.json(posts);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

const POST_STATUSES = ["pending", "approved", "rejected"];
const placeOf = post => post.location?.address || post.fromAddress || post.location?.district || post.location?.province || "";
const reviewState = post => ({ status: post.status, rejectReason: post.rejectReason || null });

// GET /api/admin/posts?status=&type=&q=&page=&limit= — một danh sách cho mọi trạng thái, kèm số lượng từng trạng thái
export const listPosts = async (req, res) => {
    try {
        const { status, type, q } = req.query;
        const base = {};
        if (type) base.reportType = String(type);
        if (q) {
            const rx = new RegExp(String(q).slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
            base.$or = ["description", "location.address", "location.district", "location.province", "fromAddress", "toAddress"].map(k => ({ [k]: rx }));
        }
        if (status && !POST_STATUSES.includes(status)) return res.status(400).json({ error: "Trạng thái không hợp lệ" });
        const filter = status ? { ...base, status } : base;
        const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100), page = Math.max(Number(req.query.page) || 1, 1);
        const [items, total, ...counts] = await Promise.all([
            postRepo.findWithPopulate(filter, { path: "user", select: "name email phone" }, { limit, skip: (page - 1) * limit }),
            postRepo.model.countDocuments(filter),
            ...POST_STATUSES.map(st => postRepo.model.countDocuments({ ...base, status: st })),
        ]);
        res.json({ items, total, page, limit, counts: Object.fromEntries(POST_STATUSES.map((st, k) => [st, counts[k]])) });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

/**
 * Báo kết quả duyệt cho người gửi. Báo cáo ẩn danh không có người nhận: tạo thông báo user = null sẽ thành thông báo
 * công khai cho mọi người, kể cả lý do từ chối.
 */
const notifyOwner = async (post, type, title, content) => {
    if (!post.user) return;
    await notificationRepo.create({ user: post.user, type, content, meta: { postId: String(post._id) } });
    const owner = await userRepo.model.findById(post.user).select("expoPushToken").lean();
    if (owner?.expoPushToken) sendExpoPush(owner.expoPushToken, { title, body: content, data: { type, postId: String(post._id) } });
};

export const approvePost = async (req, res) => {
    try {
        const before = await postRepo.model.findById(req.params.id).lean();
        if (!before) return res.status(404).json({ error: "Post not found" });
        const post = await postRepo.update(req.params.id, { status: "approved", rejectReason: "" });
        await audit(req, { action: "post.approve", target_type: "post", target_id: post._id, target_label: placeOf(post), before: reviewState(before), after: reviewState(post) });
        await notifyOwner(post, "post_approved", "Bài đăng được duyệt ✅", `Bài đăng "${post.description || placeOf(post)}" đã được duyệt.`);
        res.json({ message: "Post approved", post });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

export const rejectPost = async (req, res) => {
    try {
        const reason = typeof req.body?.reason === "string" ? req.body.reason.trim() : "";
        if (!reason) return res.status(400).json({ error: "Hãy ghi lý do từ chối" });
        const before = await postRepo.model.findById(req.params.id).lean();
        if (!before) return res.status(404).json({ error: "Post not found" });
        const post = await postRepo.update(req.params.id, { status: "rejected", rejectReason: reason });
        await audit(req, { action: "post.reject", target_type: "post", target_id: post._id, target_label: placeOf(post), before: reviewState(before), after: reviewState(post) });
        await notifyOwner(post, "post_rejected", "Bài đăng bị từ chối ❌", `Bài đăng "${post.description || placeOf(post)}" bị từ chối. Lý do: ${reason}`);
        res.json({ message: "Post rejected", post });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

// PATCH /api/admin/posts/:id/restore { status, rejectReason } — hoàn tác hoặc đưa về chờ duyệt. Không báo cho người gửi,
// và gỡ thông báo của quyết định vừa bị hủy nếu còn trong ứng dụng.
export const restorePost = async (req, res) => {
    try {
        const { status = "pending", rejectReason = "" } = req.body ?? {};
        if (!POST_STATUSES.includes(status)) return res.status(400).json({ error: "Trạng thái không hợp lệ" });
        const before = await postRepo.model.findById(req.params.id).lean();
        if (!before) return res.status(404).json({ error: "Post not found" });
        const post = await postRepo.update(req.params.id, { status, rejectReason: status === "rejected" ? String(rejectReason) : "" });
        const last = await notificationRepo.model.findOne({ "meta.postId": String(post._id) }).sort({ createdAt: -1 });
        if (last && last.type !== `post_${status}`) await last.deleteOne();
        await audit(req, { action: "post.restore", target_type: "post", target_id: post._id, target_label: placeOf(post), before: reviewState(before), after: reviewState(post) });
        res.json(post);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

export const updatePostAdmin = async (req, res) => {
    try {
        // Không cho sửa reportType — đổi loại giữa chừng sẽ để lại field không còn khớp với loại mới.
        const allowed = [
            "description", "floodLevel", "areaType", "floodTime", "location",
            "fromAddress", "toAddress", "landslideStatus", "eventEndTime",
        ];
        const updateData = {};
        for (const key of allowed) {
            if (req.body[key] !== undefined) updateData[key] = req.body[key];
        }
        const before = await postRepo.model.findById(req.params.id).lean();
        if (!before) return res.status(404).json({ error: "Post not found" });
        const post = await postRepo.update(req.params.id, updateData);
        const pick = p => Object.fromEntries(Object.keys(updateData).map(k => [k, p[k] ?? null]));
        await audit(req, { action: "post.update", target_type: "post", target_id: post._id, target_label: placeOf(post), ...diff(pick(before), pick(post.toObject())) });
        res.json(post);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

export const deletePostAdmin = async (req, res) => {
    try {
        const post = await postRepo.delete(req.params.id);
        if (!post) return res.status(404).json({ error: "Post not found" });
        await audit(req, { action: "post.delete", target_type: "post", target_id: post._id, target_label: placeOf(post), before: post });
        res.json({ message: "Post deleted" });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

/* USERS */
// Mã thiết bị, vị trí gần nhất và lịch sử cảnh báo của người dùng không cần cho trang quản trị
const USER_VIEW = "-expoPushToken -lastLocation -lastProximityAlertAt -clerkId";

export const getAllUsersAdmin = async (req, res) => {
    try {
        res.json(await userRepo.model.find({}).select(USER_VIEW).sort({ createdAt: -1 }));
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

/** Người dùng này có phải là chính quản trị viên đang thao tác không (nhận ra qua email). */
const isSelf = (admin, user) => Boolean(admin?.email && user?.email && admin.email.toLowerCase() === user.email.toLowerCase());

/** Khung chung cho mọi thay đổi một người dùng: tìm, chặn tự khóa mình, đổi, ghi nhật ký. */
const changeUser = (action, build, { guardSelf = false } = {}) => async (req, res) => {
    try {
        const { error, set } = build(req.body ?? {});
        if (error) return res.status(400).json({ error });
        const before = await userRepo.model.findById(req.params.id).lean();
        if (!before) return res.status(404).json({ error: "User not found" });
        if (guardSelf && isSelf(req.admin, before)) return res.status(400).json({ error: "Không thể tự khóa hoặc xóa tài khoản của mình" });
        const user = await userRepo.model.findByIdAndUpdate(req.params.id, set, { returnDocument: "after" }).select(USER_VIEW);
        const pick = u => Object.fromEntries(Object.keys(set).map(k => [k, u[k] ?? null]));
        await audit(req, { action, target_type: "user", target_id: user._id, target_label: user.name || user.email, ...diff(pick(before), pick(user.toObject())) });
        res.json(user);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

export const changeUserRole = changeUser("user.role", ({ role }) => (["user", "admin"].includes(role) ? { set: { role } } : { error: "Invalid role" }));
export const banUser = changeUser("user.ban", () => ({ set: { status: "banned" } }), { guardSelf: true });
export const unbanUser = changeUser("user.unban", () => ({ set: { status: "active" } }));
export const updateUserAdmin = changeUser("user.update", body => ({
    set: Object.fromEntries(["name", "email", "phone"].filter(k => body[k] !== undefined).map(k => [k, String(body[k] ?? "").trim()])),
}));

export const deleteUserAdmin = async (req, res) => {
    try {
        const before = await userRepo.model.findById(req.params.id).select(USER_VIEW).lean();
        if (!before) return res.status(404).json({ error: "User not found" });
        if (isSelf(req.admin, before)) return res.status(400).json({ error: "Không thể tự khóa hoặc xóa tài khoản của mình" });
        await userRepo.delete(req.params.id);
        await audit(req, { action: "user.delete", target_type: "user", target_id: before._id, target_label: before.name || before.email, before });
        res.json({ message: "User deleted" });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

/* ADMINS */
export const createAdmin = async (req, res) => {
    try {
        const { username, password, email, name } = req.body;
        if (!username || !password) return res.status(400).json({ error: "username and password required" });

        const exists = await adminRepo.findByUsername(username);
        if (exists) return res.status(400).json({ error: "username already exists" });

        // passwordHash là trường bắt buộc: băm trước rồi mới lưu, create() trước sẽ luôn lỗi
        const admin = new adminRepo.model({ username, email, name });
        await admin.setPassword(password);
        await admin.save();
        await audit(req, { action: "admin.create", target_type: "admin", target_id: admin._id, target_label: admin.username, after: { username: admin.username, email: admin.email, name: admin.name } });

        res.status(201).json({ id: admin._id, username: admin.username, email: admin.email, name: admin.name });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

export const listAdmins = async (req, res) => {
    try {
        // -passwordHash: trước đây trả nguyên document, lộ bcrypt hash ra frontend.
        const admins = await adminRepo.model.find({}).select("-passwordHash");
        res.json(admins);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

export const deleteAdmin = async (req, res) => {
    try {
        if (String(req.admin._id) === String(req.params.id)) return res.status(400).json({ error: "Không thể tự xóa tài khoản của mình" });
        const admin = await adminRepo.delete(req.params.id);
        if (!admin) return res.status(404).json({ error: "Admin not found" });
        await audit(req, { action: "admin.delete", target_type: "admin", target_id: admin._id, target_label: admin.username, before: { username: admin.username, email: admin.email, name: admin.name, status: admin.status } });
        res.json({ message: "Admin deleted" });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

// Duyệt admin tự đăng ký qua POST /admin/auth/register (status: 'pending' → 'active')
export const approveAdmin = async (req, res) => {
    try {
        const admin = await adminRepo.model.findByIdAndUpdate(
            req.params.id,
            { status: "active" },
            { new: true }
        ).select("-passwordHash");
        if (!admin) return res.status(404).json({ error: "Admin not found" });
        await audit(req, { action: "admin.approve", target_type: "admin", target_id: admin._id, target_label: admin.username, before: { status: "pending" }, after: { status: "active" } });
        res.json(admin);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

// Hoàn tác việc duyệt: đưa về chờ duyệt, tài khoản đó không đăng nhập được nữa
export const reopenAdmin = async (req, res) => {
    try {
        if (String(req.admin._id) === String(req.params.id)) return res.status(400).json({ error: "Không thể tự khóa tài khoản của mình" });
        const admin = await adminRepo.model.findByIdAndUpdate(req.params.id, { status: "pending" }, { returnDocument: "after" }).select("-passwordHash");
        if (!admin) return res.status(404).json({ error: "Admin not found" });
        await audit(req, { action: "admin.reopen", target_type: "admin", target_id: admin._id, target_label: admin.username, before: { status: "active" }, after: { status: "pending" } });
        res.json(admin);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

export const getUserStats = async (req, res) => {
    try {
        const now = new Date();
        const startOfWeek = new Date(now);
        startOfWeek.setDate(now.getDate() - now.getDay());
        startOfWeek.setHours(0, 0, 0, 0);

        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
        const startOfYear = new Date(now.getFullYear(), 0, 1);

        const weekCount = await userRepo.model.countDocuments({ createdAt: { $gte: startOfWeek } });
        const monthCount = await userRepo.model.countDocuments({ createdAt: { $gte: startOfMonth } });
        const yearCount = await userRepo.model.countDocuments({ createdAt: { $gte: startOfYear } });

        res.json({ week: weekCount, month: monthCount, year: yearCount });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};
