import cron from 'node-cron';
import { JOBS, runJob } from '../services/jobs.service.js';

// Phút 12: lệch phút so với LSTM (06) và XGB (09) để không cùng lúc dồn tải.
cron.schedule(JOBS.rfForecast.schedule, () => runJob('rfForecast'));
