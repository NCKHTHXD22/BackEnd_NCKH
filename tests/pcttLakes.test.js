// Kiểm thử cập nhật số liệu hiện tại của hồ từ PCTT. Chạy: npm test
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { rowsToLakes } from '../src/services/pcttScraper.service.js';
import inflowLakeRepo from '../src/infrastructure/repositories/inflowLake.repo.js';
import InflowLake from '../src/core/entities/InflowLake.js';
import inflowLakeService from '../src/services/inflowLake.service.js';

const at = gio => `2026-12-29T${gio}:00:00`;
// Hai lượt gọi: lượt đầu chỉ có cột của hồ 4, lượt sau chỉ có cột của hồ 7
const ROWS = [
    { thoigianxa: at('21'), htl4: 174.81, qvao4: 34.12, luuluongnhamay4: 85, qxaquacua4: 5.78 },
    { thoigianxa: at('20'), htl4: null, qvao4: null, luuluongnhamay4: null, qxaquacua4: null },
    { thoigianxa: at('07'), htl7: 95.4, qvao7: 4.1, luuluongnhamay7: 4.1, qxaquacua7: null },
    { thoigianxa: at('19'), htl7: 95.82, qvao7: 46, luuluongnhamay7: 50, qxaquacua7: 0 },
    { thoigianxa: at('20'), htl7: 95.9, qvao7: null, luuluongnhamay7: 50, qxaquacua7: 0 },
];

test('PCTT: dòng của lượt gọi khác không thành số liệu của hồ', () => {
    const lakes = rowsToLakes(ROWS);
    assert.deepEqual([...lakes.keys()], [4, 7]);
    assert.equal(lakes.get(4).length, 1);
    for (const r of [...lakes.values()].flat())
        for (const k of ['htl', 'qvao', 'q_turbine', 'q_spillway', 'luuluongxa']) assert.ok(Number.isFinite(r[k]), k);
});

test('PCTT: lấy bản ghi mới nhất, bỏ dòng thiếu số, đúng giờ Việt Nam', () => {
    const [r] = rowsToLakes(ROWS).get(7);
    assert.deepEqual([r.htl, r.qvao, r.luuluongxa], [95.82, 46, 50]);
    assert.equal(r.timestamp.toISOString(), '2026-12-29T12:00:00.000Z');
    assert.equal(rowsToLakes(ROWS).get(4)[0].luuluongxa, 90.78);
});

test('một hồ ghi lỗi không chặn các hồ còn lại', async () => {
    const saved = [];
    const m = mock.method(inflowLakeRepo, 'updateHydroData', async id => { if (id === 4) throw new Error('hỏng'); saved.push(id); });
    const n = await inflowLakeService._syncFromScraper([{ Id_Lake: 4 }, { Id_Lake: 7 }, { Id_Lake: 8 }], rowsToLakes(ROWS));
    m.mock.restore();
    assert.deepEqual([saved, n], [[7], 1]);
});

test('cập nhật mưa không đổi giờ đo của hồ', () => {
    const m = mock.method(InflowLake, 'findOneAndUpdate', (_, set) => set);
    const set = inflowLakeRepo.updateFromHistory(7, 12, 'Mưa vừa');
    m.mock.restore();
    assert.deepEqual(set, { sumDepth: 12, level: 'Mưa vừa' });
});
