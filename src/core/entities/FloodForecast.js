import mongoose from 'mongoose';

// Dự báo ngập 12 giờ tới. Mã bản = giờ Việt Nam lúc bấm (20261230T16): mỗi giờ một bản, thứ tự chữ cũng là thứ tự thời gian.
const RunSchema = new mongoose.Schema(
    {
        _id: String,
        issue_time: { type: String, required: true },       // giờ số đo mới nhất dùng để tính, giờ Việt Nam
        generated_at: { type: Date, default: Date.now },
        duration_s: Number,
        summary: mongoose.Schema.Types.Mixed
    },
    { versionKey: false }
);

// Tệp của từng bản cho bản đồ 3D (ảnh ngập, mặt nước, số liệu mô phỏng). _id = <mã bản>/<đường dẫn>.
const FileSchema = new mongoose.Schema({ _id: String, gzip: Boolean, data: { type: Buffer, required: true } }, { versionKey: false });

export const FloodForecastRun = mongoose.model('FloodForecastRun', RunSchema);
export const FloodForecastFile = mongoose.model('FloodForecastFile', FileSchema);
