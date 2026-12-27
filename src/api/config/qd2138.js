/**
 * Quy trình vận hành liên hồ chứa trên lưu vực sông Vu Gia – Thu Bồn
 * Quyết định số 2138/QĐ-TTg ngày 06/11/2026 của Thủ tướng Chính phủ (thay thế QĐ 1865/QĐ-TTg ngày 23/12/2019).
 * Nguồn: Documents/VAN HANH lien-ho-Vu-Gia-Thu-Bon.html – sổ tay tra cứu do Lê Tùng Lâm biên soạn từ Quy trình
 * (Điều 5–43, Phụ lục I, III). Sổ tay KHÔNG thay thế văn bản gốc: khi có bản ký số, đối chiếu lại và ghi số trang.
 *
 * Đây là NGUỒN CHÍNH THỨC hiện hành cho quy tắc vận hành (src/services/lienHo.js) và thông số hồ
 * (src/script/lakeSpecsData.js). QĐ 1865 giữ ở qd1865.js để chạy lại các trận lũ trước 06/11/2026.
 *
 * Sổ tay không chép: Phụ lục II (quan hệ Z ~ F ~ W), kết cấu đập/tràn, lũ thiết kế theo tần suất, Q nhà máy,
 * công suất. Các trường này lấy từ QĐ 1865 (cột `from_1865` trong LAKES) cho tới khi có bản gốc QĐ 2138.
 */
import { LAKES as LAKES_1865, ZFW as ZFW_1865 } from './qd1865.js';

export const DECISION = {
    number: '2138/QĐ-TTg',
    date: '2026-11-06',
    label: 'QĐ 2138/QĐ-TTg ngày 06/11/2026',
    title: 'Quy trình vận hành liên hồ chứa trên lưu vực sông Vu Gia - Thu Bồn',
    replaces: '1865/QĐ-TTg ngày 23/12/2019',
};

// Mùa lũ 01/9 – 20/12; mùa cạn 21/12 – 31/8
export const FLOOD_SEASON = { start: '09-01', end: '12-20' };

/** Thẩm quyền (Đ7.3, Đ13, Đ14, Đ19, Đ28–30) – cấp TP Đà Nẵng sau sáp nhập 2025 */
export const AUTHORITY = {
    flood_control: 'Trưởng ban Chỉ huy PTDS TP',          // Đ7.3a: hạ thấp, duy trì, cắt lũ, đưa về Bảng 1; phối hợp
    storage: 'Chủ tịch UBND TP',                           // Đ14
    emergency: 'Chủ tịch UBND TP',                         // Đ28, Đ29
    above_mndbt: 'Chủ tịch UBND TP, sau khi báo Bộ Công Thương', // Đ28.3
    normal: 'Chủ hồ',                                      // Đ7.3b, Đ13
    beyond_local: 'Thủ tướng, Ban Chỉ đạo PTDS quốc gia',  // Đ30
};
export const ORDER_LEAD_HOURS = 4;   // Đ31: lệnh hạ thấp mực nước đón lũ và lệnh xả lũ ban hành trước ≥ 04 giờ (trừ khẩn cấp)

/**
 * Phụ lục I – thông số chủ yếu của 19 hồ (sổ tay, bảng "Thông số hồ"). Khóa: lake_id trong hệ thống; hồ chưa có
 * trong hệ thống dùng mã chữ (AV3, DM4B, SC2B1).
 *  reg_name: tên trong Quy trình; area_km2 F lưu vực; q0 Qo (m³/s); design_flood_level / check_flood_level:
 *  MNL thiết kế / kiểm tra (m); W_total, W_useful (10⁶ m³).
 */
