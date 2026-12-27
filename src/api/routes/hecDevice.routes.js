import express from "express";
import rateLimit from "express-rate-limit";
import { hecIdentify } from "../middlewares/hecToken.middleware.js";
import { registerDevice } from "../../services/hec/device.service.js";
import { handle } from "../controller/hecIngest.controller.js";

// Plugin hec_push từ 1.1.0: máy tự đăng ký để có mã truy cập, không phải nhập tay.
const router = express.Router();

const limit = max => rateLimit({ windowMs: 60 * 60 * 1000, max, message: { error: "Quá nhiều yêu cầu, vui lòng thử lại sau." } });

// Nhận nguyên văn để tự kiểm tra; giới hạn 5 KB và không nhận nội dung nén
router.post("/register", limit(20),
    express.raw({ type: () => true, limit: "5kb", inflate: false }),
    handle(req => {
        let body = null;
        try { body = JSON.parse(req.body.toString("utf8")); } catch { /* registerDevice trả 422 */ }
        return registerDevice(body, req.ip);
    }));

router.get("/me", limit(600), hecIdentify, handle(async req => ({
    device_id: req.hecOwner.device_id ? String(req.hecOwner.device_id) : null,
    machine_name: req.hecOwner.source,
    status: req.hecOwner.status,
})));

// express.raw báo lỗi 413 khi quá lớn, 415 khi bị nén
router.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    res.status(err.status === 415 ? 413 : err.status || 500).json({ error: "Yêu cầu quá lớn hoặc không đúng dạng" });
});

export default router;
