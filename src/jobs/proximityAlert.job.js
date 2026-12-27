import cron from 'node-cron';
import { JOBS, runJob } from '../services/jobs.service.js';

/**
 * Proximity Alert Job — chạy mỗi 5 phút
 * Kiểm tra vị trí gần nhất (lastLocation) của từng user so với điểm ngập/
 * trạm mưa cực lớn, gửi push nếu trong bán kính cảnh báo cá nhân.
 * Khớp chu kỳ debounce 5 phút của bản client trong index.jsx.
 */
cron.schedule(JOBS.proximityAlert.schedule, () => runJob('proximityAlert'));

// Chạy ngay lần đầu khi server khởi động (delay 15s để DB connect xong)
setTimeout(() => runJob('proximityAlert'), 15_000);
