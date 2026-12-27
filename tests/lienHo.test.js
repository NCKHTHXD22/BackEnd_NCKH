// Kiểm thử quy tắc vận hành theo QĐ 2138/QĐ-TTg ngày 06/11/2026 (sổ tay Documents/VAN HANH lien-ho-Vu-Gia-Thu-Bon.html).
// Chạy: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluateRegulation, evaluateAt, isFloodSeason, floodWindow, dryPeriod, dryLevelRange } from '../src/services/lienHo.js';
import { LAKES, TABLE1, TABLE2, DRY_LEVEL_RANGES } from '../src/api/config/qd2138.js';
import { LAKE_SPECS, ZV_CURVES } from '../src/script/lakeSpecsData.js';

const vn = s => new Date(`${s}T12:00:00+07:00`);

test('mùa lũ 01/9–20/12, mùa cạn 21/12–31/8', () => {
    assert.equal(isFloodSeason(vn('2026-09-01')), true);
    assert.equal(isFloodSeason(vn('2026-12-20')), true);
    assert.equal(isFloodSeason(vn('2026-12-21')), false);
    assert.equal(isFloodSeason(vn('2027-08-31')), false);
});

test('4 kỳ của Bảng 1, 2', () => {
    assert.equal(floodWindow(vn('2026-09-30')).id, 1);
    assert.equal(floodWindow(vn('2026-10-01')).id, 2);
    assert.equal(floodWindow(vn('2026-11-21')).id, 3);
    assert.equal(floodWindow(vn('2026-11-22')).id, 4);
    assert.equal(floodWindow(vn('2026-12-20')).id, 4);
});

test('thời kỳ mùa cạn (Đ18)', () => {
    assert.equal(dryPeriod(vn('2026-12-21')), 'I');
    assert.equal(dryPeriod(vn('2027-01-31')), 'I');
    assert.equal(dryPeriod(vn('2027-03-01')), 'II');
    assert.equal(dryPeriod(vn('2027-04-20')), 'I');
    assert.equal(dryPeriod(vn('2027-05-20')), 'III');
    assert.equal(dryPeriod(vn('2027-07-15')), 'IV');
});

test('Phụ lục III: 25 kỳ từ 21/12, đúng 6 hồ; ngày 29/02 dùng kỳ 21/02–28/02', () => {
    assert.deepEqual(Object.keys(DRY_LEVEL_RANGES).sort(), ['1', '15', '2', '3', '4', 'SC2B1'].sort());
    for (const rows of Object.values(DRY_LEVEL_RANGES)) assert.equal(rows.length, 25);
    assert.deepEqual(dryLevelRange('1', vn('2026-12-25')), [375.5, 378.3]);
    assert.deepEqual(dryLevelRange('4', vn('2027-08-25')), [142.2, 145.1]);
    assert.deepEqual(dryLevelRange('15', vn('2028-02-29')), [203.6, 205.2]);
    assert.equal(dryLevelRange('9', vn('2027-01-15')), null);          // Sông Bung 2 không còn trong Phụ lục III
});

test('Bảng 1, 2 theo kỳ; Bảng 1 kỳ 1 của A Vương là 374 m', () => {
    const a = evaluateRegulation({ lakeId: 1, date: vn('2026-09-15'), htl: 375, qIn: 100 });
    assert.equal(a.pre_flood_max, 374);
    assert.equal(a.min_flood_level, 367);
    assert.equal(a.mode, 'lower_to_pre_flood');
    const b = evaluateRegulation({ lakeId: 1, date: vn('2026-11-10'), htl: 375, qIn: 100 });
    assert.deepEqual(b.pre_flood_max, [374, 376]);
    assert.equal(b.mode, 'normal');
    for (const k of Object.keys(TABLE1)) for (let i = 0; i < 4; i++) {
        assert.ok(TABLE2[k][i][0] <= TABLE1[k][i][1], `hồ ${k} kỳ ${i + 1}: Bảng 2 ≤ Bảng 1`);
        assert.ok(TABLE1[k][i][1] <= LAKES[k].MNDBT, `hồ ${k} kỳ ${i + 1}: Bảng 1 ≤ MNDBT`);
    }
});

test('Sông Tranh 2: ngưỡng 900 / 1.500 m³/s (Đ11)', () => {
    const d = vn('2026-10-20');
    assert.equal(evaluateRegulation({ lakeId: 4, date: d, htl: 165, qIn: 1800 }).mode, 'cut');
    const m = evaluateRegulation({ lakeId: 4, date: d, htl: 165, qIn: 1200 });
    assert.equal(m.mode, 'maintain');
    assert.deepEqual(m.q_out_range, [1080, 1320]);
    const low = evaluateRegulation({ lakeId: 4, date: d, htl: 165, qIn: 500, floodForecast: true });
    assert.equal(low.mode, 'lower');
    assert.equal(low.min_flood_level, 162);
    assert.equal(evaluateRegulation({ lakeId: 4, date: d, htl: 175, qIn: 2000 }).mode, 'safety');
});

test('trạm hạ du: đạt Bảng 3 → cắt lũ; đạt BĐ II → duy trì (điều kiện nào đến trước thì áp dụng)', () => {
    const d = vn('2026-10-20');
    const cut = evaluateRegulation({ lakeId: 2, date: d, htl: 252, qIn: 300, stations: { aboveAlarm2: true, aboveDecision: true, belowAlarm1: false } });
    assert.equal(cut.mode, 'cut');
    assert.match(cut.reason, /Bảng 3/);
    assert.deepEqual(cut.control_stations, ['Thành Mỹ', 'Ái Nghĩa']);
    const keep = evaluateRegulation({ lakeId: 2, date: d, htl: 252, qIn: 300, stations: { aboveAlarm2: true, aboveDecision: false, belowAlarm1: false } });
    assert.equal(keep.mode, 'maintain');
});

