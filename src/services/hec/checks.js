// Sáu tiêu chí chấm tự động một chuỗi tính toán so với thực đo. Chỉ để gợi ý, không chặn việc duyệt. Không truy cập CSDL.
import { CHECKS, PARAMETER } from "../../api/config/hec.js";
import { clean, timeAt, valueAt } from "./series.js";

const HOUR = 3600e3;
const round = (v, d) => (v === null || !Number.isFinite(v) ? null : Number(v.toFixed(d)));

export const nse = pairs => {
    if (pairs.length < 2) return null;
    const mean = pairs.reduce((a, p) => a + p.obs, 0) / pairs.length;
    let num = 0, den = 0;
    for (const { obs, sim } of pairs) { num += (obs - sim) ** 2; den += (obs - mean) ** 2; }
    return den > 0 ? 1 - num / den : null;
};

/** Ghép thực đo với giá trị tính toán cùng thời điểm (dời đi shiftMs); bỏ cặp thiếu một trong hai. */
export const pairUp = (observed, model, shiftMs = 0, every = 1) => {
    const pairs = [];
    for (let i = 0; i < observed.values.length; i += every) {
        const obs = clean(observed.values[i]);
        if (obs === null) continue;
        const t = timeAt(observed, i), sim = valueAt(model, t + shiftMs);
        if (sim !== null) pairs.push({ t, obs, sim });
    }
    return pairs;
};

export const peakOf = (pairs, key) => pairs.reduce((best, p) => (best === null || p[key] > best[key] ? p : best), null);

/** Số giờ mô hình đi sau (dương) hoặc đi trước (âm) thực đo, theo độ dời cho NSE cao nhất. */
export const bestShift = (observed, model) => {
    const every = Math.max(1, Math.ceil(observed.values.length / 5000));
    let best = null;
    // Xét từ 0 ra hai phía để khi bằng điểm thì chọn độ lệch nhỏ hơn
    for (let k = 0; k <= CHECKS.shift_hours.window; k++) {
        for (const h of k ? [k, -k] : [0]) {
            const score = nse(pairUp(observed, model, h * HOUR, every));
            if (score !== null && (best === null || score > best.score + 1e-9)) best = { hours: h, score };
        }
    }
    return best?.hours ?? null;
};

const byBand = (abs, { ok, look }) => (abs === null ? "look" : abs <= ok ? "ok" : abs <= look ? "look" : "fail");

/** Các phép đo so sánh hai chuỗi, dùng chung cho phần duyệt và phần so sánh mô hình. */
export const measure = pairs => {
    if (!pairs.length) return null;
    const sumObs = pairs.reduce((a, p) => a + p.obs, 0), sumSim = pairs.reduce((a, p) => a + p.sim, 0);
    const obsPeak = peakOf(pairs, "obs"), simPeak = peakOf(pairs, "sim");
    return {
        count: pairs.length,
        nse: round(nse(pairs), 3),
        rmse: round(Math.sqrt(pairs.reduce((a, p) => a + (p.sim - p.obs) ** 2, 0) / pairs.length), 1),
        volume_bias_pct: sumObs > 0 ? round((sumSim / sumObs - 1) * 100, 1) : null,
        peak_bias_pct: obsPeak.obs > 0 ? round((simPeak.sim / obsPeak.obs - 1) * 100, 1) : null,
        peak_time_hours: round((simPeak.t - obsPeak.t) / HOUR, 1),
        observed_peak: round(obsPeak.obs, 1), observed_peak_at: new Date(obsPeak.t),
        model_peak: round(simPeak.sim, 1), model_peak_at: new Date(simPeak.t),
    };
};

/** @returns {{has_observed: boolean, verdict: 'ok'|'look'|'fail'|'none', items: {key, value, status}[]}} */
export const checkSeries = (model, observed) => {
    const usable = observed ? observed.values.reduce((n, v) => n + (clean(v) !== null), 0) : 0;
    const pairs = model && usable ? pairUp(observed, model) : [];
    if (pairs.length < 2) return { has_observed: false, verdict: "none", items: [] };

    const m = measure(pairs);
    const shift = bestShift(observed, model);
    const missing = round((1 - usable / observed.values.length) * 100, 2);
    const items = [
        { key: "nse", value: m.nse, status: m.nse === null ? "look" : m.nse >= CHECKS.nse.ok ? "ok" : m.nse >= CHECKS.nse.look ? "look" : "fail" },
        { key: "volume_bias_pct", value: m.volume_bias_pct, status: byBand(m.volume_bias_pct === null ? null : Math.abs(m.volume_bias_pct), CHECKS.volume_bias_pct) },
        { key: "peak_bias_pct", value: m.peak_bias_pct, status: byBand(m.peak_bias_pct === null ? null : Math.abs(m.peak_bias_pct), CHECKS.peak_bias_pct) },
        { key: "peak_time_hours", value: m.peak_time_hours, status: Math.abs(m.peak_time_hours) <= CHECKS.peak_time_hours.ok ? "ok" : "look" },
        { key: "shift_hours", value: shift, status: shift !== null && Math.abs(shift) < CHECKS.shift_hours.look ? "ok" : "look" },
        { key: "missing_pct", value: missing, status: missing < CHECKS.missing_pct.look ? "ok" : "look" },
    ];
    const worst = ["fail", "look", "ok"].find(s => items.some(i => i.status === s));
    const { observed_peak, observed_peak_at, model_peak, model_peak_at } = m;
    return { has_observed: true, verdict: worst, items, observed_peak, observed_peak_at, model_peak, model_peak_at };
};

/** Chấm mọi vị trí có chuỗi lưu lượng tính toán của một lần chạy. */
export const checkRun = series => {
    const of = (location, parameter) => series.find(s => s.location === location && s.parameter === parameter);
    const names = [...new Set(series.filter(s => s.parameter === PARAMETER.model).map(s => s.location))];
    return {
        version: CHECKS.version,
        locations: names.map(name => ({ name, ...checkSeries(of(name, PARAMETER.model), of(name, PARAMETER.observed)) })),
    };
};
