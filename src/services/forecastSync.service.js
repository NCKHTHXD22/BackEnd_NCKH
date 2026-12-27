// Gọi dịch vụ Python dự báo Q đến cho 16 hồ rồi ghi CSDL. Ba mô hình khác nhau ở địa chỉ và bảng lưu, còn quy trình là một.
import axios from "axios";
import InflowLakeHistoryRepo from "../infrastructure/repositories/inflowLakeHistory.repo.js";
import ForecastLSTM from "../core/entities/ForecastLSTM.js";
import ForecastXGB from "../../XGBoots/ForecastXGB.js";
import ForecastRF from "../../ForecastRF/ForecastRF.js";
import { RESERVOIRS } from "../api/config/reservoirs.js";

const RES_IDS = Object.keys(RESERVOIRS).map(Number);

// LSTM, XGBoost, RF chạy ba dịch vụ riêng ở cổng 8000, 8001, 8002
const MODELS = {
    lstm: { label: "LSTM", Model: ForecastLSTM, timeout: 180000, url: process.env.PYTHON_API_URL || "http://103.107.182.191:8000/predict" },
    xgb: { label: "XGB", Model: ForecastXGB, timeout: 120000, url: process.env.XGB_API_URL || "http://103.107.182.191:8001/predict-xgb" },
    // Dịch vụ RF chưa triển khai (26/10/2026: thiếu 24 file mô hình .joblib huấn luyện trên Kaggle) → kiểm tra /health
    // một lần rồi báo lỗi, thay vì gọi lỗi cho cả 16 hồ mỗi giờ
    rf: { label: "RF", Model: ForecastRF, timeout: 120000, url: process.env.RF_API_URL || "http://103.107.182.191:8002/predict-rf", health: url => url.replace(/\/predict-rf$/, "/health") },
};

const reason = (error, timeout) => {
    if (error.code === "ECONNREFUSED") return "dịch vụ dự báo không chạy";
    if (error.code === "ETIMEDOUT" || error.message.includes("timeout")) return `quá ${timeout / 60000} phút không trả lời`;
    return error.message;
};

export async function updateForecast(key) {
    const { label, Model, timeout, url, health } = MODELS[key];
    const startTime = Date.now();
    console.log(`🕒 [${label}] Bắt đầu cập nhật dự báo`);

    if (health) {
        try {
            await axios.get(health(url), { timeout: 5000 });
        } catch (error) {
            throw new Error(`Dịch vụ ${label} chưa sẵn sàng (${error.code ?? error.message})`);
        }
    }

    let successCount = 0, rows = 0;
    const failures = [];
    for (const rid of RES_IDS) {
        try {
            // Giờ gốc của dự báo là bản ghi thực đo mới nhất trong CSDL
            const [latest] = await InflowLakeHistoryRepo.findLatest(rid, 1);
            const response = await axios.post(url, { rid, reference_time: latest ? latest.timestamp.toISOString() : null },
                { timeout, headers: { "Content-Type": "application/json" } });
            const { predictions, modelUsed } = response.data;
            if (!predictions?.length) throw new Error("không trả về dự báo nào");

            const result = await Model.bulkWrite(predictions.map(p => ({
                updateOne: {
                    filter: { Id_Lake: rid, forecastTime: new Date(p.targetTime) },
                    update: { $set: { qvao_forecast: p.p50, p10: p.p10, p90: p.p90, generatedAt: new Date() } },
                    upsert: true
                }
            })), { ordered: false });
            console.log(`   ✅ [${label}] Hồ ${rid}: ${result.upsertedCount} mới, ${result.modifiedCount} cập nhật | model=${modelUsed}`);
            rows += predictions.length;
            successCount++;
        } catch (error) {
            const why = reason(error, timeout);
            failures.push(why);
            console.error(`❌ [${label}] Hồ ${rid}: ${why}`);
        }
    }

    console.log(`📊 [${label}] Xong ${successCount}/${RES_IDS.length} hồ (${((Date.now() - startTime) / 1000).toFixed(1)}s)`);
    if (!successCount) throw new Error(`Cả ${RES_IDS.length} hồ đều không có dự báo: ${failures[0]}`);
    return { rows, message: failures.length ? `${successCount}/${RES_IDS.length} hồ có dự báo; lỗi đầu tiên: ${failures[0]}` : undefined };
}
