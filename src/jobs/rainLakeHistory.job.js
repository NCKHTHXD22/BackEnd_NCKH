import cron from 'node-cron';
import { JOBS, runJob } from '../services/jobs.service.js';

// Phút 02: chờ lấy mưa hiện tại (phút 00) xong rồi mới tính mưa bình quân lưu vực hồ.
cron.schedule(JOBS.rainLakeHistory.schedule, () => runJob('rainLakeHistory'));
