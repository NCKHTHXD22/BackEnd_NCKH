import mongoose from "mongoose";
import HecRun from "../../core/entities/HecRun.js";
import HecSeries from "../../core/entities/HecSeries.js";
import { CHECKS, PARAMETER, SERIES_POINTS } from "../../api/config/hec.js";
import { RESERVOIRS } from "../../api/config/reservoirs.js";
import { HecError } from "./error.js";
import { checkRun } from "./checks.js";
import { downsample } from "./series.js";
import { suggestLake } from "./lakes.js";

const need = (ok, status, message) => { if (!ok) throw new HecError(status, message); };
const COMPLETE = { status: "complete" };
const HIDDEN = { head_raw: 0, chunk_count: 0, values_per_chunk: 0 };
// Bản nhận trước khi có phần duyệt không có review_status: coi là đang chờ
const statusFilter = s => (s === "pending" ? { review_status: { $nin: ["approved", "rejected"] } } : { review_status: s });
export const REVIEW_STATUSES = ["pending", "approved", "rejected"];

const isLake = id => Number.isInteger(id) && Object.hasOwn(RESERVOIRS, id);

/** Chấm (lại) khi thiếu hoặc khi đã đổi ngưỡng; đồng thời gợi ý hồ cho bản cũ. Không đổi updatedAt. */
const ensureChecks = async run => {
    if (run.checks?.version === CHECKS.version) return run;
    const series = await HecSeries.find({ run_id: run._id, parameter: { $in: [PARAMETER.model, PARAMETER.observed] } }).sort({ index: 1 }).lean();
    const set = { checks: checkRun(series) };
    if (!run.lake_location) Object.assign(set, suggestLake(run.run_name, series));
    if (run.lake_id != null) delete set.lake_id;
    for (const k of Object.keys(set)) if (set[k] === undefined) delete set[k];
    await HecRun.updateOne({ _id: run._id }, { $set: set }, { timestamps: false });
    return { ...run, ...set };
};

const view = run => ({ ...run, review_status: run.review_status ?? "pending", is_active: Boolean(run.is_active) });

export const getRun = async id => {
    const run = mongoose.isValidObjectId(id) ? await HecRun.findOne({ _id: id, ...COMPLETE }, HIDDEN).lean() : null;
    need(run, 404, "Không có bộ số liệu này");
    return run;
};

export const detail = async id => {
    const run = view(await ensureChecks(await getRun(id)));
    const series = await HecSeries.find({ run_id: run._id }, { values: 0, _id: 0, run_id: 0 }).sort({ index: 1 }).lean();
    const active = run.lake_id == null ? null
        : await HecRun.findOne({ ...COMPLETE, lake_id: run.lake_id, is_active: true }, { run_name: 1, executed_at: 1, reviewed_at: 1 }).lean();
    return { ...run, series, active_run: active, thresholds: CHECKS };
};

