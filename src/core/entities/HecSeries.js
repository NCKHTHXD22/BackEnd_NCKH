import mongoose from 'mongoose';

// Một chuỗi bước đều. Giá trị thứ i ứng với thời điểm start + i * interval_seconds; null là thiếu số liệu.
const HecSeriesSchema = new mongoose.Schema(
    {
        run_id: { type: mongoose.Schema.Types.ObjectId, ref: 'HecRun', required: true },
        index: { type: Number, required: true },
        location: String,
        parameter: String,              // FLOW, FLOW-OBSERVED, ...
        unit: String,
        data_type: String,
        start: Date,
        interval_seconds: Number,
        count: Number,
        values: [Number]
    },
    { versionKey: false }
);

HecSeriesSchema.index({ run_id: 1, index: 1 }, { unique: true });

export default mongoose.model('HecSeries', HecSeriesSchema);