const PL1 = {
    4:     { reg_name: 'Sông Tranh 2',     area_km2: 1100,  q0: 114.0, MNDBT: 175.0,  MNC: 140.0,  design_flood_level: 175.76, check_flood_level: 178.51, W_total: 729.2,  W_useful: 521.1 },
    1:     { reg_name: 'A Vương',          area_km2: 682,   q0: 37.8,  MNDBT: 380.0,  MNC: 340.0,  design_flood_level: 380.0,  check_flood_level: 382.2,  W_total: 343.55, W_useful: 266.48 },
    3:     { reg_name: 'Sông Bung 4',      area_km2: 1448,  q0: 61.76, MNDBT: 222.5,  MNC: 205.0,  design_flood_level: 225.82, check_flood_level: 228.11, W_total: 510.8,  W_useful: 233.99 },
    2:     { reg_name: 'Đak Mi 4A',        area_km2: 1125,  q0: 73.6,  MNDBT: 258.0,  MNC: 240.0,  design_flood_level: 258.20, check_flood_level: 260.33, W_total: 312.38, W_useful: 158.26 },
    9:     { reg_name: 'Sông Bung 2',      area_km2: 334,   q0: 18.7,  MNDBT: 605.0,  MNC: 565.0,  design_flood_level: 605.54, check_flood_level: 608.14, W_total: 91.28,  W_useful: 71.89 },
    15:    { reg_name: 'Khe Diên',         area_km2: 72,    q0: 4.32,  MNDBT: 206.94, MNC: 187.40, design_flood_level: 211.20, check_flood_level: 211.78, W_total: 50.98,  W_useful: 50.35 },
    SC2B1: { reg_name: 'Sông Côn 2 bậc 1', area_km2: 81,    q0: 4.20,  MNDBT: 340,    MNC: 319,    design_flood_level: 344.7,  check_flood_level: 345.68, W_total: 29.19,  W_useful: 25.41 },
    12:    { reg_name: 'Sông Tranh 3',     area_km2: 1450,  q0: 140.6, MNDBT: 71.5,   MNC: 70.5,   design_flood_level: 72.8,   check_flood_level: 75.9,   W_total: 34.1,   W_useful: 3.35 },
    17:    { reg_name: 'Sông Tranh 4',     area_km2: 1610,  q0: 154.70, MNDBT: 46.50, MNC: 45.50,  design_flood_level: 47.9,   check_flood_level: 51.9,   W_total: 24.81,  W_useful: 3.32 },
    8:     { reg_name: 'Sông Bung 5',      area_km2: 2369,  q0: 118.0, MNDBT: 60.0,   MNC: 58.5,   design_flood_level: 64.0,   check_flood_level: 67.22,  W_total: 20.27,  W_useful: 2.45 },
    14:    { reg_name: 'Đak Mi 3',         area_km2: 612,   q0: 40.9,  MNDBT: 359,    MNC: 353,    design_flood_level: 362.42, check_flood_level: 363.96, W_total: 5.0,    W_useful: 2.304 },
    7:     { reg_name: 'Sông Bung 4A',     area_km2: 2276,  q0: 66.42, MNDBT: 97.40,  MNC: 95.40,  design_flood_level: 97.41,  check_flood_level: 99.95,  W_total: 10.6,   W_useful: 1.58 },
    13:    { reg_name: 'Za Hung',          area_km2: 537,   q0: 34.1,  MNDBT: 450,    MNC: 445,    design_flood_level: 455.94, check_flood_level: 457.27, W_total: 1.12,   W_useful: 0.74 },
    16:    { reg_name: 'Sông Côn 2 bậc 2', area_km2: 250.1, q0: 13.0,  MNDBT: 278,    MNC: 276,    design_flood_level: 280.9,  check_flood_level: 281.97, W_total: 1.2,    W_useful: 0.7 },
    18:    { reg_name: 'Đak Mi 2',         area_km2: 445,   q0: 29.8,  MNDBT: 630,    MNC: 624,    design_flood_level: 633.94, check_flood_level: 636.42, W_total: 1.611,  W_useful: 0.692 },
    19:    { reg_name: 'Đak Mi 4C',        area_km2: 82.6,  q0: 3.39,  MNDBT: 67.2,   MNC: 66.2,   design_flood_level: 67.79,  check_flood_level: 68.86,  W_total: 2.67,   W_useful: 0.52 },
    AV3:   { reg_name: 'A Vương 3',        area_km2: 258.4, q0: 16.4,  MNDBT: 552.5,  MNC: 551.6,  design_flood_level: 558.69, check_flood_level: 559.45, W_total: 2.94,   W_useful: 0.44 },
    DM4B:  { reg_name: 'Đak Mi 4B',        area_km2: 29,    q0: 1.1,   MNDBT: 105.3,  MNC: 105,    design_flood_level: 106.83, check_flood_level: 107.28, W_total: 0.688,  W_useful: 0.066 },
    11:    { reg_name: 'Sông Bung 6',      area_km2: 2386,  q0: 119,   MNDBT: 31.8,   MNC: 31.8,   design_flood_level: 45.89,  check_flood_level: 49.98,  W_total: 3.29,   W_useful: 0 },
};
const round3 = v => Math.round(v * 1000) / 1000;
/** Phụ lục I QĐ 2138 + các trường kỹ thuật chưa có trong sổ tay (lấy QĐ 1865, ghi trong `from_1865`) */
export const LAKES = Object.fromEntries(Object.entries(PL1).map(([k, v]) => {
    const old = LAKES_1865[k] ?? {};
    const from_1865 = ['peak_q', 'flood_level', 'check_P', 'dam', 'gates', 'gate_sill', 'free_sill', 'free_width', 'q_plant', 'mw', 'units']
        .filter(f => old[f] != null);
    return [k, {
        ...Object.fromEntries(from_1865.map(f => [f, old[f]])),
        name: old.name ?? v.reg_name, ...v, W_dead: round3(v.W_total - v.W_useful), from_1865,
        ...(old.note && { note: old.note }),
    }];
}));

