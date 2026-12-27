import express from "express";
import { publicLimit } from "../middlewares/rateLimit.middleware.js";
import { handle } from "../controller/hecIngest.controller.js";
import { publicActive } from "../../services/hec/review.service.js";

// Số liệu mô hình cho trang công khai: chỉ bản đã duyệt và đang dùng của từng hồ.
const router = express.Router();
router.get("/active", publicLimit, handle(req => publicActive(req.query)));

export default router;
