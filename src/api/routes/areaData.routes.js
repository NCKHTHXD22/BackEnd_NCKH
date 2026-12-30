// Bộ tệp dựng bản đồ của các khu vực mô phỏng (Ô Loan: 74 MB). Để trên máy chủ, không đưa vào git.
// Tệp nào có bản nén sẵn <tên>.gz bên cạnh thì gửi bản nén.
import express from "express";
import { existsSync } from "node:fs";
import path from "node:path";

const DIR = process.env.AREA_DATA_DIR || path.resolve(import.meta.dirname, "../../../data/areas");
const router = express.Router();
router.use((req, res, next) => {
    const file = path.join(DIR, path.normalize(req.path));
    if (file.startsWith(DIR) && !file.endsWith(".gz") && req.acceptsEncodings("gzip") && existsSync(`${file}.gz`)) {
        res.type(path.extname(file) || "bin").set({ "Content-Encoding": "gzip", Vary: "Accept-Encoding" });
        req.url = `${req.path}.gz`;
    }
    next();
});
router.use(express.static(DIR, { index: false, redirect: false, maxAge: "1d" }));
router.use((req, res) => res.status(404).json({ message: "Không có tệp này" }));

export default router;