/** Phụ lục II (Z ~ F ~ W): sổ tay không chép – dùng bảng QĐ 1865. Sông Bung 2: W(605 m) = 94,32 theo bảng cũ,
 *  trong khi Phụ lục I QĐ 2138 ghi W toàn bộ 91,28 – cần bảng Z-W mới của QĐ 2138. */
export const ZFW = ZFW_1865;

/** Đ6.2 Bảng 1 (mực nước cao nhất trong điều kiện bình thường) và Đ6.3 Bảng 2 (mực nước đón lũ thấp nhất), m.
 *  4 kỳ; mỗi ô là [từ, đến] (hai số bằng nhau = một giá trị). */
export const FLOOD_WINDOWS = [
    { id: 1, from: '09-01', to: '09-30', label: '01/9–30/9' },
    { id: 2, from: '10-01', to: '10-31', label: '01/10–31/10' },
    { id: 3, from: '11-01', to: '11-21', label: '01/11–21/11' },
    { id: 4, from: '11-22', to: '12-20', label: '22/11–20/12' },
];
export const TABLE1 = {
    1: [[374, 374], [373, 373], [374, 376], [377, 380]],
    2: [[254, 254], [253, 253], [253, 255], [256, 258]],
    4: [[168, 168], [167, 167], [168, 171], [173, 175]],
    3: [[217, 217], [216.5, 216.5], [217.5, 218], [218.5, 222.5]],
    9: [[599, 599], [599, 599], [600, 601], [602, 605]],
};
export const TABLE2 = {
    1: [[367, 368], [367, 368], [367, 368], [376, 376]],
    2: [[249, 251], [249, 251], [249, 251], [255, 255]],
    4: [[162, 163], [162, 163], [162, 163], [172, 172]],
    3: [[214, 216], [214, 216], [214, 216], [218, 218]],
    9: [[594, 598], [594, 598], [594, 598], [601, 601]],
};

/** Đ6.4 Bảng 3 – mực nước tại trạm thủy văn để quyết định cắt, giảm lũ (m), theo từng hồ */
export const TABLE3 = {
    1: [{ station: 'Hội Khách', range: [15.5, 16.0] }, { station: 'Ái Nghĩa', range: [8.0, 8.5] }],
    3: [{ station: 'Hội Khách', range: [15.5, 16.0] }, { station: 'Ái Nghĩa', range: [8.0, 8.5] }],
    2: [{ station: 'Thành Mỹ', range: [19.0, 20.5] }, { station: 'Ái Nghĩa', range: [8.0, 8.5] }],
    4: [{ station: 'Nông Sơn', range: [13.0, 14.0] }, { station: 'Câu Lâu', range: [3.0, 3.5] }],
};
/** Mực nước quyết định theo trạm (lấy cận dưới Bảng 3 – "khi trạm đạt Bảng 3") */
export const STATION_DECISION = { 'Hội Khách': [15.5, 16.0], 'Ái Nghĩa': [8.0, 8.5], 'Thành Mỹ': [19.0, 20.5], 'Nông Sơn': [13.0, 14.0], 'Câu Lâu': [3.0, 3.5] };

/** Đ7.2a, Đ8–11 – ngưỡng lưu lượng về hồ (m³/s): start = "lũ đến hồ" (bắt đầu giảm lũ); maintain [từ, đến];
 *  cut: > cut → cắt, giảm lũ. stations: trạm theo dõi (cả trạm Bảng 3 lẫn trạm báo động II/I). */
