// Cấu hình phần nhận và duyệt kết quả HEC-HMS. Mọi ngưỡng nằm ở đây, không rải trong mã.

/** Vị trí trong mô hình VG-TB → lake_id của web. So tên không phân biệt hoa thường, dấu, khoảng trắng, gạch dưới. */
export const LAKE_MAPPING = [
    { run: "AVuong",      location: "Q_Ve_AVuong", lake_id: 1 },    // A Vương
    { run: "Run DM",      location: "Q ve DM",     lake_id: 2 },    // Đắk Mi 4
    { run: "Song_Bung_4", location: "Q_ve_SB4",    lake_id: 3 },    // Sông Bung 4
    { run: "Run ST2",     location: "Q_ve_ST2",    lake_id: 4 },    // Sông Tranh 2
    { run: "Run DM3",     location: "q vao",       lake_id: 14 },   // Đắk Mi 3
];

/** Sáu tiêu chí chấm tự động. Chỉ là gợi ý, người duyệt vẫn quyết định. Đổi ngưỡng thì tăng version để chấm lại. */
export const CHECKS = {
    version: 1,
    nse: { ok: 0.65, look: 0.5 },
    volume_bias_pct: { ok: 15, look: 25 },
    peak_bias_pct: { ok: 15, look: 25 },
    peak_time_hours: { ok: 6 },
    shift_hours: { look: 5, window: 24 },       // lệch khoảng 7 giờ thường do nhầm giờ UTC với giờ Việt Nam
    missing_pct: { look: 1 },
    missing_below: -900,                        // HEC ghi số liệu thiếu là −901, −902 hoặc −3.4e38
};

/** Hạn mức mỗi máy trong 24 giờ gần nhất. */
export const QUOTA = { hours: 24, values: 10_000_000, runs: 200 };

export const SERIES_POINTS = { default: 1500, max: 5000 };

export const PARAMETER = { model: "FLOW", observed: "FLOW-OBSERVED" };
