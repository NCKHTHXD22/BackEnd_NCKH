/**
 * Đánh giá chế độ vận hành hồ theo Quy trình vận hành liên hồ Vu Gia – Thu Bồn hiện hành:
 * QĐ 2138/QĐ-TTg ngày 06/11/2026 (src/api/config/qd2138.js). Lõi thuần (không truy cập CSDL), dùng trong
 * lakeCalc.operationRecommendation(), digital_twin/scripts/21_regulation_replay.mjs và kiểm thử.
 * QĐ 1865 (hiệu lực đến 05/11/2026) vẫn ở lienHo1865.js để chạy lại các trận lũ cũ; `evaluateAt` chọn theo ngày.
 *
 * Kết quả giữ các trường của evaluate1865 (mode, reason, pre_flood_max, min_flood_level, flow_thresholds…) để
 * web/mobile/bản đồ số dùng chung. Giá trị `mode`:
 *   lower (hạ thấp về Bảng 2) · maintain (duy trì, xả = Q về ±10%) · cut (cắt, giảm lũ) · safety (an toàn công trình, Đ13)
 *   lower_to_pre_flood (đưa về Bảng 1) · normal · store (tích nước cuối mùa, Đ14)
 *   follow_inflow / cooperate / safety_only (hồ phối hợp, Đ12)
 *
 * Giới hạn: Đ7–11 quyết định theo CẢ mực nước trạm (Bảng 3, báo động I/II) VÀ lưu lượng về hồ – "điều kiện nào đến
 * trước thì áp dụng". Không truyền `stations` thì chỉ xét lưu lượng về hồ và ghi rõ trong `notes`.
 */
import {
    DECISION, FLOOD_SEASON, LAKES, FLOOD_WINDOWS, TABLE1, TABLE2, TABLE3, FLOW_RULES, COORDINATING,
    MIN_FLOW_FLOOD_SEASON, STORAGE, DRY_PERIODS, DRY_FLOW, DRY_LEVEL_RANGES, AUTHORITY, ORDER_LEAD_HOURS, HOLIDAY_REDUCTION,
} from '../api/config/qd2138.js';
import { evaluate1865 } from './lienHo1865.js';

/** "MM-DD" theo giờ Việt Nam */
export function monthDayVN(date) {
    return new Date(date.getTime() + 7 * 3600e3).toISOString().slice(5, 10);
}
const inRange = (md, from, to) => (from <= to ? md >= from && md <= to : md >= from || md <= to);
const md2 = md => (md === '02-29' ? '02-28' : md);
const fmt = v => String(Math.round(v * 100) / 100).replace('.', ',');
const rng = r => (r[0] === r[1] ? fmt(r[0]) : `${fmt(r[0])}–${fmt(r[1])}`);
const has = (list, key) => list.some(k => String(k) === String(key));

export const EFFECTIVE_FROM = new Date('2026-11-06T00:00:00+07:00');

export function isFloodSeason(date) {
    return inRange(monthDayVN(date), FLOOD_SEASON.start, FLOOD_SEASON.end);
}
/** Kỳ của Bảng 1, 2 (1..4) trong mùa lũ; null ngoài mùa lũ */
export function floodWindow(date) {
    const md = monthDayVN(date);
    return FLOOD_WINDOWS.find(w => inRange(md, w.from, w.to)) ?? null;
}
/** Thời kỳ mùa cạn (Đ18) */
export function dryPeriod(date) {
    const md = monthDayVN(date);
    return DRY_PERIODS.find(p => p.ranges.some(([a, b]) => inRange(md, a, b)))?.id ?? null;
}
/** Khoảng mực nước Phụ lục III ứng với ngày (mùa cạn) */
export function dryLevelRange(lakeKey, date) {
    const rows = DRY_LEVEL_RANGES[lakeKey];
    if (!rows) return null;
    const md = md2(monthDayVN(date));
    return rows.find(r => inRange(md, r.from, md2(r.to)))?.range ?? null;
}