export const list = async ({ review_status, lake_id, q, page = 1, limit = 20 }) => {
    const base = { ...COMPLETE };
    if (lake_id !== undefined && lake_id !== "") base.lake_id = Number(lake_id);
    if (q) {
        const rx = new RegExp(String(q).slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
        base.$or = [{ run_name: rx }, { project: rx }, { source: rx }];
    }
    need(!review_status || REVIEW_STATUSES.includes(review_status), 400, "Trạng thái không hợp lệ");
    const filter = review_status ? { ...base, ...statusFilter(review_status) } : base;
    const size = Math.min(Math.max(Number(limit) || 20, 1), 100), at = Math.max(Number(page) || 1, 1);
    const [runs, total, ...counts] = await Promise.all([
        HecRun.find(filter, HIDDEN).sort({ completed_at: -1, _id: -1 }).skip((at - 1) * size).limit(size).lean(),
        HecRun.countDocuments(filter),
        ...REVIEW_STATUSES.map(s => HecRun.countDocuments({ ...base, ...statusFilter(s) })),
    ]);
    // Lần lượt, không song song: mỗi bản cũ có thể phải đọc cả triệu giá trị
    const items = [];
    for (const run of runs) items.push(view(await ensureChecks(run)));
    return { items, total, page: at, limit: size, counts: Object.fromEntries(REVIEW_STATUSES.map((s, i) => [s, counts[i]])) };
};

export const pendingCount = () => HecRun.countDocuments({ ...COMPLETE, ...statusFilter("pending") });

const time = (v, name) => {
    if (v === undefined || v === "") return undefined;
    const t = Date.parse(v);
    need(!Number.isNaN(t), 400, `${name} không hợp lệ`);
    return t;
};

/** Chuỗi số liệu đã rút gọn để vẽ biểu đồ. */
export const readSeries = async (run, { location, parameter, from, to, max_points } = {}) => {
    const filter = { run_id: run._id };
    if (location) filter.location = String(location);
    if (parameter) filter.parameter = String(parameter);
    const maxPoints = Math.min(Math.max(Number(max_points) || SERIES_POINTS.default, 10), SERIES_POINTS.max);
    const range = { from: time(from, "from"), to: time(to, "to"), maxPoints };
    const rows = await HecSeries.find(filter).sort({ index: 1 }).limit(20).lean();
    return rows.map(({ values, _id, run_id, index, ...meta }) => ({ ...meta, ...downsample({ ...meta, values }, range) }));
};

// ---------------------------------------------------------------- Duyệt
const CONFLICT = "Bộ số liệu vừa được người khác thay đổi. Hãy tải lại trang rồi xem lại.";
const checkFresh = (run, updatedAt) => {
    need(updatedAt && !Number.isNaN(Date.parse(updatedAt)), 400, "Thiếu updatedAt");
    need(run.updatedAt.getTime() === Date.parse(updatedAt), 409, CONFLICT);
};

/** Cập nhật có điều kiện: chỉ ghi khi bản ghi vẫn như lúc người duyệt đọc. */
const save = async (run, set, unset) => {
    const saved = await HecRun.findOneAndUpdate({ _id: run._id, updatedAt: run.updatedAt }, { $set: set, ...(unset && { $unset: unset }) }, { returnDocument: "after", projection: HIDDEN }).lean();
    need(saved, 409, CONFLICT);
    return saved;
};

/**
 * Bật một bản cho hồ. Tắt bản cũ trước rồi bật bản mới, nên người đọc không bao giờ thấy hai bản cùng dùng.
 * Bật không được (bị người khác sửa, hoặc hai người cùng bật) thì bật lại bản cũ. Không dùng transaction vì
 * MongoDB chạy một nút không hỗ trợ.
 */
const activateWith = async (run, set) => {
    const lake_id = set.lake_id ?? run.lake_id;
    const previous = await HecRun.findOneAndUpdate({ lake_id, is_active: true, _id: { $ne: run._id } }, { $set: { is_active: false } }, { projection: { _id: 1, run_name: 1 } }).lean();
    try {
        return { saved: await save(run, { ...set, is_active: true }), previous };
    } catch (err) {
        if (previous) await HecRun.updateOne({ _id: previous._id, review_status: "approved" }, { $set: { is_active: true } }).catch(() => {});
        if (err.code === 11000) throw new HecError(409, CONFLICT);
        throw err;
    }
};

const summary = r => ({ review_status: r.review_status ?? "pending", is_active: Boolean(r.is_active), lake_id: r.lake_id ?? null, lake_location: r.lake_location ?? null, review_note: r.review_note ?? null });

export const review = async (id, { decision, lake_id, lake_location, activate, note, updatedAt }, admin) => {
    const run = await ensureChecks(await getRun(id));
    need(["approve", "reject", "reopen"].includes(decision), 400, "decision phải là approve, reject hoặc reopen");
    checkFresh(run, updatedAt);
    const text = typeof note === "string" ? note.trim().slice(0, 1000) : "";
    const stamp = { reviewed_by: admin?.name || admin?.username || "", reviewed_at: new Date() };

    let saved, previous = null;
    if (decision === "reopen") {
        saved = await save(run, { review_status: "pending", is_active: false }, { review_note: 1, reviewed_by: 1, reviewed_at: 1 });
    } else if (decision === "reject") {
        need(text, 400, "Hãy ghi lý do từ chối");
        saved = await save(run, { ...stamp, review_status: "rejected", is_active: false, review_note: text });
    } else {
        const lake = lake_id == null ? run.lake_id : Number(lake_id);
        need(isLake(lake), 400, "Hãy chọn hồ cho bộ số liệu này");
        const location = lake_location || run.lake_location;
        need(await HecSeries.exists({ run_id: run._id, location, parameter: PARAMETER.model }), 400, "Vị trí này không có chuỗi lưu lượng tính toán");
        const set = { ...stamp, review_status: "approved", review_note: text, lake_id: lake, lake_location: location };
        if (activate) ({ saved, previous } = await activateWith(run, set));
        else saved = await save(run, { ...set, is_active: false });
    }
    return { run: view(saved), previous_active: previous && { _id: previous._id, run_name: previous.run_name }, before: summary(run), after: summary(saved) };
};

export const activate = async (id, { updatedAt }) => {
    const run = await getRun(id);
    need(run.review_status === "approved", 409, "Chỉ dùng được bộ số liệu đã duyệt");
    checkFresh(run, updatedAt);
    if (run.is_active) return { run: view(run), previous_active: null, before: summary(run), after: summary(run) };
    const { saved, previous } = await activateWith(run, { lake_id: run.lake_id });
    return { run: view(saved), previous_active: previous && { _id: previous._id, run_name: previous.run_name }, before: summary(run), after: summary(saved) };
};

/** Kho số liệu: mỗi hồ có ít nhất một bản đã duyệt là một dòng, kèm mọi phiên bản; phần còn lại là hồ chưa có. */
export const library = async () => {
    const runs = await HecRun.find({ ...COMPLETE, review_status: "approved", lake_id: { $ne: null } }, HIDDEN).sort({ reviewed_at: -1 }).lean();
    const lakes = new Map();
    for (const r of runs) {
        if (!lakes.has(r.lake_id)) lakes.set(r.lake_id, []);
        lakes.get(r.lake_id).push(view(r));
    }
    const ids = Object.keys(RESERVOIRS).map(Number);
    return {
        lakes: ids.filter(i => lakes.has(i)).map(lake_id => ({ lake_id, active: lakes.get(lake_id).find(r => r.is_active) ?? null, versions: lakes.get(lake_id) })),
        missing: ids.filter(i => !lakes.has(i)),
    };
};

// ---------------------------------------------------------------- Công khai
const PUBLIC = { run_name: 1, engine: 1, engine_version: 1, project: 1, executed_at: 1, period_start: 1, period_end: 1, reviewed_at: 1, lake_id: 1, lake_location: 1, locations: 1 };
const ACTIVE = { ...COMPLETE, review_status: "approved", is_active: true };

// Liệt kê từng trường trả ra: thêm trường nội bộ vào HecRun sau này cũng không lộ
const publicRun = r => {
    const s = r.locations?.find(l => l.name === r.lake_location) ?? {};
    return {
        lake_id: r.lake_id, engine: r.engine, engine_version: r.engine_version, project: r.project, run_name: r.run_name,
        location: r.lake_location, executed_at: r.executed_at, period_start: r.period_start, period_end: r.period_end,
        approved_at: r.reviewed_at, peak_flow: s.peak_flow ?? null, peak_time: s.peak_time ?? null, volume: s.volume ?? null,
    };
};

export const activeRun = lake_id => HecRun.findOne({ ...ACTIVE, lake_id }, PUBLIC).lean();

export const publicActive = async ({ lake_id, from, to, max_points }) => {
    if (lake_id === undefined || lake_id === "") {
        return { items: (await HecRun.find(ACTIVE, PUBLIC).sort({ lake_id: 1 }).lean()).map(publicRun) };
    }
    need(isLake(Number(lake_id)), 400, "lake_id không hợp lệ");
    const run = await activeRun(Number(lake_id));
    if (!run) return { run: null, series: [] };
    const series = await readSeries(run, { location: run.lake_location, parameter: PARAMETER.model, from, to, max_points });
    return { run: publicRun(run), series: series.map(({ parameter, unit, start, interval_seconds, count, sampled, points }) => ({ parameter, unit, start, interval_seconds, count, sampled, points })) };
};
