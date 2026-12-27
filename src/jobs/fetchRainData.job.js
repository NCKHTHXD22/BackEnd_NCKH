import cron from 'node-cron';
import { JOBS, runJob } from '../services/jobs.service.js';

// Mưa VRain: hiện tại (phút 00) và lịch sử theo giờ (phút 05), chạy thêm một lượt khi khởi động.
cron.schedule(JOBS.rainRealtime.schedule, () => runJob('rainRealtime'));
cron.schedule(JOBS.rainHistory.schedule, () => runJob('rainHistory'));

runJob('rainRealtime');
runJob('rainHistory');
