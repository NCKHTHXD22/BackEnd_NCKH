import mongoose from 'mongoose';

// Máy chạy plugin hec_push. Máy tự sinh mã truy cập, server chỉ giữ SHA-256 của mã.
const HecDeviceSchema = new mongoose.Schema(
    {
        install_id: { type: String, required: true, unique: true },
        token_sha256: { type: String, required: true, unique: true },
        machine_name: { type: String, required: true },
        app_version: String,
        os_version: String,
        ip: String,
        status: { type: String, enum: ['approved', 'pending', 'revoked'], default: 'approved', index: true },
        last_seen_at: Date
    },
    { versionKey: false, timestamps: true }
);

export default mongoose.model('HecDevice', HecDeviceSchema);
