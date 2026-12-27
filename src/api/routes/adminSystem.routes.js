import express from "express";
import { adminAuth } from "../middlewares/admin.middleware.js";
import { audit } from "../../services/audit.service.js";
import { overview, waiting } from "../../services/adminOverview.service.js";
import { JOBS, isRunning, listJobs, runJob } from "../../services/jobs.service.js";
import { listLakeSpecs, updateLakeSpec } from "../../services/lakeSpecAdmin.service.js";
import { compareInflow } from "../../services/inflowCompare.service.js";
import { listHelpAdmin } from "../controller/help.controller.js";

// Phần quản trị ngoài duyệt nội dung: tổng quan, tác vụ tự động, thông số hồ, so sánh mô hình. Gắn ở /api/admin.
const router = express.Router();
router.use(["/overview", "/waiting", "/jobs", "/lake-specs", "/inflow-compare", "/help"], adminAuth);

const handle = fn => async (req, res) => {
    try {
        res.json(await fn(req, res));
    } catch (err) {
        if (!err.status) console.error("❌ [ADMIN]", err);
        res.status(err.status || 500).json({ error: err.status ? err.message : "Lỗi máy chủ" });
    }
};

router.get("/overview", handle(() => overview()));
router.get("/waiting", handle(() => waiting()));
router.get("/help", listHelpAdmin);

router.get("/jobs", handle(() => listJobs()));
// Dự báo cho 16 hồ mất vài phút nên trả lời ngay; trang quản trị hỏi lại /jobs để biết kết quả
router.post("/jobs/:name/run", async (req, res) => {
    const { name } = req.params;
    if (!Object.hasOwn(JOBS, name)) return res.status(404).json({ error: "Không có tác vụ này" });
    if (isRunning(name)) return res.status(409).json({ error: "Tác vụ đang chạy" });
    runJob(name, "manual").catch(err => console.error("❌ [JOB]", name, err.message));
    await audit(req, { action: "job.run", target_type: "job", target_id: name, target_label: name });
    res.status(202).json({ started: true });
});

router.get("/lake-specs", handle(async () => ({ items: await listLakeSpecs() })));
router.put("/lake-specs/:lake_id", handle(async req => {
    const { before, after, changed } = await updateLakeSpec(req.params.lake_id, req.body ?? {}, req.admin);
    const pick = s => Object.fromEntries(changed.map(k => [k, s[k] ?? null]));
    if (changed.length) await audit(req, { action: "lake.update", target_type: "lake", target_id: after.lake_id, target_label: after.name, before: pick(before), after: pick(after) });
    else req.audited = true;
    return after;
}));

router.get("/inflow-compare", handle(req => compareInflow(req.query)));

export default router;
