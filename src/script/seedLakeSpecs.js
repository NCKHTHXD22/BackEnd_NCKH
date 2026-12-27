/**
 * Script seed dữ liệu thông số kỹ thuật hồ chứa vào MongoDB
 * Chạy: node src/script/seedLakeSpecs.js
 *
 * Nguồn: QĐ 2138/QĐ-TTg ngày 06/11/2026 – Quy trình vận hành liên hồ chứa Vu Gia – Thu Bồn
 *  (thay thế QĐ 1865/QĐ-TTg ngày 23/12/2019) – xem src/api/config/qd2138.js, src/script/lakeSpecsData.js
 * CẢNH BÁO: ghi thẳng vào CSDL theo MONGODB_URI trong .env (production) – chỉ chạy khi đã thống nhất.
 */

import mongoose from 'mongoose';
import { ENV } from '../api/config/env.js';
import { seedLakeSpecs } from '../services/lakeSpecAdmin.service.js';

await mongoose.connect(ENV.MONGODB_URI);
console.log('✅ MongoDB connected');

// Thông số hồ + bảng Z-V-F: nguồn duy nhất ở lakeSpecsData.js (theo QĐ 2138/QĐ-TTg ngày 06/11/2026)
import { LAKE_SPECS, ZV_CURVES } from './lakeSpecsData.js';

// ─── SEED ─────────────────────────────────────────────────────────────────────
async function seed() {
    try {
        // Giữ nguyên các trường đã sửa trên trang quản trị
        for (const line of await seedLakeSpecs(LAKE_SPECS, ZV_CURVES)) console.log(line);

        console.log('\n🎉 Seed hoàn tất!');
    } catch (err) {
        console.error('❌ Seed lỗi:', err.message);
    } finally {
        await mongoose.disconnect();
    }
}

await seed();
