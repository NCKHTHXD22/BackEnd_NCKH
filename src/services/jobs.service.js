// Danh mục tác vụ tự động và cách chạy một tác vụ. Lịch cron nằm ở src/jobs; file này không khởi động lịch nào
// nên trang quản trị gọi được mà không kéo theo cron.
import JobState from "../core/entities/JobState.js";
import { fetchRainStationRealtime, fetchRainHistory } from "./rainSync.service.js";
import rainLakeHistoryService from "./rainLakeHistory.service.js";
import inflowLakeService from "./inflowLake.service.js";
import inflowLakeHistoryService from "./inflowLakeHistory.service.js";
import { syncMuangap } from "./muangapWater.service.js";
import { syncVrain } from "./vrainFlood.service.js";
import { syncPcttHydro } from "./pcttHydro.service.js";
import { updateForecast } from "./forecastSync.service.js";
import { runFloodAlertCheck } from "./floodAlert.service.js";
import proximityAlertService from "./proximityAlert.service.js";

const autoStations = async () => {
    const [m, v] = await Promise.allSettled([syncMuangap(), syncVrain()]);
    if (m.status === "fulfilled") console.log(`✅ [CRON] Muangap: ${m.value.stations} trạm mực nước, ${m.value.with_data} có số liệu (mới ${m.value.upserted})`);
    if (v.status === "fulfilled") console.log(`✅ [CRON] VRain: ${v.value.towers} tháp, ${v.value.observations} số liệu giờ (mới ${v.value.upserted})`);
    const failed = [m, v].map((r, i) => (r.status === "rejected" ? `${["Muangap", "VRain"][i]}: ${r.reason.message}` : null)).filter(Boolean);
    if (failed.length) throw new Error(failed.join("; "));
    return { rows: m.value.with_data + v.value.observations };
};

/** run trả về { rows, message }. rows = 0 nghĩa là nguồn không trả số liệu, trừ khi emptyOk. */
export const JOBS = {
    rainRealtime:     { schedule: "0 * * * *",      every: 60, run: fetchRainStationRealtime },
    rainHistory:      { schedule: "5 * * * *",      every: 60, run: fetchRainHistory },
    rainLakeHistory:  { schedule: "2 * * * *",      every: 60, run: () => rainLakeHistoryService.generateAt(new Date()) },
    inflowLake:       { schedule: "10,40 * * * *",  every: 30, run: async () => { await inflowLakeService.updateAllLakeFromHistory(); return inflowLakeService.syncAllLakeHydroData(); } },
    inflowLakeHistory: { schedule: "15,45 * * * *", every: 30, run: () => inflowLakeHistoryService.syncRecentData() },
    pcttHydro:        { schedule: "20 * * * *",     every: 60, run: async () => { const r = await syncPcttHydro(); return { rows: r.observations, message: r.unparsed_rows ? `${r.unparsed_rows} dòng không đọc được` : undefined }; } },
    autoStations:     { schedule: "25 * * * *",     every: 60, run: autoStations },
    lstmForecast:     { schedule: "6 * * * *",      every: 60, run: () => updateForecast("lstm") },
    xgbForecast:      { schedule: "9 * * * *",      every: 60, run: () => updateForecast("xgb") },
    rfForecast:       { schedule: "12 * * * *",     every: 60, run: () => updateForecast("rf") },
    floodAlert:       { schedule: "*/15 * * * *",   every: 15, run: runFloodAlertCheck },
    proximityAlert:   { schedule: "*/5 * * * *",    every: 5,  emptyOk: true, run: async () => ({ rows: (await proximityAlertService.checkAllUsers()).checked }) },
};

const running = new Set();
export const isRunning = name => running.has(name);

const record = (name, set) => JobState.updateOne({ name }, { $set: set }, { upsert: true })
    .catch(err => console.error(`❌ [JOB] Không ghi được tình trạng ${name}:`, err.message));

/** Chạy một tác vụ và ghi lại kết quả. Không ném lỗi. Trả về false khi tác vụ đó đang chạy dở. */
export const runJob = async (name, trigger = "cron") => {
    if (running.has(name)) {
        console.warn(`⏭️  [JOB] ${name} đang chạy, bỏ qua lượt này`);
        return false;
    }
    running.add(name);
    try {
        await record(name, { status: "running", trigger, started_at: new Date() });
        let done;
        try {
            const { rows = null, message } = (await JOBS[name].run()) ?? {};
            const empty = !rows && !JOBS[name].emptyOk;
            done = { status: empty ? "empty" : "ok", rows, message: message ?? null };
        } catch (err) {
            console.error(`❌ [JOB] ${name}:`, err.message);
            done = { status: "error", rows: null, message: String(err.message).slice(0, 300) };
        }
        const now = new Date();
        await record(name, { ...done, finished_at: now, ...(done.status === "ok" && { last_ok_at: now }) });
        return true;
    } finally {
        running.delete(name);
    }
};

/** Tình trạng để hiển thị: thêm 'late' khi quá hai chu kỳ chưa chạy, 'never' khi chưa có lần nào. */
export const describe = (name, state, now = Date.now()) => {
    const { schedule, every } = JOBS[name];
    const base = { name, schedule, every_minutes: every, status: "never", ...(state && { ...state, _id: undefined }) };
    if (running.has(name)) return { ...base, status: "running" };
    if (!state) return base;
    // Máy chủ tắt giữa chừng thì bản ghi còn 'running' mãi: coi như lỗi
    if (state.status === "running") return { ...base, status: "error", message: "Lần chạy trước bị ngắt giữa chừng" };
    const late = !state.finished_at || now - new Date(state.finished_at) > (2 * every + 10) * 60e3;
    return { ...base, status: late && state.status !== "error" ? "late" : state.status };
};

const RANK = { error: 0, late: 1, empty: 2, never: 3, running: 4, ok: 5 };
export const listJobs = async () => {
    const states = new Map((await JobState.find({}).lean()).map(s => [s.name, s]));
    return {
        // DISABLE_JOBS=1: lịch không chạy trên máy chủ này, nên "chậm" là bình thường
        scheduler_on: process.env.DISABLE_JOBS !== "1",
        items: Object.keys(JOBS).map(n => describe(n, states.get(n))).sort((a, b) => RANK[a.status] - RANK[b.status]),
    };
};
