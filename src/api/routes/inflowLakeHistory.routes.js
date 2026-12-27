import express from "express";
import controller from "../controller/inflowLakeHistory.controller.js";
import { adminAuth } from "../middlewares/admin.middleware.js";

const router = express.Router();

router.get("/inflowlake-history/:lakeId", controller.getDataset);
// Nạp lại hoặc xóa sạch lịch sử vận hành hồ – chỉ quản trị
router.post("/backfill-inflowlake-history", adminAuth, controller.backfill);
router.post("/clean-backfill-inflowlake-history", adminAuth, controller.cleanAndBackfill);
router.post("/sync", adminAuth, controller.syncRecent);

export default router;
