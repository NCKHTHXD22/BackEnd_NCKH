// Nguồn số liệu, thông số hồ, ngưỡng trạm, tổng quan và so sánh mô hình. Chạy trên MongoDB trong bộ nhớ, không gọi ra ngoài.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { start } from './support/api.js';

let api, call, jobs, specs, compare, LakeSpec, Station, JobState;
before(async () => {
    api = await start(async app => {
        app.use(express.json());
        app.use('/api/admin', (await import('../src/api/routes/adminSystem.routes.js')).default);
        app.use('/api/water-level', (await import('../src/api/routes/waterLevel.routes.js')).default);
    });
    call = api.call;
    jobs = await import('../src/services/jobs.service.js');
    specs = await import('../src/services/lakeSpecAdmin.service.js');
    compare = await import('../src/services/inflowCompare.service.js');
    LakeSpec = (await import('../src/core/entities/LakeSpec.js')).default;
    Station = (await import('../src/core/entities/WaterLevelStation.js')).default;
    JobState = (await import('../src/core/entities/JobState.js')).default;
});
after(() => api.stop());

const withRun = async (name, run, fn) => { const old = jobs.JOBS[name].run; jobs.JOBS[name].run = run; try { return await fn(); } finally { jobs.JOBS[name].run = old; } };

test('tác vụ: ghi đúng tình trạng tốt, rỗng, lỗi', async () => {
    const state = async () => (await JobState.findOne({ name: 'pcttHydro' }).lean());
    await withRun('pcttHydro', async () => ({ rows: 7 }), () => jobs.runJob('pcttHydro'));
    assert.deepEqual([(await state()).status, (await state()).rows], ['ok', 7]);
    await withRun('pcttHydro', async () => ({ rows: 0 }), () => jobs.runJob('pcttHydro'));
    assert.equal((await state()).status, 'empty');
    await withRun('pcttHydro', async () => { throw new Error('nguồn sập'); }, () => jobs.runJob('pcttHydro'));
    assert.deepEqual([(await state()).status, (await state()).message], ['error', 'nguồn sập']);
});

test('tác vụ: không chạy chồng; tên lạ trả 404', async () => {
    let done;
    await withRun('floodAlert', () => new Promise(r => { done = () => r({ rows: 1 }); }), async () => {
        const first = jobs.runJob('floodAlert', 'manual');
        while (!done) await new Promise(r => setTimeout(r, 5));
        assert.equal((await call('POST', '/api/admin/jobs/floodAlert/run')).status, 409);
        done();
        assert.equal(await first, true);
    });
    assert.equal((await call('POST', '/api/admin/jobs/khongco/run')).status, 404);
});

test('tác vụ: quá hai chu kỳ chưa chạy thì báo chậm, bị ngắt giữa chừng thì báo lỗi', () => {
    const now = Date.now(), ago = m => new Date(now - m * 60e3);
    assert.equal(jobs.describe('lstmForecast', { status: 'ok', finished_at: ago(60) }, now).status, 'ok');
    assert.equal(jobs.describe('lstmForecast', { status: 'ok', finished_at: ago(200) }, now).status, 'late');
    assert.equal(jobs.describe('lstmForecast', { status: 'running', started_at: ago(5) }, now).status, 'error');
    assert.equal(jobs.describe('lstmForecast', undefined, now).status, 'never');
});

