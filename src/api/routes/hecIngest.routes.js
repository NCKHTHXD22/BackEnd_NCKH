import express from "express";
import rateLimit from "express-rate-limit";
import { hecIdentify, hecApproved } from "../middlewares/hecToken.middleware.js";
import { createHecRun, putHecChunk, completeHecRun, listHecRuns } from "../controller/hecIngest.controller.js";

// API nhận kết quả từ plugin hec_push (HES-RAS/hec_push). Quy ước gọi: xem README của plugin.
const router = express.Router();

// Chỉ đếm yêu cầu thất bại: chặn dò mã mà không cản việc gửi nhiều gói liên tiếp
router.use(rateLimit({
    windowMs: 60 * 1000,
    max: 30,
    skipSuccessfulRequests: true,
    message: { error: "Quá nhiều yêu cầu lỗi, vui lòng thử lại sau." },
}));
router.use(hecIdentify, hecApproved);
// Giữ nguyên văn nội dung để so SHA-256. Tự giải nén gzip; giới hạn tính trên kích thước sau giải nén.
router.use(express.raw({ type: "application/json", limit: "10mb" }));

router.get("/", listHecRuns);
router.post("/", createHecRun);
router.put("/:id/series", putHecChunk);
router.post("/:id/complete", completeHecRun);

export default router;
