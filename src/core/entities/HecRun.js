import mongoose from 'mongoose';

// Một lần chạy HEC-HMS/HEC-RAS do plugin hec_push gửi lên. Chỉ dùng số liệu khi status = 'complete'.
const HecRunSchema = new mongoose.Schema(
    {
        payload_sha256: { type: String, required: true, unique: true },   // khóa chống gửi trùng
        status: { type: String, enum: ['uploading', 'complete'], default: 'uploading' },
        source: String,                 // tên máy gửi, lấy từ mã truy cập

        engine: String,                 // HEC-HMS | HEC-RAS
        engine_version: String,
        project: String,
        run_name: String,
        executed_at: Date,
        period_start: Date,
        period_end: Date,
        locations: [mongoose.Schema.Types.Mixed],   // tóm tắt từng vị trí: đỉnh, tổng lượng, NSE
        series_count: Number,

        // Phục vụ việc ghép gói, xóa khi đã nhận đủ
        head_raw: String,
        chunk_count: Number,
        values_per_chunk: Number,

        completed_at: Date
    },
    { versionKey: false, timestamps: true }
);

HecRunSchema.index({ status: 1, project: 1, run_name: 1, executed_at: -1 });

export default mongoose.model('HecRun', HecRunSchema);
