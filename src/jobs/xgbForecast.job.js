import cron from 'node-cron';
import { JOBS, runJob } from '../services/jobs.service.js';

// Phút 09: lệch 3 phút so với LSTM để không cùng lúc dồn tải Python API.
cron.schedule(JOBS.xgbForecast.schedule, () => runJob('xgbForecast'));