/**
 * @param {object} o
 * @param {number|string} o.lakeId   lake_id (hoặc mã AV3, DM4B, SC2B1)
 * @param {Date}    o.date
 * @param {number}  o.htl             mực nước hồ (m)
 * @param {number}  o.qIn             lưu lượng về hồ (m³/s)
 * @param {boolean} [o.floodForecast] Cục KTTV dự báo mưa lũ ảnh hưởng lưu vực trong 24–48 giờ (Đ7.2a); với tích nước
 *                                    cuối mùa: false = bản tin 10 ngày tới không có hình thế mưa lũ lớn (Đ14)
 * @param {boolean} [o.droughtRisk]   có cảnh báo nguy cơ hạn (Đ14.2: được đề xuất tích từ 15/11)
 * @param {object}  [o.stations]      { aboveAlarm2, aboveDecision, belowAlarm1 } – từ controlStationStatus(lakeId)
 * @param {number}  [o.aiNghia]       mực nước TB ngày hôm trước tại Ái Nghĩa (m) – Đak Mi 4A mùa cạn (Đ23)
 */
export function evaluateRegulation({ lakeId, date = new Date(), htl, qIn, floodForecast = null, droughtRisk = null, stations = null, aiNghia = null }) {
    const key = String(lakeId);
    const lake = LAKES[key];
    if (!lake) return { applicable: false, reason: `Hồ ${lakeId} không thuộc Quy trình liên hồ ${DECISION.number}` };
    const out = {
        applicable: true, decision: DECISION.label, decision_number: DECISION.number, lake: lake.name, reg_name: lake.reg_name, notes: [],
    };
    const flood = isFloodSeason(date);
    out.season = flood ? 'flood' : 'dry';
    const md = monthDayVN(date);

    if (flood) {
        const w = floodWindow(date);
        out.window = w.label;
        const b1 = TABLE1[key]?.[w.id - 1], b2 = TABLE2[key]?.[w.id - 1];
        const rule = FLOW_RULES[key];
        const mndbt = lake.MNDBT;

        if (rule) {
            out.pre_flood_max = b1[0] === b1[1] ? b1[0] : b1;        // Bảng 1 – giữ dạng số/khoảng như evaluate1865
            out.min_flood_level = b2[0];                             // Bảng 2 – cận dưới (không hạ thấp hơn)
            out.table1 = b1; out.table2 = b2;
            out.table3 = TABLE3[key] ?? null;
            out.flow_thresholds = { trigger: rule.start, start: rule.start, maintain: rule.maintain, cut: rule.cut };
            out.control_stations = rule.stations;
            out.authority = AUTHORITY.flood_control;
            out.order_lead_hours = ORDER_LEAD_HOURS;
            if (stations) out.station_status = stations;
            else out.notes.push(`Chưa có mực nước trạm ${rule.stations.join(', ')} – chỉ xét theo lưu lượng về hồ`);
            const floodComing = qIn >= rule.start || floodForecast === true;
            const cap = b1[1];

            if (htl >= mndbt && (qIn >= rule.start || stations?.aboveDecision)) {
                out.mode = 'safety';                                // Đ13
                out.reason = `Đạt MNDBT ${fmt(mndbt)} m mà lũ về hồ còn lớn → chuyển duy trì mực nước, sẵn sàng chế độ bảo đảm an toàn công trình theo quy trình đơn hồ; báo ngay UBND TP, ${AUTHORITY.flood_control}, Bộ Công Thương (Đ13)`;
            } else if (qIn > rule.cut || stations?.aboveDecision) {
                out.mode = 'cut';                                   // Đ7.1a bước 3
                out.reason = stations?.aboveDecision && !(qIn > rule.cut)
                    ? `Trạm hạ du đạt Bảng 3 → cắt, giảm lũ: xả nhỏ hơn Q về, không vượt MNDBT ${fmt(mndbt)} m (${rule.art})`
                    : `Q về ${fmt(qIn)} > ${fmt(rule.cut)} m³/s → cắt, giảm lũ: xả nhỏ hơn Q về, không vượt MNDBT ${fmt(mndbt)} m (${rule.art})`;
            } else if ((qIn >= rule.maintain[0] && qIn <= rule.maintain[1]) || stations?.aboveAlarm2) {
                out.mode = 'maintain';                              // Đ7.1a bước 2
                out.reason = stations?.aboveAlarm2 && !(qIn >= rule.maintain[0])
                    ? `Trạm hạ du đạt báo động II → duy trì mực nước hồ, xả bằng Q về (±10%) (${rule.art})`
                    : `Q về ${fmt(qIn)} m³/s trong khoảng ${rng(rule.maintain)} → duy trì mực nước hồ, xả bằng Q về (±10%) (${rule.art})`;
                out.q_out_range = [Math.round(qIn * 0.9), Math.round(qIn * 1.1)];
            } else if (floodComing && htl > b2[0]) {
                out.mode = 'lower';                                 // Đ7.1a bước 1
                out.reason = `Có lũ đến hồ hoặc dự báo mưa lũ 24–48 giờ, trạm hạ du dưới báo động II → hạ thấp mực nước (xả lớn hơn Q về), không thấp hơn ${rng(b2)} m (Bảng 2, kỳ ${w.label})`;
            } else {
                const storeOk = (md >= STORAGE.from || (droughtRisk === true && md >= STORAGE.drought_from)) && floodForecast === false;
                if (storeOk) {
                    out.mode = 'store';                             // Đ14
                    out.reason = `${md >= STORAGE.from ? 'Từ 22/11' : 'Từ 15/11 (có nguy cơ hạn)'}, không có tình huống giảm lũ và bản tin 10 ngày tới không có hình thế mưa lũ lớn → được tích nước, không vượt ${rng(b1)} m (Bảng 1). Chủ hồ đề xuất bằng văn bản; ${AUTHORITY.storage} trả lời trong ${STORAGE.reply_days} ngày (Đ14)`;
                } else if (htl > cap) {
                    out.mode = 'lower_to_pre_flood';                // Đ5.3, Đ5.5, Đ7.1a bước 4
                    out.reason = `Mực nước ${fmt(htl)} m cao hơn mực nước cao nhất bình thường ${rng(b1)} m (Bảng 1, kỳ ${w.label}) → đưa dần về Bảng 1 (Đ5.5)${stations?.belowAlarm1 ? '; trạm hạ du đã xuống dưới báo động I' : ''}`;
                } else {
                    out.mode = 'normal';
                    out.reason = `Vận hành bình thường: giữ mực nước từ ${rng(b2)} m (Bảng 2) đến không quá ${rng(b1)} m (Bảng 1), kỳ ${w.label}`;
                }
            }
            if (key === '9') {
                out.notes.push(rule.note);
                if (qIn < rule.return_below && htl > cap) out.notes.push(`Q về < ${rule.return_below} m³/s: đưa Sông Bung 2 về Bảng 1`);
            }
            if (md >= STORAGE.drought_from && md < STORAGE.from && out.mode !== 'store') out.notes.push('Từ 15/11 chỉ được tích nước sớm khi có cảnh báo nguy cơ hạn (Đ14.2)');
        } else if (has(COORDINATING.follow_inflow, key)) {
            out.mode = htl >= mndbt ? 'maintain' : 'follow_inflow';    // Đ12
            out.reason = htl >= mndbt
                ? `Đạt MNDBT ${fmt(mndbt)} m → duy trì mực nước, sẵn sàng chế độ an toàn công trình (Đ12, Đ13)`
                : 'Khi các hồ chủ lực vận hành giảm lũ: xả bằng Q về (±10%) (Đ12)';
            out.q_out_range = [Math.round(qIn * 0.9), Math.round(qIn * 1.1)];
        } else if (has(COORDINATING.contribute, key)) {
            out.mode = htl >= mndbt ? 'maintain' : 'cooperate';
            out.reason = 'Góp phần giảm lũ cho hạ du, bảo đảm an toàn công trình; không gây lũ chồng lũ (Đ12)';
        } else {
            out.mode = 'safety_only';
            out.reason = 'Vận hành theo quy trình đơn hồ, bảo đảm an toàn công trình; không gây lũ chồng lũ (Đ12)';
        }
        out.notes.push(`Chấp hành chỉ đạo của ${AUTHORITY.flood_control} hoặc ${AUTHORITY.emergency}; không gây lũ chồng lũ (Đ12)`);
        const mf = MIN_FLOW_FLOOD_SEASON[key];
        if (mf != null) out.min_flow = mf;                              // Đ15 (điều kiện bình thường)
    } else {
        const period = dryPeriod(date);
        out.dry_period = period;
        const range = dryLevelRange(key, date);
        out.level_range = range;                                       // Phụ lục III
        const df = DRY_FLOW[key];
        const pos = range && htl != null ? (htl > range[1] ? 'above' : htl < range[0] ? 'below' : 'within') : null;
        if (pos) out.level_position = pos;
        const posText = pos === 'above' ? 'cao hơn' : pos === 'below' ? 'thấp hơn' : 'trong';
        if (range && df?.above) {
            const v = df[pos][period];
            out.q_out_required = Array.isArray(v) ? { from: v[0], to: v[1] } : { min: v };
            out.reason = `Mùa cạn, thời kỳ ${period}: mực nước ${posText} khoảng ${rng(range)} m (Phụ lục III) → Q xả TB ngày ${Array.isArray(v) ? `${rng(v)}` : `≥ ${fmt(v)}`} m³/s (${df.art})`;
            if (df.hours) out.notes.push(df.hours);
        } else if (df?.by_ai_nghia) {                                   // Đak Mi 4A (Đ23)
            if (aiNghia == null) {
                out.reason = 'Mùa cạn: xả về Vu Gia theo mực nước TB ngày hôm trước tại Ái Nghĩa (Đ23) – chưa có số liệu Ái Nghĩa';
            } else {
                const row = df.by_ai_nghia.find(r => (r.below != null && aiNghia < r.below) || (r.between && aiNghia >= r.between[0] && aiNghia <= r.between[1]) || (r.above != null && aiNghia > r.above));
                const c = period === 'III' ? row.III : row.I_II_IV;
                out.q_out_required = c.q != null ? { from: c.q, to: c.q, to_vugia: true } : { min: c.min, to_vugia: true };
                out.reason = `Mùa cạn, thời kỳ ${period}, Ái Nghĩa ${fmt(aiNghia)} m → xả về Vu Gia ${c.q != null ? fmt(c.q) : `≥ ${fmt(c.min)}`} m³/s, ${c.hours} (Đ23)`;
            }
            out.notes.push(df.note);
            if (pos === 'below') out.notes.push('Hồ thấp hơn Phụ lục III: phải giảm phát điện về Thu Bồn (Đ23.2)');
        } else if (df?.min) {                                           // Sông Bung 2 (Đ24.1)
            out.q_out_required = { min: df.min[period] };
            out.reason = `Mùa cạn, thời kỳ ${period}: xả ≥ ${fmt(df.min[period])} m³/s trung bình ngày (${df.art})`;
            out.notes.push(df.note);
        } else if (df?.range) {                                         // Sông Bung 5 (Đ25)
            const v = df.range[period];
            out.q_out_required = { from: v[0], to: v[1] };
            out.reason = `Mùa cạn, thời kỳ ${period}: Q xả TB ngày ${rng(v)} m³/s (${df.art}). ${df.note}`;
            out.notes.push(df.hours);
        } else if (df) {
            out.rule = df;
            out.reason = `Mùa cạn, thời kỳ ${period}: ${df.rule} (${df.art})`;
            if (df.hours) out.notes.push(df.hours);
        } else {
            out.reason = 'Mùa cạn: phối hợp hồ bậc trên, bậc dưới (Đ26)';
        }
        if (pos === 'below') out.notes.push('Thấp hơn Phụ lục III đầu mùa cạn hoặc 30 ngày liên tục: Chủ hồ đề xuất, Chủ tịch UBND TP quyết điều chỉnh (Đ19.2–3)');
        if (has(HOLIDAY_REDUCTION.lakes, key)) out.notes.push('Ngày nghỉ được giảm xả tối đa 50% (Đ19.5)');
    }
    return out;
}

/** Chọn quy trình theo ngày: trước 06/11/2026 → QĐ 1865, từ 06/11/2026 → QĐ 2138 (dùng khi chạy lại trận lũ cũ). */
export function evaluateAt(args) {
    return (args.date ?? new Date()) < EFFECTIVE_FROM ? evaluate1865(args) : evaluateRegulation(args);
}