export const FLOW_RULES = {
    1: { start: 450, maintain: [450, 600], cut: 600, stations: ['Hội Khách', 'Ái Nghĩa'], art: 'Đ9' },
    3: { start: 550, maintain: [550, 700], cut: 700, stations: ['Hội Khách', 'Ái Nghĩa'], art: 'Đ9' },
    2: { start: 550, maintain: [550, 700], cut: 700, stations: ['Thành Mỹ', 'Ái Nghĩa'], art: 'Đ8' },
    4: { start: 900, maintain: [900, 1500], cut: 1500, stations: ['Nông Sơn', 'Câu Lâu'], art: 'Đ11' },
    9: { start: 150, maintain: [150, 200], cut: 200, stations: ['Ái Nghĩa'], art: 'Đ10', return_below: 100,
         note: 'Sông Bung 2 duy trì khi Ái Nghĩa đạt báo động II; về Bảng 1 khi Q về < 100 m³/s. Khi Sông Bung 4 cắt lũ, Sông Bung 2 xả nhỏ hơn Q về (Đ10.5).' },
};
/** Trạm theo dõi của từng nhánh (dùng khi lấy số liệu trạm) */
export const CONTROL_STATIONS = {
    vugia: ['Thành Mỹ', 'Hội Khách', 'Ái Nghĩa'],
    thubon: ['Nông Sơn', 'Câu Lâu'],
};

/** Đ12 – các hồ phối hợp (trong khi các hồ chủ lực vận hành giảm lũ). Không được gây lũ chồng lũ. */
export const COORDINATING = {
    follow_inflow: [7, 8, 12, 17],                     // Sông Bung 4A, 5, Sông Tranh 3, 4: xả bằng Q về (±10%)
    contribute: [13, 16, 18, 19],                      // Za Hung, Sông Côn 2 bậc 2, Đak Mi 2, Đak Mi 4C: góp phần giảm lũ, bảo đảm an toàn
    safety_only: ['AV3', 11, 'SC2B1', 14, 'DM4B', 15], // A Vương 3, Sông Bung 6, Sông Côn 2 bậc 1, Đak Mi 3, 4B, Khe Diên: bảo đảm an toàn công trình
};

/** Đ14 – tích nước cuối mùa lũ */
export const STORAGE = {
    from: '11-22',              // khi không có tình huống giảm lũ và bản tin 10 ngày tới không có hình thế mưa lũ lớn
    drought_from: '11-15',      // có nguy cơ hạn: đề xuất tích từ 15/11
    reply_days: 3,              // Chủ tịch UBND TP trả lời trong 03 ngày; quá hạn thì Chủ hồ được tự tích và báo cáo ngay
};

/** Đ15 – mùa lũ, điều kiện bình thường: Q xả trung bình ngày tối thiểu (m³/s).
 *  'inflow20' = xả bằng Q về (±20%). Hồ đã về MNC mà Q về < mức tối thiểu thì xả bằng Q về. */
export const MIN_FLOW_FLOOD_SEASON = {
    8: 40, 4: 27, 3: 25, 7: 25, 1: 15, 15: 2, SC2B1: 1.5,
    2: { to_vugia: 3, note: 'Đak Mi 4A xả liên tục về Vu Gia ≥ 3 m³/s' },
    12: 'inflow20', 17: 'inflow20', 16: 'inflow20',
};
export const HOLIDAY_REDUCTION = {   // Đ15.9, Đ19.5: ngày nghỉ được giảm xả tối đa 50%
    max: 0.5, lakes: [1, 3, 9, 4, 7, 8],
    by: 'Đơn vị vận hành hệ thống điện quốc gia, thống nhất với Sở CT, Sở NN&MT',
};

/** Đ18 – thời kỳ mùa cạn */
export const DRY_PERIODS = [
    { id: 'I', ranges: [['12-21', '01-31'], ['04-11', '05-10']] },
    { id: 'II', ranges: [['02-01', '04-10']] },
    { id: 'III', ranges: [['05-11', '06-10']] },
    { id: 'IV', ranges: [['06-11', '08-31']] },
];

const SCHEDULE_2X = '≥ 02 đợt/ngày; bắt đầu không muộn hơn 6h, kết thúc không sớm hơn 22h; mỗi đợt ≥ 4 giờ; tổng ≥ 12 giờ';
/** Đ20–26 – mùa cạn: Q xả trung bình ngày (m³/s) theo thời kỳ, tùy mực nước hồ so với khoảng Phụ lục III.
 *  above: không nhỏ hơn; within/below: [từ, đến]. */
