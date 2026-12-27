// So sánh lưu lượng đến hồ giữa mô hình thủy văn (HEC-HMS), các mô hình học máy và số đo, trên cùng một trục giờ.
import fs from "node:fs";
import path from "node:path";
import InflowLakeHistory from "../core/entities/InflowLakeHistory.js";
import ForecastLSTM from "../core/entities/ForecastLSTM.js";
import ForecastHistory from "../core/entities/ForecastHistory.js";
import ForecastXGB from "../../XGBoots/ForecastXGB.js";
import ForecastRF from "../../ForecastRF/ForecastRF.js";
import HecSeries from "../core/entities/HecSeries.js";
import { PARAMETER } from "../api/config/hec.js";
import { RESERVOIRS } from "../api/config/reservoirs.js";
import { HecError } from "./hec/error.js";
import { getRun, activeRun } from "./hec/review.service.js";
import { measure } from "./hec/checks.js";
import { valueAt } from "./hec/series.js";

const HOUR = 3600e3, MAX_HOURS = 200 * 24, MAX_OFFSET = 8;
const HINDCAST = path.resolve(import.meta.dirname, "../data/ml_hindcast_2025.json");
export const LEADS = [6, 12, 24];

let cached;
/** Dự báo lại mùa lũ 2025, tạo bằng src/script/buildMlHindcast.py. Thiếu tệp thì chỉ mất phần so sánh năm 2025. */
const hindcast = () => {
    if (cached === undefined) {
        try { cached = JSON.parse(fs.readFileSync(HINDCAST, "utf8")); } catch { cached = null; }
    }
    return cached;
};

const need = (ok, status, message) => { if (!ok) throw new HecError(status, message); };
const time = (v, name) => {
    if (v === undefined || v === "") return null;
    const t = Date.parse(v);
    need(!Number.isNaN(t), 400, `${name} không hợp lệ`);
    return Math.floor(t / HOUR) * HOUR;
};
const round = v => (v === null || !Number.isFinite(v) ? null : Math.round(v * 10) / 10);
const some = column => column.some(v => v !== null);

/** Đặt các bản ghi lẻ vào trục giờ; nhiều bản ghi cùng giờ thì bản sau ghi đè. */
const onGrid = (rows, from, n, at, value) => {
    const out = Array(n).fill(null);
    for (const r of rows) {
        const k = Math.round((new Date(at(r)).getTime() - from) / HOUR), v = value(r);
        if (k >= 0 && k < n && Number.isFinite(v)) out[k] = v;
    }
    return out;
};

const fromHindcast = (lake, from, n, pick) => {
    const file = hindcast(), values = file?.lakes[lake] && pick(file.lakes[lake]);
    if (!values) return Array(n).fill(null);
    const shift = Math.round((from - Date.parse(file.start)) / HOUR);
    return Array.from({ length: n }, (_, i) => values[i + shift] ?? null);
};

/**
 * Bộ dữ liệu học máy và tệp HEC-HMS chứa cùng một chuỗi số đo nhưng ghi lệch giờ nhau (đo được: 1 giờ, riêng Sông Tranh 2 là 5 giờ).
 * Trả số giờ phải dời để hai chuỗi trùng nhau; 0 nếu dời không làm chúng khớp hẳn lên.
 */
export const clockOffset = (reference, other) => {
    const gap = s => {
        let sum = 0, count = 0;
        reference.forEach((v, i) => { const o = other(i + s); if (v !== null && o != null) { sum += Math.abs(v - o); count++; } });
        return count >= 48 ? sum / count : Infinity;
    };
    const zero = gap(0);
    let best = 0, least = zero;
    for (let s = -MAX_OFFSET; s <= MAX_OFFSET; s++) { const g = gap(s); if (g < least) { least = g; best = s; } }
    return Number.isFinite(zero) && least < zero / 2 ? best : 0;
};