test('tích nước cuối mùa từ 22/11; từ 15/11 chỉ khi có nguy cơ hạn (Đ14)', () => {
    assert.equal(evaluateRegulation({ lakeId: 1, date: vn('2026-11-25'), htl: 378, qIn: 80, floodForecast: false }).mode, 'store');
    assert.equal(evaluateRegulation({ lakeId: 1, date: vn('2026-11-18'), htl: 375, qIn: 80, floodForecast: false }).mode, 'normal');
    assert.equal(evaluateRegulation({ lakeId: 1, date: vn('2026-11-18'), htl: 375, qIn: 80, floodForecast: false, droughtRisk: true }).mode, 'store');
});

test('Sông Bung 2: ngưỡng 150 / 200, về Bảng 1 khi Q về < 100 (Đ10)', () => {
    const r = evaluateRegulation({ lakeId: 9, date: vn('2026-10-10'), htl: 602, qIn: 80 });
    assert.equal(r.mode, 'lower_to_pre_flood');
    assert.ok(r.notes.some(n => /< 100/.test(n)));
    assert.equal(evaluateRegulation({ lakeId: 9, date: vn('2026-10-10'), htl: 598, qIn: 250 }).mode, 'cut');
});

test('hồ phối hợp theo 3 nhóm (Đ12)', () => {
    const d = vn('2026-10-29');
    assert.equal(evaluateRegulation({ lakeId: 12, date: d, htl: 71, qIn: 5000 }).mode, 'follow_inflow');   // Sông Tranh 3
    assert.equal(evaluateRegulation({ lakeId: 13, date: d, htl: 448, qIn: 900 }).mode, 'cooperate');       // Za Hung
    assert.equal(evaluateRegulation({ lakeId: 15, date: d, htl: 200, qIn: 50 }).mode, 'safety_only');      // Khe Diên
    assert.equal(evaluateRegulation({ lakeId: 11, date: d, htl: 31.8, qIn: 3000 }).mode, 'safety_only');   // Sông Bung 6
});

test('mùa cạn: Sông Tranh 2 thấp hơn PL III thời kỳ I xả 27–37 m³/s (Đ22)', () => {
    const r = evaluateRegulation({ lakeId: 4, date: vn('2027-01-15'), htl: 160, qIn: 30 });
    assert.equal(r.dry_period, 'I');
    assert.equal(r.level_position, 'below');
    assert.deepEqual(r.q_out_required, { from: 27, to: 37 });
    assert.deepEqual(evaluateRegulation({ lakeId: 1, date: vn('2027-01-15'), htl: 379, qIn: 20 }).q_out_required, { min: 22 });
});

test('Đak Mi 4A mùa cạn theo Ái Nghĩa (Đ23)', () => {
    const lo = evaluateRegulation({ lakeId: 2, date: vn('2027-05-20'), htl: 252, qIn: 20, aiNghia: 2.5 });
    assert.deepEqual(lo.q_out_required, { from: 25, to: 25, to_vugia: true });
    assert.match(lo.reason, /24\/24/);
    const mid = evaluateRegulation({ lakeId: 2, date: vn('2027-01-15'), htl: 255, qIn: 20, aiNghia: 2.7 });
    assert.deepEqual(mid.q_out_required, { min: 16, to_vugia: true });
    assert.match(mid.reason, /23h–11h/);
});

test('Sông Bung 2 và Sông Bung 5 mùa cạn (Đ24.1, Đ25)', () => {
    assert.deepEqual(evaluateRegulation({ lakeId: 9, date: vn('2027-05-20'), htl: 600, qIn: 10 }).q_out_required, { min: 10 });
    assert.deepEqual(evaluateRegulation({ lakeId: 9, date: vn('2027-02-20'), htl: 600, qIn: 10 }).q_out_required, { min: 6 });
    assert.deepEqual(evaluateRegulation({ lakeId: 8, date: vn('2027-05-20'), htl: 59, qIn: 100 }).q_out_required, { from: 120, to: 180 });
});

test('chọn quy trình theo ngày: trước 06/11/2026 dùng QĐ 1865', () => {
    assert.match(evaluateAt({ lakeId: 4, date: vn('2025-10-29'), htl: 170, qIn: 1200 }).decision, /1865/);
    assert.match(evaluateAt({ lakeId: 4, date: vn('2026-11-10'), htl: 170, qIn: 1200 }).decision, /2138/);
});

test('hồ ngoài Quy trình trả về không áp dụng', () => {
    assert.equal(evaluateRegulation({ lakeId: 999, htl: 1, qIn: 1 }).applicable, false);
});

test('lakeSpecsData theo QĐ 2138: khớp Phụ lục I, MNC < MNDBT ≤ MN lũ thiết kế ≤ MNGC ≤ đỉnh đập', () => {
    for (const s of LAKE_SPECS) {
        const L = LAKES[s.lake_id];
        assert.equal(s.MNDBT, L.MNDBT, s.name);
        assert.equal(s.MNGC, L.check_flood_level, s.name);
        assert.equal(s.q_mean, L.q0, s.name);
        assert.ok(s.MNC <= s.MNDBT && s.MNDBT <= s.design_flood_level && s.design_flood_level <= s.MNGC && s.MNGC <= s.crest + 0.01, s.name);
        assert.ok(s.tailwater_elev < s.MNC + 0.01, `${s.name} hạ lưu < MNC`);
        assert.match(s.regulation_doc, /2138\/QĐ-TTg ngày 06\/11\/2026/);
    }
    assert.equal(ZV_CURVES.length, 5);
});
