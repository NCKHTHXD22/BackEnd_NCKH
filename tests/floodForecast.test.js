// Kiểm thử dự báo ngập 12 giờ: bấm mới tính, mỗi giờ tính một lần rồi lưu. MongoDB trong bộ nhớ. Chạy: npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { start } from './support/api.js';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dubao-'));
process.env.FLOOD_FORECAST_DIR = path.join(dir, 'tam');
process.env.AREA_DATA_DIR = path.join(dir, 'khu');
let api, svc, db;

// Lệnh giả thay cho Docker: đếm số lần chạy, ghi tệp như 26_forecast_package.py
const count = path.join(dir, 'dem.txt');
const runs = () => (fs.existsSync(count) ? fs.readFileSync(count, 'utf8').length : 0);
const script = (name, body) => { const f = path.join(dir, name); fs.writeFileSync(f, body); return `"${process.execPath}" "${f}"`; };
const OK = script('ok.cjs', `const fs=require('fs'),o=process.env.DT_FORECAST_OUT;fs.appendFileSync(${JSON.stringify(count)},'x');
fs.mkdirSync(o+'/sim/forecast_p50',{recursive:true});fs.writeFileSync(o+'/sim/forecast_p50/sim.json','{"a":1}');fs.writeFileSync(o+'/sim/forecast_p50/max.png','anh');
setTimeout(()=>fs.writeFileSync(o+'/summary.json','{"issue_time":"2026-12-30T15:00:00"}'),300)`);
const BAD = script('bad.cjs', "console.error('chi tiết\\nmất mạng');process.exit(3)");
const settled = async id => { for (;;) { const s = await svc.forecastState(id); if (s.status !== 'running') return s; await new Promise(r => setTimeout(r, 50)); } };

before(async () => {
    svc = await import('../src/services/floodForecast.service.js');
    db = await import('../src/core/entities/FloodForecast.js');
    fs.mkdirSync(path.join(dir, 'khu/x'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'khu/x/a.glb'), 'goc');
    fs.writeFileSync(path.join(dir, 'khu/x/a.glb.gz'), (await import('node:zlib')).gzipSync('goc'));
    fs.writeFileSync(path.join(dir, 'ngoai.txt'), 'bi mat');
    api = await start(async app => {
        app.use('/f', (await import('../src/api/routes/floodForecast.routes.js')).default);
        app.use('/k', (await import('../src/api/routes/areaData.routes.js')).default);
    });
});
after(async () => { await api.stop(); fs.rmSync(dir, { recursive: true, force: true }); });

test('mã bản theo giờ Việt Nam', () => {
    assert.equal(svc.hourId(Date.parse('2026-12-30T09:59:59Z')), '20261230T16');
    assert.equal(svc.hourId(Date.parse('2026-12-30T17:00:00Z')), '20261231T00');
});

test('lỗi thì báo lý do; bấm dồn ngay sau đó không chạy lại', async () => {
    const { id } = await svc.requestForecast(BAD);
    assert.deepEqual(await settled(id), { status: 'error', id, message: 'mất mạng' });
    assert.equal((await svc.requestForecast(OK)).status, 'error');
    assert.equal(runs(), 0);
});

test('nhiều người bấm trong một giờ chỉ tính một lần, giờ sau thì tính lại', async t => {
    t.mock.method(Date, 'now', ((real, skip) => () => real() + skip)(Date.now, 3600e3));       // sang giờ kế tiếp, hết thời gian chờ sau lỗi
    assert.equal((await svc.forecastState()).status, 'none');
    const many = await Promise.all([1, 2, 3].map(() => svc.requestForecast(OK)));
    assert.deepEqual(new Set(many.map(m => m.status)), new Set(['running']));
    const { id } = many[0];
    assert.equal((await settled(id)).issue_time, '2026-12-30T15:00:00');
    assert.equal((await svc.requestForecast(OK)).status, 'ready');
    assert.equal(runs(), 1);

    const res = await fetch(`${api.base}/f/${id}/sim/forecast_p50/sim.json`);
    assert.deepEqual(await res.json(), { a: 1 });
    assert.match(res.headers.get('cache-control'), /immutable/);
    const png = await fetch(`${api.base}/f/${id}/sim/forecast_p50/max.png`);
    assert.equal(png.headers.get('content-type'), 'image/png');
    assert.equal(await png.text(), 'anh');
    assert.equal((await fetch(`${api.base}/f/${id}/khong/co.png`)).status, 404);
    assert.deepEqual(fs.readdirSync(process.env.FLOOD_FORECAST_DIR), []);

    const later = Date.now();
    t.mock.method(Date, 'now', () => later + 3600e3);
    const next = await svc.requestForecast(OK);
    assert.notEqual(next.id, id);
    await settled(next.id);
    assert.equal(runs(), 2);
});

test('chỉ giữ 6 bản gần nhất, tệp của bản cũ cũng xóa', async t => {
    const old = `${api.base}/f/20200101T17/a.png`;
    for (let h = 10; h < 18; h++) {
        await db.FloodForecastRun.create({ _id: `20200101T${h}`, issue_time: 'x' });
        await db.FloodForecastFile.create({ _id: `20200101T${h}/a.png`, data: Buffer.from('a') });
    }
    assert.equal(await (await fetch(old)).text(), 'a');          // không có trong bộ nhớ thì đọc từ cơ sở dữ liệu
    const real = Date.now();
    t.mock.method(Date, 'now', () => real + 5 * 3600e3);
    await settled((await svc.requestForecast(OK)).id);
    assert.equal(await db.FloodForecastRun.countDocuments(), 6);
    assert.equal(await db.FloodForecastFile.countDocuments({ _id: /^2020/ }), 3);
});

test('dữ liệu khu vực: gửi bản nén, không ra ngoài thư mục', async () => {
    const res = await fetch(`${api.base}/k/x/a.glb`);
    assert.equal(res.headers.get('content-encoding'), 'gzip');
    assert.equal(await res.text(), 'goc');
    assert.equal((await fetch(`${api.base}/k/x/khong.glb`)).status, 404);
    assert.notEqual((await fetch(`${api.base}/k/%2e%2e%2fngoai.txt`)).status, 200);
});