export const DRY_FLOW = {
    1: { above: { I: 22, II: 26, III: 35, IV: 28 }, within: { I: [18, 22], II: [22, 26], III: [30, 35], IV: [24, 28] },
         below: { I: [15, 18], II: [18, 22], III: [25, 30], IV: [20, 24] }, hours: SCHEDULE_2X, art: 'Đ20' },
    3: { above: { I: 35, II: 40, III: 55, IV: 40 }, within: { I: [28, 35], II: [30, 40], III: [40, 55], IV: [30, 40] },
         below: { I: [25, 28], II: [25, 30], III: [35, 40], IV: [25, 30] }, hours: SCHEDULE_2X, art: 'Đ21' },
    4: { above: { I: 42, II: 50, III: 90, IV: 52 }, within: { I: [32, 42], II: [40, 50], III: [80, 90], IV: [42, 52] },
         below: { I: [27, 37], II: [35, 45], III: [70, 80], IV: [37, 47] }, hours: '≥ 7 giờ/ngày (thời kỳ I, II, IV); ≥ 12 giờ/ngày (thời kỳ III)', art: 'Đ22' },
    15: { above: { I: 5, II: 5, III: 6, IV: 5 }, within: { I: [2, 5], II: [2, 5], III: [3, 6], IV: [2, 5] },
          below: { I: [1, 2], II: [1, 2], III: [2, 3], IV: [1, 2] }, hours: 'Không quy định số giờ xả', art: 'Đ24.3' },
    SC2B1: { above: { I: 2, II: 2, III: 4, IV: 2 }, within: { I: [1, 2], II: [1, 2], III: [2.5, 4], IV: [1, 2] },
             below: { I: [0.7, 1], II: [0.7, 1], III: [1, 2.5], IV: [0.7, 1] }, hours: '≥ 12 giờ/ngày', art: 'Đ24.2' },
    // Đak Mi 4A về Vu Gia (Đ23) theo mực nước TB ngày hôm trước tại Ái Nghĩa (Cục KTTV gửi trước 13h hằng ngày)
    2: { by_ai_nghia: [
        { below: 2.67, I_II_IV: { q: 25, hours: '23h–11h hôm sau' }, III: { q: 25, hours: 'liên tục 24/24 giờ' } },
        { between: [2.67, 2.80], I_II_IV: { min: 16, hours: '23h–11h hôm sau' }, III: { q: 25, hours: '23h–11h hôm sau' } },
        { above: 2.80, I_II_IV: { min: 6, hours: '23h–11h hôm sau' }, III: { min: 10, hours: '23h–11h hôm sau' } }],
        art: 'Đ23', note: 'Phát điện về Thu Bồn chỉ sau khi bảo đảm phần xả về Vu Gia; giữ hồ trong khoảng Phụ lục III hoặc cao hơn' },
    9: { min: { I: 6, II: 6, III: 10, IV: 6 }, art: 'Đ24.1', note: 'Xả bổ sung khi Sông Bung 4 thấp hơn Phụ lục III' },
    7: { rule: 'Xả bằng Q về (±10%), theo kế hoạch xả của Sông Bung 4', hours: SCHEDULE_2X, art: 'Đ25' },
    8: { range: { I: [80, 120], II: [80, 120], III: [120, 180], IV: [80, 120] }, max_level: 60.0, hours: SCHEDULE_2X, art: 'Đ25',
         note: 'Hồ đạt 60,0 m mà Q về còn tăng thì được tăng xả' },
    11: { rule: 'Phối hợp Sông Bung 5', art: 'Đ26' },
    12: { rule: 'Xả bằng Q về (±20%) khi bậc trên xả', art: 'Đ26' },
    17: { rule: 'Xả bằng Q về (±20%) khi bậc trên xả', art: 'Đ26' },
    16: { rule: 'Xả bằng Q về (±20%) khi bậc trên xả', art: 'Đ26' },
    AV3: { rule: 'Phối hợp hồ bậc trên, bậc dưới', art: 'Đ26' },
    13: { rule: 'Phối hợp hồ bậc trên, bậc dưới', art: 'Đ26' },
    18: { rule: 'Phối hợp hồ bậc trên, bậc dưới', art: 'Đ26' },
    14: { rule: 'Phối hợp hồ bậc trên, bậc dưới', art: 'Đ26' },
    DM4B: { rule: 'Phối hợp hồ bậc trên, bậc dưới', art: 'Đ26' },
    19: { rule: 'Phối hợp hồ bậc trên, bậc dưới', art: 'Đ26' },
};

