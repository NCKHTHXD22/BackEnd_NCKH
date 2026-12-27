import cron from 'node-cron';
import { JOBS, runJob } from '../services/jobs.service.js';

// Phút 10 và 40: đồng bộ InflowLake (mưa từ lịch sử, số liệu vận hành từ PCTT).
cron.schedule(JOBS.inflowLake.schedule, () => runJob('inflowLake'));
