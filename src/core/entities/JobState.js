import mongoose from 'mongoose';

// Tình trạng mới nhất của từng tác vụ tự động. Mỗi tác vụ một bản ghi, ghi đè ở mỗi lần chạy.
const JobStateSchema = new mongoose.Schema(
    {
        name: { type: String, required: true, unique: true },
        status: { type: String, enum: ['running', 'ok', 'empty', 'error'] },    // empty: chạy xong nhưng nguồn không trả số liệu
        trigger: { type: String, enum: ['cron', 'manual'] },
        started_at: Date,
        finished_at: Date,
        last_ok_at: Date,
        rows: Number,                   // số dòng nhận được hoặc số đối tượng đã xử lý
        message: String
    },
    { versionKey: false }
);

export default mongoose.model('JobState', JobStateSchema);
