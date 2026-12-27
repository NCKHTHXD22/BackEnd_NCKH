import mongoose from "mongoose";
import Counter from "./Counter.js";

const WaterLevelSchema = new mongoose.Schema({
    id: { type: Number, unique: true },
    name: String,
    location: {
        lat: Number,
        lng: Number
    },
    level: Number,
    thresholds: {
        level1: Number,   // báo động I (m)
        level2: Number,   // báo động II (m)
        level3: Number    // báo động III (m)
    },
    // ── Trạm thủy văn lấy từ pctt.danang.gov.vn/so-lieu/thuy-van ──
    code: { type: String, unique: true, sparse: true },  // mã trạm (vd. NONGSON; MG431002 = trạm tự động trên muangap)
    kind: String,             // river_kttv (trạm KTTV, PCTT) | river_auto | reservoir_auto (trạm tự động muangap/VRain)
    river: String,
    source: String,
    decision_level: Number,   // QĐ 2138 Đ6.4 Bảng 3: mực nước trạm quyết định cắt, giảm lũ (cận dưới; Thành Mỹ 19,0, Hội Khách 15,5, Ái Nghĩa 8,0, Nông Sơn 13,0, Câu Lâu 3,0)
    level_time: Date,         // thời điểm của `level` mới nhất
    location_note: String,
    thresholds_updated_at: Date,
    thresholds_edited: Boolean,   // ngưỡng đã sửa trên trang quản trị: đồng bộ PCTT không ghi đè
    createdAt: { type: Date, default: Date.now }
});

// Mongoose 9: hook async không còn nhận `next` (gọi next() sẽ lỗi "next is not a function")
WaterLevelSchema.pre("save", async function () {
    if (this.id) return;

    const counter = await Counter.findOneAndUpdate(
        { model: "WaterLevelStation" },
        { $inc: { seq: 1 } },
        { new: true, upsert: true }
    );

    this.id = counter.seq;
});

export default mongoose.model("WaterLevelStation", WaterLevelSchema);