/** Đ19.4, Đ27 – đập dâng An Trạch */
export const AN_TRACH = {
    min_level: 1.6, hours: 12,
    lakes: [1, 3, 2, 7, 8, 11, 'SC2B1'],
    rule: 'Mực nước thượng lưu An Trạch < 1,6 m trong 12 giờ liên tục: Chủ tịch UBND TP điều chỉnh xả của A Vương, Sông Bung 4, Đak Mi 4A, Sông Bung 4A, 5, 6, Sông Côn 2 bậc 1 và đập An Trạch',
};

/** Phụ lục III – khoảng mực nước (m) để điều hành mùa cạn, 25 kỳ từ 21/12 đến 31/8. */
const P3_PERIODS = [
    ['12-21', '12-31'], ['01-01', '01-10'], ['01-11', '01-20'], ['01-21', '01-31'], ['02-01', '02-10'], ['02-11', '02-20'],
    ['02-21', '02-29'], ['03-01', '03-10'], ['03-11', '03-20'], ['03-21', '03-31'], ['04-01', '04-10'], ['04-11', '04-20'],
    ['04-21', '04-30'], ['05-01', '05-10'], ['05-11', '05-20'], ['05-21', '05-31'], ['06-01', '06-10'], ['06-11', '06-20'],
    ['06-21', '06-30'], ['07-01', '07-10'], ['07-11', '07-20'], ['07-21', '07-31'], ['08-01', '08-10'], ['08-11', '08-20'],
    ['08-21', '08-31'],
];
const rep = (a, n) => Array(n).fill(a);
const P3 = {
    1: [...rep([375.5, 378.3], 5), [375.2, 378.1], [374.5, 377.6], [373.7, 377.0], [372.9, 376.0], [371.9, 374.9], [370.8, 373.4],
        [369.4, 372.2], [368.5, 371.3], [367.4, 370.6], [366.3, 369.5], [364.1, 366.8], [361.5, 363.7], [358.5, 360.8], [356.3, 359.2],
        [354.3, 357.1], [352.1, 354.9], [350.2, 353.0], [347.9, 350.7], [345.2, 348.0], [342.6, 345.4]],
    2: [...rep([254.7, 256.4], 9), [254.6, 256.2], [254.3, 255.9], [253.9, 255.5], [253.6, 255.1], [253.3, 254.8], [253.1, 254.6],
        [252.5, 253.8], [251.5, 252.7], [250.1, 251.4], [248.6, 250.0], [247.5, 248.9], [246.5, 247.9], [245.3, 246.7], [243.8, 245.4],
        [242.4, 244.0], [240.5, 242.5]],
    4: [...rep([171.4, 173.5], 5), [171.3, 173.4], [171.2, 173.3], [170.8, 172.9], [170.3, 172.3], [169.5, 171.6], [169.1, 171.3],
        [168.3, 170.5], [167.6, 169.8], [167.0, 169.0], [166.3, 168.1], [163.1, 164.9], [159.6, 161.2], [156.3, 157.4], [153.9, 155.9],
        [152.1, 154.1], [150.3, 152.3], [148.7, 150.7], [146.8, 148.8], [145.0, 147.0], [142.2, 145.1]],
    3: [...rep([218.0, 219.6], 7), [217.8, 219.4], [217.6, 219.2], [217.4, 218.9], [217.0, 218.6], [216.6, 218.2], [216.3, 217.9],
        [216.1, 217.6], [215.7, 217.1], [214.7, 216.1], [213.5, 215.2], [212.5, 214.1], [211.3, 212.8], [210.5, 212.0], [209.7, 211.2],
        [208.9, 210.4], [207.8, 209.8], [206.7, 208.7], [205.3, 207.5]],
    15: [...rep([204.3, 205.3], 4), ...rep([203.6, 205.2], 3), ...rep([202.5, 205.1], 3), ...rep([201.2, 204.5], 3),
         ...rep([199.8, 203.7], 3), ...rep([198.2, 201.9], 3), ...rep([195.1, 199.9], 3), ...rep([190.0, 197.5], 3)],
    SC2B1: [...rep([337.0, 338.0], 4), ...rep([336.6, 337.6], 3), ...rep([335.3, 336.4], 3), ...rep([333.6, 334.8], 3),
            ...rep([332.0, 333.2], 3), ...rep([328.2, 329.7], 3), ...rep([325.4, 327.2], 3), ...rep([322.5, 324.5], 3)],
};
export const DRY_LEVEL_RANGES = Object.fromEntries(Object.entries(P3).map(([k, v]) => {
    if (v.length !== P3_PERIODS.length) throw new Error(`Phụ lục III hồ ${k}: ${v.length} dòng, cần ${P3_PERIODS.length}`);
    return [k, P3_PERIODS.map((p, i) => ({ from: p[0], to: p[1], range: v[i] }))];
}));

