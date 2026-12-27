import cron from 'node-cron';
import { JOBS, runJob } from '../services/jobs.service.js';

/**
 * ⏱️ Mỗi giờ phút 20: lấy ngưỡng báo động + mực nước 2 ngày gần nhất các trạm thủy văn từ pctt.danang.gov.vn
 * (Hội Khách, Ái Nghĩa, Nông Sơn, Câu Lâu… – trạm quyết định vận hành liên hồ theo QĐ 2138, Bảng 3)
 */
cron.schedule(JOBS.pcttHydro.schedule, () => runJob('pcttHydro'));
