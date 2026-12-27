import express from "express";
import { adminAuth } from "../middlewares/admin.middleware.js";
import { listAudit } from "../../services/audit.service.js";

const router = express.Router();
router.get("/", adminAuth, async (req, res) => {
    try {
        res.json(await listAudit(req.query));
    } catch (err) {
        console.error("❌ [AUDIT]", err.message);
        res.status(500).json({ error: "Lỗi máy chủ" });
    }
});

export default router;