/** Đ28, Đ29 – tình huống bất thường, khẩn cấp (Chủ tịch UBND TP được quyết vận hành khác Quy trình) */
export const EMERGENCY = {
    flood: [
        'Dự báo lũ, ngập lụt hạ du rủi ro thiên tai từ cấp 3 trở lên',
        'A Vương, Sông Bung 4, Đak Mi 4A hoặc Sông Tranh 2 đã dùng hết dung tích cắt lũ mà còn dự báo lũ lớn',
        'Ái Nghĩa vượt Bảng 3 khi A Vương, Sông Bung 4, Đak Mi 4A đã đạt MNDBT và lũ Vu Gia còn lên; hoặc Câu Lâu vượt Bảng 3 khi Sông Tranh 2 đã đạt MNDBT và lũ Thu Bồn còn lên',
        'Sự cố hoặc nguy cơ mất an toàn công trình, hạ tầng thiết yếu hạ du',
        'Tình huống khẩn cấp về thiên tai; tình huống khác đe dọa đập hoặc dân cư',
    ],
    flood_powers: 'Hạ mực nước thấp hơn Bảng 2; dùng một phần dung tích trên MNDBT để cắt lũ khi có phương án an toàn của Chủ hồ và đã báo Bộ Công Thương',
    dry: [
        'Lũ, ngập lụt rủi ro từ cấp 2 trở lên; khả năng có lũ trên lưu vực hồ; sự cố: Chủ tịch UBND TP quyết',
        'Mặn xâm nhập sâu sông Vu Gia: Chủ tịch UBND TP điều chỉnh A Vương, Sông Bung 4, Đak Mi 4A, Sông Bung 4A, 5, Sông Côn 2 bậc 1 và cửa van An Trạch để đẩy mặn',
        'Hạn hán, kịch bản nguồn nước thiếu hoặc thiếu nghiêm trọng: Bộ NN&MT chủ trì quyết định',
    ],
};

/** Đ41–43 – quan trắc, báo cáo (giờ Việt Nam) */
export const REPORTING = {
    flood: {
        observe_hours: [1, 7, 13, 19], bulletin: 'Bản tin dự báo 6, 12, 18, 24 giờ tới: lập 9h, gửi trước 11h',
        in_flood: 'Quan trắc mỗi giờ (4 lần/giờ khi trên MN lũ thiết kế); bản tin 3 giờ/lần có thời điểm đỉnh lũ',
        after_flood_days: 2, season_report: 'Trong 15 ngày sau 20/12',
    },
    dry: { observe_hours: [7, 19], release_plan: 'Kế hoạch xả ngày mai gửi trước 19h', ai_nghia: 'Cục KTTV gửi mực nước TB ngày Ái Nghĩa trước 13h' },
};

/** Lịch mốc trong năm */
export const MILESTONES = [
    { md: '08-31', label: 'Hạn tổng kiểm tra trước mùa lũ (Đ40)' },
    { md: '09-01', label: 'Bắt đầu mùa lũ' },
    { md: '10-01', label: 'Bảng 1 ở mức thấp nhất trong năm' },
    { md: '11-01', label: 'Bảng 1 nâng lần 1' },
    { md: '11-15', label: 'Sớm nhất được tích nước khi có nguy cơ hạn' },
    { md: '11-22', label: 'Bảng 1, 2 nâng lần 2; được tích nước cuối mùa lũ nếu đủ điều kiện' },
    { md: '12-20', label: 'Kết thúc mùa lũ' },
    { md: '12-21', label: 'Mùa cạn, thời kỳ I' },
];
