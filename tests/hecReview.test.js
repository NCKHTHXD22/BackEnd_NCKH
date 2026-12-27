// Vòng đời một bộ số liệu HEC-HMS: máy đăng ký → gửi → chờ duyệt → duyệt → công khai → thu hồi. Chạy trên MongoDB trong bộ nhớ.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import express from 'express';
import { start, pushRun } from './support/api.js';

let api, call;
before(async () => {
    api = await start(async app => {
        // Đúng thứ tự như server.js
        app.use('/api/v1/runs', (await import('../src/api/routes/hecIngest.routes.js')).default);
        app.use('/api/v1/devices', (await import('../src/api/routes/hecDevice.routes.js')).default);
        app.use(express.json());
        app.use('/api/admin', (await import('../src/api/routes/hecAdmin.routes.js')).default);
        app.use('/api/admin/audit', (await import('../src/api/routes/adminAudit.routes.js')).default);
        app.use('/api/hec', (await import('../src/api/routes/hecPublic.routes.js')).default);
    });
    call = api.call;
});
after(() => api.stop());

const HOURS = 200;
const flood = (scale = 1, late = 0) => Array.from({ length: HOURS }, (_, i) => Math.round((50 + 2000 * Math.exp(-(((i - 100 - late) / 12) ** 2))) * scale * 10) / 10);
const sets = (loc, model, observed) => [{ location: loc, parameter: 'FLOW', values: model }, ...(observed ? [{ location: loc, parameter: 'FLOW-OBSERVED', values: observed }] : [])];
const upload = async opts => { const r = await pushRun(call, 'ma-tay', opts); assert.equal((await r.done()).status, 200); return r.id; };
const get = async id => (await call('GET', `/api/admin/hec-runs/${id}`)).body;
const review = async (id, body) => call('PATCH', `/api/admin/hec-runs/${id}/review`, { body: { updatedAt: (await get(id)).updatedAt, ...body } });
const publicRun = async lake => (await call('GET', `/api/hec/active?lake_id=${lake}`, { token: null })).body;

const device = (over = {}) => ({ install_id: crypto.randomUUID(), token_sha256: crypto.createHash('sha256').update('ma-may').digest('hex'), machine_name: 'PC-THU', app_version: '1.1.1', os_version: 'Windows 10', ...over });

test('chưa đăng nhập thì không vào được API quản trị', async () => {
    for (const [m, p] of [['GET', '/hec-runs'], ['GET', '/hec-library'], ['GET', '/hec-devices'], ['GET', '/audit'], ['PATCH', '/hec-runs/x/review'], ['GET', '/hec-runs/x/export'], ['POST', '/hec-devices/x/revoke']]) {
        assert.equal((await call(m, `/api/admin${p}`, { token: null })).status, 401, `${m} ${p}`);
    }
});

test('bản đang gửi dở không hiện ở đâu', async () => {
    const r = await pushRun(call, 'ma-tay', { run_name: 'gửi dở', series: sets('Q_ve_ST2', flood()) });
    assert.equal(r.created.body.status, 'uploading');
    assert.equal((await call('GET', '/api/admin/hec-runs')).body.total, 0);
    assert.equal((await call('GET', `/api/admin/hec-runs/${r.id}`)).status, 404);
});

test('nhận xong thì chờ duyệt, tự nhận ra hồ, công khai chưa thấy', async () => {
    const id = await upload({ series: sets('Q_ve_ST2', flood(1.05, 2), flood()) });
    const run = await get(id);
    assert.equal(run.review_status, 'pending');
    assert.equal(run.lake_id, 4);
    assert.equal(run.checks.locations[0].verdict, 'ok');
    assert.equal(run.checks.locations[0].items.length, 6);
    assert.equal(run.series[0].values, undefined);
    assert.equal((await publicRun(4)).run, null);
    const list = (await call('GET', '/api/admin/hec-runs?review_status=pending')).body;
    assert.equal(list.counts.pending, 1);

    // Từ chối phải có lý do
    assert.equal((await review(id, { decision: 'reject' })).status, 400);
    assert.equal((await review(id, { decision: 'reject', note: '   ' })).status, 400);
    // Thiếu hoặc cũ updatedAt
    assert.equal((await review(id, { decision: 'approve', updatedAt: undefined })).status, 400);
    assert.equal((await review(id, { decision: 'approve', updatedAt: new Date(0).toISOString() })).status, 409);

    // Chỉ duyệt, chưa dùng: vẫn chưa công khai
    assert.equal((await review(id, { decision: 'approve', activate: false, note: 'ghi chú nội bộ' })).status, 200);
    assert.equal((await publicRun(4)).run, null);
    const { updatedAt } = await get(id);
    assert.equal((await call('PATCH', `/api/admin/hec-runs/${id}/activate`, { body: { updatedAt } })).status, 200);

    const pub = await publicRun(4);
    assert.equal(pub.run.run_name, 'Run ST2');
    assert.equal(pub.series[0].parameter, 'FLOW');
    const text = JSON.stringify(pub);
    for (const secret of ['ghi chú nội bộ', 'may-cu', 'Kiểm Thử', 'source', 'device', '"_id"', 'sha256', 'review_note']) assert.ok(!text.includes(secret), secret);

    // Thu hồi thì công khai hết thấy
    assert.equal((await review(id, { decision: 'reopen' })).status, 200);
    assert.equal((await publicRun(4)).run, null);
    const again = await get(id);
    assert.equal(again.review_status, 'pending');
    assert.equal(again.is_active, false);
    assert.equal((await call('PATCH', `/api/admin/hec-runs/${id}/activate`, { body: { updatedAt: again.updatedAt } })).status, 409);
});

