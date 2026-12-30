// Dự báo ngập 12 giờ tới cho bản đồ 3D. Người xem bấm mới tính, bằng digital_twin/scripts/26_forecast_package.py. Kết quả lưu
// vào cơ sở dữ liệu; ai mở lại trong cùng giờ đó thì dùng bản đã lưu, sang giờ mới thì tính lại.
import { exec } from "node:child_process";
import { mkdir, mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { gzip } from "node:zlib";
import { FloodForecastFile, FloodForecastRun } from "../core/entities/FloodForecast.js";

const WORK_DIR = process.env.FLOOD_FORECAST_DIR || path.resolve(import.meta.dirname, "../../data/flood-forecast");
const TIMEOUT = 5 * 60e3;
const KEEP = 6;                  // số bản giữ lại: gói cơ sở dữ liệu nhỏ, mỗi bản có thể vài MB khi lũ lớn
const RETRY_AFTER = 30e3;        // vừa lỗi thì chờ chừng này mới tính lại, để bấm liên tục không chạy dồn
const TYPICAL_S = 60;            // thời gian tính ước chừng khi chưa có bản nào

// Máy chủ có 2 GB RAM và chạy chung nhiều ứng dụng: giới hạn bộ nhớ, ưu tiên CPU thấp. Số liệu đọc thẳng từ backend này.
const dockerCommand = dir => "docker rm -f flood-forecast >/dev/null 2>&1; docker run --rm --name flood-forecast --network host "
    + `--memory=450m --memory-swap=900m --cpu-shares=256 -e NCKH_API=http://127.0.0.1:${process.env.PORT || 5001}/api -v "${dir}:/out" flood-forecast`;

/** 2026-12-30 16:25 giờ Việt Nam → 20261230T16 */
export const hourId = (at = Date.now()) => new Date(Number(at) + 7 * 3600e3).toISOString().slice(0, 13).replaceAll("-", "");

let current = null;              // lượt đang tính { id, started }: mỗi lúc chỉ một, ai bấm sau thì chờ chung
let failed = null;               // lỗi của lượt gần nhất { id, message, at }

// Tệp của bản mới nhất, giữ trong bộ nhớ (vài MB): cơ sở dữ liệu ở xa, mỗi lần hỏi mất vài phần mười giây.
const latest = { id: "", files: new Map() };
const remember = (id, files) => {
    if (id < latest.id) return;                          // người đang xem dở bản cũ thì đọc từ cơ sở dữ liệu
    if (id > latest.id) Object.assign(latest, { id, files: new Map() });
    for (const f of files) latest.files.set(f._id, f);
};

async function calculate(id, command) {
    if (await FloodForecastRun.exists({ _id: id })) return;
    const started = Date.now();
    await mkdir(WORK_DIR, { recursive: true });
    const dir = await mkdtemp(path.join(WORK_DIR, `${id}-`));
    try {
        await promisify(exec)(command ?? dockerCommand(dir), { timeout: TIMEOUT, maxBuffer: 4 * 1024 * 1024, env: { ...process.env, DT_FORECAST_OUT: dir } })
            .catch(err => {
                // Dòng cuối của stderr là lỗi thật; cả câu lệnh thì dài và lộ đường dẫn
                const last = String(err.stderr ?? "").trim().split("\n").pop();
                throw new Error(err.killed ? "Quá 5 phút chưa tính xong" : last || `Lệnh tính dừng với mã ${err.code}`);
            });
        const summary = JSON.parse(await readFile(path.join(dir, "summary.json"), "utf8"));
        const files = [];
        for (const e of await readdir(dir, { recursive: true, withFileTypes: true })) {
            if (!e.isFile() || e.name === "summary.json") continue;
            const file = path.join(e.parentPath, e.name);
            const zip = !e.name.endsWith(".png");
            const data = await readFile(file);
            files.push({ _id: `${id}/${path.relative(dir, file).replaceAll("\\", "/")}`, gzip: zip, data: zip ? await promisify(gzip)(data) : data });
        }
        await FloodForecastFile.deleteMany({ _id: { $gte: `${id}/`, $lt: `${id}0` } });      // sót lại từ lượt lưu dở
        await FloodForecastFile.insertMany(files);
        // Ghi sau cùng: có bản ghi này nghĩa là đã đủ tệp
        await FloodForecastRun.create({ _id: id, issue_time: summary.issue_time, duration_s: Math.round((Date.now() - started) / 1000), summary });
        remember(id, files);
        const [oldest] = await FloodForecastRun.find({}, "_id").sort({ _id: -1 }).skip(KEEP - 1).limit(1).lean();
        if (oldest) {
            await FloodForecastRun.deleteMany({ _id: { $lt: oldest._id } });
            await FloodForecastFile.deleteMany({ _id: { $lt: oldest._id } });
        }
        console.log(`✅ [FLOOD FORECAST] Bản ${id}: ${files.length} tệp, ${Math.round((Date.now() - started) / 1000)} giây`);
    } finally {
        await rm(dir, { recursive: true, force: true });
    }
}

const ready = run => ({ status: "ready", id: run._id, issue_time: run.issue_time, generated_at: run.generated_at });
const typical = async () => (await FloodForecastRun.findOne({}, "duration_s").sort({ _id: -1 }).lean())?.duration_s ?? TYPICAL_S;
const progress = async job => ({ status: "running", id: job.id, elapsed_s: Math.round((Date.now() - job.started) / 1000), typical_s: await typical() });

/** Tình trạng của một bản; không nêu mã thì là bản của giờ hiện tại. 'none': chưa ai bấm trong giờ này. */
export async function forecastState(id = hourId()) {
    const run = await FloodForecastRun.findById(id).lean();
    if (run) return ready(run);
    if (current?.id === id) return progress(current);
    if (failed?.id === id) return { status: "error", id, message: failed.message };
    return { status: "none", id, typical_s: await typical() };
}

/** Người xem bấm mở dự báo: có bản của giờ này thì trả về ngay, chưa có thì bắt đầu tính rồi báo tiến độ. */
export async function requestForecast(command) {
    const id = hourId();
    const run = await FloodForecastRun.findById(id).lean();
    if (run) return ready(run);
    if (!current) {
        if (failed?.id === id && Date.now() - failed.at < RETRY_AFTER) return { status: "error", id, message: failed.message };
        failed = null;
        const job = current = { id, started: Date.now() };
        calculate(id, command)
            .catch(err => { console.error(`❌ [FLOOD FORECAST] ${id}:`, err.message); failed = { id, message: String(err.message).slice(0, 300), at: Date.now() }; })
            .finally(() => { if (current === job) current = null; });
    }
    return progress(current);
}

/** Một tệp của bản đã lưu: { gzip, data }, hoặc null. */
export async function forecastFile(id, file) {
    const _id = `${id}/${file}`;
    const kept = latest.files.get(_id);
    if (kept) return kept;
    const found = await FloodForecastFile.findById(_id).lean();
    if (!found) return null;
    const data = Buffer.isBuffer(found.data) ? found.data : Buffer.from(found.data.buffer);
    remember(id, [{ ...found, data }]);
    return { ...found, data };
}