export const compareInflow = async ({ lake_id, run_id, from, to, lead = 12 }) => {
    const lake = Number(lake_id), horizon = Number(lead);
    need(Object.hasOwn(RESERVOIRS, lake), 400, "lake_id không hợp lệ");
    need(LEADS.includes(horizon), 400, `lead phải là một trong ${LEADS.join(", ")}`);

    // Mặc định lấy bản đang dùng; người duyệt có thể so thử một bản đang chờ
    const run = run_id ? await getRun(run_id) : await activeRun(lake);
    need(!run || !run_id || run.lake_id == null || run.lake_id === lake, 400, "Bộ số liệu này thuộc hồ khác");
    let start = time(from, "from"), end = time(to, "to");
    start ??= run ? Math.ceil(run.period_start.getTime() / HOUR) * HOUR : Math.floor(Date.now() / HOUR) * HOUR - 72 * HOUR;
    end ??= run ? Math.floor(run.period_end.getTime() / HOUR) * HOUR : Math.floor(Date.now() / HOUR) * HOUR + 24 * HOUR;
    need(end > start, 400, "Thời điểm kết thúc phải sau thời điểm bắt đầu");
    need(end - start <= MAX_HOURS * HOUR, 400, `Khoảng thời gian tối đa ${MAX_HOURS / 24} ngày`);
    const n = (end - start) / HOUR + 1;

    const window = { $gte: new Date(start), $lte: new Date(end) };
    const live = Model => Model.find({ Id_Lake: lake, forecastTime: window }).sort({ forecastTime: 1 }).lean();
    const [history, lstm, xgb, rf, arimax, hecRows] = await Promise.all([
        InflowLakeHistory.find({ Id_Lake: lake, timestamp: window }, { timestamp: 1, qvao: 1 }).lean(),
        live(ForecastLSTM), live(ForecastXGB), live(ForecastRF),
        ForecastHistory.find({ reservoirId: lake, targetTime: window }).sort({ createdAt: 1 }).lean(),
        run ? HecSeries.find({ run_id: run._id, location: run.lake_location, parameter: { $in: [PARAMETER.model, PARAMETER.observed] } }).lean() : [],
    ]);
    const hecColumn = parameter => {
        const s = hecRows.find(r => r.parameter === parameter);
        return Array.from({ length: n }, (_, i) => (s ? valueAt(s, start + i * HOUR) : null));
    };

    const file = hindcast(), hecObserved = hecColumn(PARAMETER.observed);
    const base = file ? Math.round((start - Date.parse(file.start)) / HOUR) : 0;
    const offset = clockOffset(hecObserved, i => file?.lakes[lake]?.observed[base + i]);
    const old = pick => fromHindcast(lake, start + offset * HOUR, n, pick);

    // Số đo: lấy nguồn phủ nhiều giờ nhất, không trộn hai nguồn vào một đường
    const sources = [
        ["history", onGrid(history, start, n, r => r.timestamp, r => r.qvao)],
        ["hec", hecObserved],
        ["dataset", old(l => l.observed)],
    ].map(([key, column]) => ({ key, column, hours: column.filter(v => v !== null).length }));
    const best = sources.reduce((a, b) => (b.hours > a.hours ? b : a));
    const observed = best.hours ? best : { key: null, column: Array(n).fill(null) };

    const models = [];
    const add = (key, kind, column, extra = {}) => { if (some(column)) models.push({ key, kind, column, ...extra }); };
    add("hec", "hydrology", hecColumn(PARAMETER.model));
    for (const [key, rows] of [["lstm", lstm], ["xgb", xgb], ["rf", rf]]) {
        const grid = field => onGrid(rows, start, n, r => r.forecastTime, r => r[field]);
        const column = grid("qvao_forecast");
        if (some(column)) { add(key, "ml", column, { origin: "live", p10: grid("p10"), p90: grid("p90") }); continue; }
        const at = q => old(l => l.models[key]?.[horizon]?.[q]);
        add(key, "ml", at("p50"), { origin: "hindcast", lead_hours: horizon, p10: at("p10"), p90: at("p90") });
    }
    // ARIMAX lưu nhiều dự báo cho cùng một giờ: xếp theo lúc phát nên bản mới nhất thắng
    add("arimax", "statistical", onGrid(arimax, start, n, r => r.targetTime, r => r.value), { origin: "live" });

    // Kịch bản kết hợp: chỉ ở giờ mà mọi mô hình đều có giá trị, nếu không trung bình sẽ nhảy bậc khi một đường hết số liệu
    const complete = i => models.length > 1 && models.every(m => m.column[i] !== null);
    const across = fn => Array.from({ length: n }, (_, i) => (complete(i) ? fn(models.map(m => m.column[i])) : null));
    const combined = { low: across(v => Math.min(...v)), mid: across(v => v.reduce((a, b) => a + b) / v.length), high: across(v => Math.max(...v)) };

    // Chấm mọi mô hình trên đúng một tập giờ, để con số so được với nhau
    const scored = [];
    for (let i = 0; i < n; i++) if (observed.column[i] !== null && models.length && models.every(m => m.column[i] !== null)) scored.push(i);
    const score = column => measure(scored.map(i => ({ t: start + i * HOUR, obs: observed.column[i], sim: column[i] })));

    const points = Array.from({ length: n }, (_, i) => {
        const row = { t: start + i * HOUR, observed: round(observed.column[i]) };
        for (const m of models) {
            row[m.key] = round(m.column[i]);
            if (m.p10 && some(m.p10)) { row[`${m.key}_p10`] = round(m.p10[i]); row[`${m.key}_p90`] = round(m.p90[i]); }
        }
        for (const k of ["low", "mid", "high"]) row[k] = round(combined[k][i]);
        return row;
    });
    return {
        lake_id: lake, from: new Date(start), to: new Date(end), lead_hours: horizon,
        run: run && { _id: run._id, run_name: run.run_name, executed_at: run.executed_at, review_status: run.review_status ?? "approved" },
        observed_source: observed.key,
        dataset_offset_hours: models.some(m => m.origin === "hindcast") ? offset : 0,
        scored_hours: scored.length,
        models: models.map(({ key, kind, origin = null, lead_hours = null, p10, column }) => ({ key, kind, origin, lead_hours, has_band: Boolean(p10 && some(p10)), hours: column.filter(v => v !== null).length, metrics: score(column) })),
        combined: some(combined.mid) ? { metrics: score(combined.mid) } : null,
        points,
    };
};