test('hai phiên bản cùng hồ: chỉ một bản đang dùng, kể cả khi bật cùng lúc', async () => {
    const ids = [await upload({ series: sets('Q_Ve_AVuong', flood(1.01)), run_name: 'AVuong' }), await upload({ series: sets('Q_Ve_AVuong', flood(1.02)), run_name: 'AVuong' }), await upload({ series: sets('Q_Ve_AVuong', flood(1.03)), run_name: 'AVuong' })];
    assert.equal((await review(ids[0], { decision: 'approve', activate: true })).status, 200);
    const second = await review(ids[1], { decision: 'approve', activate: true });
    assert.equal(second.body.previous_active._id, ids[0]);
    const HecRun = (await import('../src/core/entities/HecRun.js')).default;
    const active = () => HecRun.find({ lake_id: 1, is_active: true }).lean();
    assert.deepEqual((await active()).map(r => String(r._id)), [ids[1]]);

    // Người duyệt đang xem bản cũ: từ chối mà bản đang dùng không bị tắt mất
    assert.equal((await review(ids[2], { decision: 'approve', activate: true, updatedAt: new Date(1).toISOString() })).status, 409);
    assert.deepEqual((await active()).map(r => String(r._id)), [ids[1]]);

    const results = await Promise.all([review(ids[0], { decision: 'approve', activate: true }), review(ids[2], { decision: 'approve', activate: true })]);
    assert.ok(results.some(r => r.status === 200) && results.every(r => [200, 409].includes(r.status)));
    assert.equal((await active()).length, 1);

    const lib = (await call('GET', '/api/admin/hec-library')).body;
    const lake = lib.lakes.find(l => l.lake_id === 1);
    assert.ok(lake.active && lake.versions.length >= 2);
    assert.ok(lib.missing.includes(14) && !lib.missing.includes(1));
});

test('không chọn hồ thì không duyệt được; chọn vị trí không có chuỗi cũng vậy', async () => {
    const id = await upload({ run_name: 'Thử nghiệm', series: sets('Nút lạ', flood()) });
    const run = await get(id);
    assert.equal(run.lake_id, undefined);
    assert.equal(run.checks.locations[0].verdict, 'none');
    assert.equal((await review(id, { decision: 'approve', activate: true })).status, 400);
    assert.equal((await review(id, { decision: 'approve', activate: true, lake_id: 999 })).status, 400);
    assert.equal((await review(id, { decision: 'approve', activate: true, lake_id: 14, lake_location: 'không có' })).status, 400);
    assert.equal((await review(id, { decision: 'approve', activate: true, lake_id: 14 })).status, 200);
    assert.equal((await publicRun(14)).run.lake_id, 14);
});

test('rút gọn chuỗi giữ đúng đỉnh và chỗ thiếu; xuất tệp đủ bước gốc', async () => {
    const values = Array.from({ length: 6000 }, (_, i) => (i === 4321 ? 9999.5 : i === 1234 ? 0.25 : 10 + (i % 7)));
    values[3000] = -901; values[3001] = null;
    const id = await upload({ run_name: 'dài', series: sets('Q_ve_SB4', values), interval: 300 });
    const { series: [s] } = (await call('GET', `/api/admin/hec-runs/${id}/series?parameter=FLOW&max_points=300`)).body;
    assert.ok(s.sampled && s.points.length <= 300);
    const t0 = Date.parse(s.start);
    assert.deepEqual(s.points.find(p => p[1] === 9999.5), [t0 + 4321 * 300e3, 9999.5]);
    assert.ok(s.points.some(p => p[1] === 0.25) && s.points.some(p => p[1] === null) && !s.points.some(p => p[1] === -901));
    assert.ok(s.points.every((p, i) => !i || p[0] > s.points[i - 1][0]));
    const cut = (await call('GET', `/api/admin/hec-runs/${id}/series?from=2025-10-20T00:00:00%2B07:00&to=2025-10-20T01:00:00%2B07:00`)).body.series[0];
    assert.equal(cut.points.length, 13);

    const csv = await call('GET', `/api/admin/hec-runs/${id}/export?format=csv`);
    const lines = csv.text.trim().split('\r\n');
    assert.equal(lines.length, 6001);
    assert.match(lines[1], /^2025-10-20 00:00:00,10$/);
    const file = await call('GET', `/api/admin/hec-runs/${id}/export?format=xlsx`, { raw: true });
    const { default: ExcelJS } = await import('exceljs');
    const book = new ExcelJS.Workbook();
    await book.xlsx.load(Buffer.from(await file.arrayBuffer()));
    const sheet = book.getWorksheet('Số liệu');
    assert.equal(sheet.rowCount, 6001);
    assert.equal(sheet.getCell('B4323').value, 9999.5);
    assert.equal((await call('GET', `/api/admin/hec-runs/${id}/export?format=pdf`)).status, 400);
});

