import express from "express";
import { forecastFile, forecastState, requestForecast } from "../../services/floodForecast.service.js";

const router = express.Router();
const send = work => async (req, res) => {
    try {
        res.set("Cache-Control", "no-store").json(await work(req));
    } catch (err) {
        console.error("[FLOOD FORECAST]", err.message);
        res.status(500).json({ message: "Không đọc được dự báo" });
    }
};

router.get("/", send(() => forecastState()));
// Công khai như các API dự báo khác: mỗi giờ chỉ tính một lần nên bấm nhiều cũng không tốn thêm
router.post("/", send(() => requestForecast()));
router.get("/:id", send(req => forecastState(req.params.id)));
router.get("/:id/*file", async (req, res) => {
    try {
        const file = req.params.file.join("/");
        const found = await forecastFile(req.params.id, file);
        if (!found) return res.status(404).json({ message: "Không có tệp này" });
        if (found.gzip) res.set("Content-Encoding", "gzip");
        res.type(file.endsWith(".bin") ? "application/octet-stream" : file.split(".").pop());
        res.set("Cache-Control", "public, max-age=86400, immutable").send(found.data);
    } catch (err) {
        console.error("[FLOOD FORECAST]", err.message);
        res.status(500).json({ message: "Không đọc được dự báo" });
    }
});

export default router;
