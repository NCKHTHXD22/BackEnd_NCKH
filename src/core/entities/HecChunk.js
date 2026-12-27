import mongoose from 'mongoose';

// Gói số liệu đang gửi dở. Giữ nguyên văn JSON để so SHA-256; xóa khi đã ghép xong hoặc sau 7 ngày.
const HecChunkSchema = new mongoose.Schema(
    {
        run_id: { type: mongoose.Schema.Types.ObjectId, ref: 'HecRun', required: true },
        index: { type: Number, required: true },
        body: { type: String, required: true },
        created_at: { type: Date, default: Date.now, expires: '7d' }
    },
    { versionKey: false }
);

HecChunkSchema.index({ run_id: 1, index: 1 }, { unique: true });

export default mongoose.model('HecChunk', HecChunkSchema);