test('thông số hồ: chặn sai thứ tự và sửa đè; nạp lại từ tệp gốc giữ phần đã sửa tay', async () => {
    const base = { lake_id: 1, name: 'A Vương', MNC: 340, MNDBT: 380, MNGC: 382.2, crest: 383.4, total_volume: 343.55 };
    await specs.seedLakeSpecs([base], []);
    const put = body => call('PUT', '/api/admin/lake-specs/1', { body });
    const old = (await call('GET', '/api/admin/lake-specs')).body.items[0];
    for (const bad of [{ MNDBT: 390 }, { MNGC: 384 }, { MNC: null }, { total_volume: -1 }, { MNC: 'abc' }]) assert.equal((await put(bad)).status, 400, JSON.stringify(bad));
    assert.equal((await put({ MNDBT: 379.5, updated_at: old.updated_at })).status, 200);
    assert.equal((await put({ MNDBT: 378, updated_at: old.updated_at })).status, 409);
    await specs.seedLakeSpecs([{ ...base, total_volume: 350 }], []);
    const now = await LakeSpec.findOne({ lake_id: 1 }).lean();
    assert.deepEqual([now.MNDBT, now.total_volume], [379.5, 350]);
    assert.equal((await call('PUT', '/api/admin/lake-specs/99', { body: { MNC: 1 } })).status, 404);
});

test('ngưỡng trạm: sửa được, sai thứ tự trả 400, trạm lạ trả 404', async () => {
    const s = await Station.create({ name: 'Ái Nghĩa', code: 'AINGHIA', thresholds: { level1: 6.5, level2: 8, level3: 9 } });
    const put = (id, thresholds, token) => call('PUT', `/api/water-level/${id}`, { body: { thresholds }, ...(token !== undefined && { token }) });
    assert.equal((await put(s._id, { level1: 1, level2: 2, level3: 3 }, null)).status, 401);
    assert.equal((await put(s._id, { level1: 9, level2: 8, level3: 7 })).status, 400);
    const r = await put(s._id, { level1: 6.6, level2: 8, level3: 9 });
    assert.deepEqual([r.status, r.body.thresholds.level1, r.body.thresholds_edited], [200, 6.6, true]);
    assert.equal((await put('000000000000000000000000', { level1: 1, level2: 2, level3: 3 })).status, 404);
});

test('tổng quan trả đủ phần, đầu tuần là thứ Hai theo giờ Việt Nam', async () => {
    const r = await call('GET', '/api/admin/overview');
    assert.equal(r.status, 200);
    assert.deepEqual(Object.keys(r.body).sort(), ['jobs', 'lakes', 'new_users', 'posts', 'waiting']);
    const { periodStarts } = await import('../src/services/adminOverview.service.js');
    // 27/12/2026 18:00 UTC đã là thứ Hai 28/12 ở Việt Nam
    const p = periodStarts(new Date('2026-12-27T18:00:00Z'));
    assert.equal(p.week.toISOString(), '2026-12-27T17:00:00.000Z');
    assert.equal(p.year.toISOString(), '2025-12-31T17:00:00.000Z');
});

test('dò lệch giờ giữa hai chuỗi số đo', () => {
    const flood = i => 50 + 2000 * Math.exp(-(((i - 100) / 12) ** 2)), ref = Array.from({ length: 200 }, (_, i) => flood(i));
    assert.equal(compare.clockOffset(ref, i => (i >= 0 && i < 200 ? flood(i) : null)), 0);
    assert.equal(compare.clockOffset(ref, i => flood(i + 5)), -5);
    assert.equal(compare.clockOffset(ref, () => null), 0);
    assert.equal(compare.clockOffset(ref, i => 3000 - flood(i)), 0, 'chuỗi không liên quan thì không dời');
});

test('so sánh mô hình: chỉ có học máy vẫn chạy; tham số sai trả 400', async () => {
    const r = await call('GET', '/api/admin/inflow-compare?lake_id=1&from=2025-10-20T00:00:00Z&to=2025-10-25T00:00:00Z&lead=12');
    assert.equal(r.status, 200, r.text);
    assert.equal(r.body.run, null);
    assert.ok(r.body.models.every(m => m.key !== 'hec' && m.origin === 'hindcast'));
    for (const p of r.body.points) if (p.mid != null) assert.ok(p.low <= p.mid && p.mid <= p.high);
    for (const q of ['lake_id=999', 'lake_id=1&lead=7', 'lake_id=1&from=2025-10-25&to=2025-10-20', 'lake_id=1&from=2020-01-01&to=2025-10-20']) assert.equal((await call('GET', `/api/admin/inflow-compare?${q}`)).status, 400, q);
});
