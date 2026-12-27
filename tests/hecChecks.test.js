// Sáu tiêu chí chấm tự động với chuỗi có đáp số biết trước. Không cần CSDL.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkSeries, checkRun } from '../src/services/hec/checks.js';
import { downsample, valueAt } from '../src/services/hec/series.js';
import { suggestLake } from '../src/services/hec/lakes.js';

const START = '2025-10-20T00:00:00+07:00';
const wave = (late = 0, scale = 1) => Array.from({ length: 240 }, (_, i) => (100 + 1000 * Math.exp(-(((i - 120 - late) / 10) ** 2))) * scale);
const of = (values, interval_seconds = 3600) => ({ start: START, interval_seconds, values });
const item = (r, key) => r.items.find(i => i.key === key);

test('khớp hoàn toàn thì cả sáu tiêu chí đạt', () => {
    const r = checkSeries(of(wave()), of(wave()));
    assert.equal(r.verdict, 'ok');
    assert.equal(item(r, 'nse').value, 1);
    assert.deepEqual(r.items.map(i => i.value).slice(1), [0, 0, 0, 0, 0]);
});

test('sai lệch tổng lượng và đỉnh xếp đúng mức', () => {
    for (const [scale, status] of [[1.1, 'ok'], [1.2, 'look'], [0.8, 'look'], [1.3, 'fail'], [0.7, 'fail']]) {
        const r = checkSeries(of(wave(0, scale)), of(wave()));
        assert.equal(item(r, 'volume_bias_pct').status, status, `tổng lượng ${scale}`);
        assert.equal(item(r, 'peak_bias_pct').status, status, `đỉnh ${scale}`);
        assert.equal(item(r, 'peak_bias_pct').value, Math.round((scale - 1) * 1000) / 10);
    }
});

test('nhầm UTC với giờ Việt Nam: báo lệch 7 giờ', () => {
    const late = checkSeries(of(wave(7)), of(wave()));
    assert.deepEqual([item(late, 'shift_hours').value, item(late, 'shift_hours').status], [7, 'look']);
    assert.deepEqual([item(late, 'peak_time_hours').value, item(late, 'peak_time_hours').status], [7, 'look']);
    assert.equal(item(checkSeries(of(wave(-7)), of(wave())), 'shift_hours').value, -7);
    assert.equal(item(checkSeries(of(wave(4)), of(wave())), 'shift_hours').status, 'ok');
});

test('bỏ −901 trước khi chấm và tính đúng phần trăm thiếu', () => {
    const observed = wave();
    for (let i = 0; i < 24; i++) observed[i] = i % 2 ? -901 : null;
    const r = checkSeries(of(wave()), of(observed));
    assert.equal(item(r, 'nse').value, 1);
    assert.deepEqual([item(r, 'missing_pct').value, item(r, 'missing_pct').status], [10, 'look']);
});

test('không có thực đo, hoặc thực đo toàn số thiếu, thì không chấm', () => {
    for (const o of [undefined, of(Array(240).fill(-901))]) assert.deepEqual(checkSeries(of(wave()), o), { has_observed: false, verdict: 'none', items: [] });
});

test('hai chuỗi khác bước thời gian vẫn so đúng thời điểm', () => {
    const fine = Array.from({ length: 239 * 12 + 1 }, (_, k) => valueAt(of(wave()), Date.parse(START) + k * 300e3));
    const r = checkSeries(of(fine, 300), of(wave()));
    assert.equal(item(r, 'nse').value, 1);
});

test('checkRun chấm từng vị trí riêng', () => {
    const s = (location, parameter, values) => ({ ...of(values), location, parameter });
    const r = checkRun([s('A', 'FLOW', wave()), s('A', 'FLOW-OBSERVED', wave()), s('B', 'FLOW', wave())]);
    assert.deepEqual(r.locations.map(l => [l.name, l.verdict]), [['A', 'ok'], ['B', 'none']]);
});

test('rút gọn không vượt số điểm và luôn giữ lớn nhất, nhỏ nhất', () => {
    const values = Array.from({ length: 50_000 }, (_, i) => Math.sin(i * i) * 100);
    for (const maxPoints of [10, 101, 1500]) {
        const { points } = downsample(of(values, 300), { maxPoints });
        assert.ok(points.length <= maxPoints);
        const ys = points.map(p => p[1]);
        assert.equal(Math.max(...ys), Math.max(...values));
        assert.equal(Math.min(...ys), Math.min(...values));
    }
});

test('nhận ra hồ dù tên viết khác kiểu', () => {
    const s = l => [{ location: l, parameter: 'FLOW' }];
    assert.equal(suggestLake('Run DM', s('Q_ve_DM')).lake_id, 2);
    assert.equal(suggestLake('Run DM3', s('Q vao')).lake_id, 14);
    assert.equal(suggestLake('chạy lại', s('q ve st2')).lake_id, 4);
    assert.equal(suggestLake('chạy lại', s('q vao')).lake_id, undefined);       // tên quá chung
});
