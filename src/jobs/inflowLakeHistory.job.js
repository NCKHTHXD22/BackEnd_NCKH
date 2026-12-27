import cron from 'node-cron';
import { JOBS, runJob } from '../services/jobs.service.js';

/**
 * ⏱️ Sync recent InflowLakeHistory data
 * Scheduled: Minutes 15 and 45 every hour
 * Delayed to wait for PCTT website updates (usually 15-30m late)
 */
cron.schedule(JOBS.inflowLakeHistory.schedule, () => runJob('inflowLakeHistory'));
