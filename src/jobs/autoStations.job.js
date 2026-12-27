import cron from 'node-cron';
import { JOBS, runJob } from '../services/jobs.service.js';

/**
 * ⏱️ Mỗi giờ phút 25: trạm mực nước tự động (muangap.danang.gov.vn – chỉ có giá trị hiện tại, lấy hàng giờ để
 * tích lũy chuỗi) và tháp báo ngập/lũ VRain (mucnuoc.vrain.vn – số liệu theo giờ 2 ngày gần nhất).
 */
cron.schedule(JOBS.autoStations.schedule, () => runJob('autoStations'));