test('plugin mới: tự đăng ký, chỉ thấy lần chạy của mình, bị khóa thì 403', async () => {
    const body = device();
    const post = b => call('POST', '/api/v1/devices/register', { token: null, body: b });
    const first = await post(body);
    assert.deepEqual([first.status, first.body.status, first.body.machine_name], [200, 'approved', 'PC-THU']);
    assert.equal((await post(body)).body.device_id, first.body.device_id);
    assert.equal((await post(device())).status, 409);                               // mã đã gắn với máy khác
    assert.equal((await post({ ...body, install_id: 'x' })).status, 422);
    assert.equal((await post('{hỏng')).status, 422);
    assert.equal((await post({ ...body, os_version: 'x'.repeat(6000) })).status, 413);
    assert.equal((await call('POST', '/api/v1/devices/register', { token: null, body: zlib.gzipSync(JSON.stringify(body)), headers: { 'Content-Type': 'application/json', 'Content-Encoding': 'gzip' } })).status, 413);

    assert.deepEqual((await call('GET', '/api/v1/devices/me', { token: 'ma-may' })).body, first.body);
    assert.deepEqual((await call('GET', '/api/v1/devices/me', { token: 'ma-tay' })).body, { device_id: null, machine_name: 'may-cu', status: 'approved' });
    assert.equal((await call('GET', '/api/v1/devices/me', { token: 'ma-la' })).status, 401);

    const r = await pushRun(call, 'ma-may', { run_name: 'Run DM', series: sets('Q ve DM', flood(1.2), flood()) });
    assert.equal((await r.done()).status, 200);
    const mine = (await call('GET', '/api/v1/runs', { token: 'ma-may' })).body.runs;
    assert.deepEqual(mine.map(x => [x.run_id, x.status]), [[r.id, 'complete']]);
    assert.ok(!('review_status' in mine[0]) && mine[0].payload_sha256);
    assert.ok((await call('GET', '/api/v1/runs', { token: 'ma-tay' })).body.runs.every(x => x.run_id !== r.id));
    assert.equal((await get(r.id)).lake_id, 2);

    const devices = (await call('GET', '/api/admin/hec-devices')).body;
    const shown = devices.items.find(d => d._id === first.body.device_id);
    assert.deepEqual([shown.used_runs, shown.used_values], [1, HOURS * 2]);
    assert.ok(!JSON.stringify(devices).match(/token_sha256|install_id/));

    assert.equal((await call('POST', `/api/admin/hec-devices/${first.body.device_id}/revoke`)).status, 200);
    const denied = await call('GET', '/api/v1/runs', { token: 'ma-may' });
    assert.deepEqual([denied.status, denied.body.status], [403, 'revoked']);
    // Cài lại máy cùng tên sau khi bị khóa: phải chờ duyệt
    const again = await post(device({ token_sha256: 'a'.repeat(64) }));
    assert.equal(again.body.status, 'pending');
    await call('POST', `/api/admin/hec-devices/${first.body.device_id}/approve`);
    assert.equal((await call('GET', '/api/v1/runs', { token: 'ma-may' })).status, 200);
});

test('hết hạn mức 24 giờ trả 429 kèm Retry-After, gửi lại bản cũ thì không bị chặn', async () => {
    const HecRun = (await import('../src/core/entities/HecRun.js')).default;
    const mine = await HecRun.findOne({ run_name: 'Run DM' });
    await HecRun.collection.updateOne({ _id: mine._id }, { $set: { value_count: 9_999_999 } });
    const r = await pushRun(call, 'ma-may', { run_name: 'vượt hạn mức', series: sets('x', flood()) });
    assert.equal(r.status, 429);
    const wait = Number(r.headers.get('retry-after'));
    assert.ok(wait > 86000 && wait <= 86400, String(wait));
    const old = await pushRun(call, 'ma-may', { run_name: 'Run DM', series: sets('Q ve DM', flood(1.2), flood()) });
    assert.equal(old.created.body.status, 'complete');
});

test('mọi thao tác quản trị đều vào nhật ký, không lộ mã', async () => {
    const { items, total } = (await call('GET', '/api/admin/audit?limit=100')).body;
    const actions = new Set(items.map(i => i.action));
    for (const a of ['hec.approve', 'hec.activate', 'hec.reopen', 'device.revoke', 'device.approve']) assert.ok(actions.has(a), a);
    assert.equal(total, items.length);
    assert.ok(items.every(i => i.admin_name === 'Kiểm Thử' && i.at));
    assert.ok(!/token_sha256|install_id/.test(JSON.stringify(items)));
    assert.equal((await call('GET', '/api/admin/audit?target_type=hec_device')).body.items.every(i => i.target_type === 'hec_device'), true);
});
