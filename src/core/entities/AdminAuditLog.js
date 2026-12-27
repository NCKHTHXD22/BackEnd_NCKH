import mongoose from 'mongoose';

// Mỗi thao tác thay đổi dữ liệu của quản trị viên là một dòng. Chỉ ghi thêm, không có API sửa hay xóa.
const AdminAuditLogSchema = new mongoose.Schema(
    {
        admin_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
        admin_name: String,                 // chép lại để còn đọc được khi tài khoản đã bị xóa
        action: { type: String, required: true },       // vd. hec.approve, post.reject, lake.update
        target_type: { type: String, index: true },     // hec_run, hec_device, post, help, user, admin, station, lake, job...
        target_id: String,
        target_label: String,
        before: mongoose.Schema.Types.Mixed,
        after: mongoose.Schema.Types.Mixed,
        at: { type: Date, default: Date.now }
    },
    { versionKey: false }
);

AdminAuditLogSchema.index({ at: -1 });

export default mongoose.model('AdminAuditLog', AdminAuditLogSchema);
