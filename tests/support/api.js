// Dựng API thật trên MongoDB trong bộ nhớ. Không đụng CSDL thật: chuỗi kết nối lấy từ máy chủ tạm.
import http from 'node:http';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import express from 'express';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

process.env.HEC_PUSH_TOKENS = `may-cu:${crypto.createHash('sha256').update('ma-tay').digest('hex')}`;
process.env.JWT_SECRET ||= 'chi-dung-khi-thu';

export const start = async mount => {
    const mongo = await MongoMemoryServer.create();
    await mongoose.connect(mongo.getUri('thu'));
    const app = express();
    await mount(app);
    app.use((err, req, res, next) => res.status(err.status || 500).json({ error: err.message }));
    const server = http.createServer(app).listen(0, '127.0.0.1');
    await new Promise(r => server.once('listening', r));
    await Promise.all(mongoose.modelNames().map(n => mongoose.model(n).init()));
    const base = `http://127.0.0.1:${server.address().port}`;

    const { ENV } = await import('../../src/api/config/env.js');
    const { default: Admin } = await import('../../src/core/entities/Admin.js');
    const admin = await Admin.create({ username: 'kiemthu', name: 'Kiểm Thử', passwordHash: 'khong-dung' });
    const adminToken = jwt.sign({ adminId: admin._id }, ENV.JWT_SECRET);

    const call = async (method, path, { body, token = adminToken, headers = {}, raw } = {}) => {
        const res = await fetch(base + path, {
            method,
            headers: { ...(body !== undefined && { 'Content-Type': 'application/json' }), ...(token && { Authorization: `Bearer ${token}` }), ...headers },
            body: body === undefined ? undefined : typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body),
        });
        if (raw) return res;
        const text = await res.text();
        let json = null;
        try { json = JSON.parse(text); } catch { /* không phải JSON */ }
        return { status: res.status, body: json, text, headers: res.headers };
    };
    const stop = async () => { server.closeAllConnections(); server.close(); await mongoose.disconnect(); await mongo.stop(); };
    return { base, call, admin, adminToken, stop };
};

/** Gửi một lần chạy đúng như plugin: gzip JSON, chia gói, băm SHA-256. */
export const pushRun = async (call, token, { run_name = 'Run ST2', project = 'VG-TB', start = '2025-10-20T00:00:00+07:00', interval = 3600, series, chunk = 1000 }) => {
    const { canonical } = await import('../../src/services/hecIngest.service.js');
    const n = Math.max(...series.map(s => s.values.length));
    const payload = {
        schema_version: 1, engine: 'HEC-HMS', engine_version: '4.13', project, run_name, executed_at: '2026-12-25T04:18:50+00:00',
        source_sha256: '0'.repeat(64),
        period: { start, end: new Date(Date.parse(start) + (n - 1) * interval * 1000).toISOString() },
        summary: { locations: Object.fromEntries(series.filter(s => s.parameter === 'FLOW').map(s => [s.location, { peak_flow: Math.max(...s.values.filter(v => v !== null)), volume: 1000 }])) },
        series: series.map(s => ({ unit: 'M3/S', data_type: 'INST-VAL', start, interval_seconds: interval, count: s.values.length, ...s })),
    };
    const { parseRaw } = await import('../../src/services/hecIngest.service.js');
    const sha = crypto.createHash('sha256').update(canonical(parseRaw(JSON.stringify(payload)))).digest('hex');
    const parts = payload.series.flatMap((s, series_index) => s.values.map((v, offset) => ({ series_index, offset, v })));
    const chunks = [];
    for (let i = 0; i < parts.length; i += chunk) {
        const out = [];
        for (const p of parts.slice(i, i + chunk)) {
            const last = out.at(-1);
            if (last?.series_index === p.series_index) last.values.push(p.v); else out.push({ series_index: p.series_index, offset: p.offset, values: [p.v] });
        }
        chunks.push(out);
    }
    const gz = body => ({ token, body: zlib.gzipSync(JSON.stringify(body)), headers: { 'Content-Type': 'application/json', 'Content-Encoding': 'gzip' } });
    const head = { ...payload, series: payload.series.map(({ values, ...s }) => s), payload_sha256: sha, chunk_count: chunks.length, values_per_chunk: chunk };
    const created = await call('POST', '/api/v1/runs', gz(head));
    if (created.status !== 200) return created;
    const id = created.body.run_id;
    if (created.body.status !== 'complete') for (const [i, p] of chunks.entries()) await call('PUT', `/api/v1/runs/${id}/series?chunk=${i}`, gz({ parts: p }));
    return { id, created, done: () => call('POST', `/api/v1/runs/${id}/complete`, gz({})) };
};
