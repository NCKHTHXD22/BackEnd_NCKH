import cron from 'node-cron';
import { JOBS, runJob } from '../services/jobs.service.js';

/**
 * Flood Alert Job — chạy mỗi 15 phút
 * 1. Lấy dữ liệu thực đo mới nhất + LSTM forecast
 * 2. Chạy water-balance → dự báo mực nước 24h
 * 3. Tạo/cập nhật ReservoirAlert nếu Z_forecast >= ngưỡng
 * 4. Ghi OperationLog
 */
cron.schedule(JOBS.floodAlert.schedule, () => runJob('floodAlert'));

// Chạy ngay lần đầu khi server khởi động (delay 10s để DB connect xong)
setTimeout(() => runJob('floodAlert'), 10_000);
