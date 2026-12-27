import mongoose from 'mongoose';

// Một lần chạy HEC-HMS/HEC-RAS do plugin hec_push gửi lên. Chỉ dùng số liệu khi status = 'complete'.
const HecRunSchema = new mongoose.Schema(
    {
        payload_sha256: { type: String, required: true, unique: true },   // khóa chống gửi trùng
        status: { type: String, enum: ['uploading', 'complete'], default: 'uploading' },
        source: String,                 // tên máy gửi, lấy từ mã truy cập
        device_id: { type: mongoose.Schema.Types.ObjectId, ref: 'HecDevice', default: null },   // null: mã cấp tay

        engine: String,                 // HEC-HMS | HEC-RAS
        engine_version: String,
        project: String,
        run_name: String,
        executed_at: Date,
        period_start: Date,
        period_end: Date,
        locations: [mongoose.Schema.Types.Mixed],   // tóm tắt từng vị trí: đỉnh, tổng lượng, NSE
        series_count: Number,
        value_count: Number,            // tổng số giá trị, để tính hạn mức 24 giờ

        // Duyệt trên web quản trị. Bản cũ thiếu review_status được coi là 'pending'.
        review_status: { type: String, enum: ['pending', 'approved', 'rejected'] },
        review_note: String,
        reviewed_by: String,
        reviewed_at: Date,
        lake_id: Number,                // hồ mà lưu lượng này thuộc về
        lake_location: String,          // vị trí trong mô hình được dùng cho hồ đó
        is_active: { type: Boolean, default: false },   // bản đang dùng của hồ; API công khai chỉ đọc bản này
        checks: mongoose.Schema.Types.Mixed,            // kết quả chấm tự động, xem services/hec/checks.js

        // Phục vụ việc ghép gói, xóa khi đã nhận đủ
        head_raw: String,
        chunk_count: Number,
        values_per_chunk: Number,

        completed_at: Date
    },
    { versionKey: false, timestamps: true }
);

HecRunSchema.index({ status: 1, project: 1, run_name: 1, executed_at: -1 });
HecRunSchema.index({ status: 1, review_status: 1, completed_at: -1 });
HecRunSchema.index({ device_id: 1, source: 1, createdAt: -1 });
// Mỗi hồ tối đa một bản đang dùng
HecRunSchema.index({ lake_id: 1 }, { unique: true, partialFilterExpression: { is_active: true }, name: 'one_active_per_lake' });

export default mongoose.model('HecRun', HecRunSchema);
