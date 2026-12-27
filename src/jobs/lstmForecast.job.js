import cron from 'node-cron';
import { JOBS, runJob } from '../services/jobs.service.js';

// Phút 06: đủ thời gian sau đầu giờ để số liệu vận hành của giờ đó đã được cập nhật.
cron.schedule(JOBS.lstmForecast.schedule, () => runJob('lstmForecast'));
