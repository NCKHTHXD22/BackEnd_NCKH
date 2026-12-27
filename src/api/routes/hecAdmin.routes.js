import express from "express";
import { adminAuth } from "../middlewares/admin.middleware.js";
import { handle } from "../controller/hecIngest.controller.js";
import * as review from "../../services/hec/review.service.js";
import { exportRun } from "../../services/hec/export.service.js";
import { listDevices, setDeviceStatus } from "../../services/hec/device.service.js";
import { audit } from "../../services/audit.service.js";

// Quản trị số liệu HEC-HMS: duyệt, kho phiên bản, máy gửi. Gắn ở /api/admin.
const router = express.Router();
router.use(["/hec-runs", "/hec-library", "/hec-devices"], adminAuth);

router.get("/hec-runs", handle(req => review.list(req.query)));
router.get("/hec-library", handle(() => review.library()));
router.get("/hec-runs/:id", handle(req => review.detail(req.params.id)));
router.get("/hec-runs/:id/series", handle(async req => ({ series: await review.readSeries(await review.getRun(req.params.id), req.query) })));

const logged = (fn, action) => handle(async req => {
    const { before, after, ...result } = await fn(req);
    await audit(req, { action: action ?? `hec.${req.body.decision}`, target_type: "hec_run", target_id: result.run._id, target_label: result.run.run_name,
        before, after: result.previous_active ? { ...after, replaced: result.previous_active.run_name } : after });
    return result;
});
router.patch("/hec-runs/:id/review", logged(req => review.review(req.params.id, req.body ?? {}, req.admin)));
router.patch("/hec-runs/:id/activate", logged(req => review.activate(req.params.id, req.body ?? {}), "hec.activate"));

router.get("/hec-runs/:id/export", async (req, res) => {
    try {
        const format = req.query.format ?? "xlsx";
        if (!["xlsx", "csv"].includes(format)) return res.status(400).json({ error: "format phải là xlsx hoặc csv" });
        await exportRun(await review.getRun(req.params.id), format, res);
    } catch (err) {
        console.error("❌ [HEC] Xuất tệp:", err.message);
        if (res.headersSent) return res.destroy();
        res.status(err.status || 500).removeHeader("Content-Disposition");
        res.json({ error: err.status ? err.message : "Lỗi máy chủ" });
    }
});

router.get("/hec-devices", handle(() => listDevices()));
const setStatus = (status, action) => handle(async req => {
    const { before, after } = await setDeviceStatus(req.params.id, status);
    await audit(req, { action, target_type: "hec_device", target_id: after._id, target_label: after.machine_name, before: { status: before.status }, after: { status } });
    return after;
});
router.post("/hec-devices/:id/approve", setStatus("approved", "device.approve"));
router.post("/hec-devices/:id/revoke", setStatus("revoked", "device.revoke"));

export default router;
