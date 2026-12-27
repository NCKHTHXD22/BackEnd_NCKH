// API nhận kết quả từ plugin hec_push: SHA-256 phải khớp với cách Python viết số, và mọi route phải có mã truy cập.
// Chạy: npm test (không cần CSDL)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { parseRaw, toPlain, canonical, validateHead, assemble, sha256 } from '../src/services/hecIngest.service.js';
import { parseHecTokens, hecTokenAuth } from '../src/api/middlewares/hecToken.middleware.js';
import router from '../src/api/routes/hecIngest.routes.js';

// payload_sha256 do hec_push/models.py tính
const HEAD = '{"schema_version": 1, "engine": "HEC-HMS", "engine_version": "4.13", "project": "VG-TB", "run_name": "Thử", "executed_at": "2026-07-16T08:46:14+00:00", "source_sha256": "0000000000000000000000000000000000000000000000000000000000000000", "period": {"start": "2025-10-20T00:00:00+07:00", "end": "2025-10-20T00:25:00+07:00"}, "summary": {"timezone_source": "C.control", "locations": {"Q.Về": {"peak_flow": 2379.9751, "volume": 737194651.0}}}, "series": [{"location": "Q.Về", "parameter": "FLOW", "unit": "M3/S", "data_type": "INST-VAL", "start": "2025-10-20T00:00:00+07:00", "interval_seconds": 300, "count": 6}], "payload_sha256": "ea74dac9e51b0ba542dc25b7b932f725f81cdbf647bcd9597317a62114675fc5", "chunk_count": 2, "values_per_chunk": 4}';
const CHUNKS = [
    '{"parts": [{"series_index": 0, "offset": 0, "values": [0.0, 12.0, 1e-05, null]}]}',
    '{"parts": [{"series_index": 0, "offset": 4, "values": [2379.9751, 1e+16]}]}',
];

const rejects = (fn, status) => assert.throws(fn, err => err.status === status);

test('ghép gói rồi băm ra đúng SHA-256 của plugin', () => {
    const raw = parseRaw(HEAD);
    const head = toPlain(raw);
    validateHead(head);
    const payload = assemble(raw, CHUNKS.map(parseRaw));
    assert.equal(sha256(payload), head.payload_sha256);
    assert.deepEqual(toPlain(payload.series[0].values), [0, 12, 0.00001, null, 2379.9751, 1e16]);
});

test('số liệu bị sửa, thiếu gói hoặc sai thứ tự đều bị phát hiện', () => {
    const raw = parseRaw(HEAD);
    const wrong = assemble(raw, CHUNKS.map(c => parseRaw(c.replace('12.0', '12.5'))));
    assert.notEqual(sha256(wrong), toPlain(raw).payload_sha256);
    rejects(() => assemble(raw, [parseRaw(CHUNKS[0])]), 422);
    rejects(() => assemble(raw, [...CHUNKS].reverse().map(parseRaw)), 422);
});

test('canonical giữ nguyên cách viết số của Python và xếp khóa', () => {
    assert.equal(canonical(parseRaw('{"b": [1e-05, 12.0, 1e+16, null], "a": "Đỉnh \\"5\\""}')), '{"a":"Đỉnh \\"5\\"","b":[1e-05,12.0,1e+16,null]}');
    rejects(() => parseRaw('{"a": NaN}'), 400);
    rejects(() => parseRaw(''), 400);
});

test('từ chối thời điểm thiếu múi giờ và khai sai số gói', () => {
    const head = toPlain(parseRaw(HEAD));
    rejects(() => validateHead({ ...head, executed_at: '2026-07-16T08:46:14' }), 422);
    rejects(() => validateHead({ ...head, chunk_count: 99 }), 422);
});

test('mọi route đều đi qua hecTokenAuth trước', () => {
    const guard = router.stack.findIndex(l => l.handle === hecTokenAuth);
    assert.ok(guard >= 0 && router.stack.every((l, i) => !l.route || i > guard));
});

test('mã truy cập: thiếu cấu hình 503, sai 401, đúng thì đi tiếp', () => {
    const call = authorization => {
        const out = {};
        const res = { status(c) { out.status = c; return this; }, json() { return this; } };
        const req = { headers: { authorization } };
        hecTokenAuth(req, res, () => { out.source = req.hecSource; });
        return out;
    };
    const before = process.env.HEC_PUSH_TOKENS;
    try {
        delete process.env.HEC_PUSH_TOKENS;
        assert.equal(call('Bearer x').status, 503);
        process.env.HEC_PUSH_TOKENS = `may-1:${crypto.createHash('sha256').update('dung').digest('hex')}`;
        assert.equal(call(undefined).status, 401);
        assert.equal(call('Bearer sai').status, 401);
        assert.deepEqual(call('Bearer dung'), { source: 'may-1' });
    } finally {
        if (before === undefined) delete process.env.HEC_PUSH_TOKENS; else process.env.HEC_PUSH_TOKENS = before;
    }
    assert.throws(() => parseHecTokens('may-1:ma-chua-bam'));
});
