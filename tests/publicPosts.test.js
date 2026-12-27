// API công khai của báo cáo ngập không được trả danh tính người gửi.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { start } from './support/api.js';

let api, Post, User, byId, asUser = null;
before(async () => {
    api = await start(async app => {
        const c = await import('../src/api/controller/floodpost.controller.js');
        app.get('/posts', c.getAllFloodPosts);
        app.get('/posts/:id', (req, res, next) => { req.user = asUser; next(); }, c.getFloodPostById);
    });
    [Post, User] = await Promise.all(['FloodPost', 'User'].map(async n => (await import(`../src/core/entities/${n}.js`)).default));
    byId = id => api.call('GET', `/posts/${id}`, { token: null });
});
after(() => api.stop());

test('không lộ tên, điện thoại, email, mã tài khoản, vị trí; chủ bài và quản trị vẫn xem đủ', async () => {
    const user = await User.create({ clerkId: 'ma-clerk', name: 'Tên Thật', email: 'that@example.com', phone: '0000000001', expoPushToken: 'ma-may', lastLocation: { lat: 16.123456, lon: 108.1 } });
    const base = { reportType: 'flood_point', user: user._id, location: { province: 'Đà Nẵng', latitude: 16, longitude: 108 }, floodLevel: 20, areaType: 'Ngoài đường', floodTime: new Date() };
    const shown = await Post.create({ ...base, status: 'approved' }), hidden = await Post.create({ ...base, status: 'pending' });

    const list = await api.call('GET', '/posts', { token: null }), one = await byId(shown._id);
    assert.equal(list.body.length, 1);
    assert.equal(list.body[0].floodLevel, 20);
    for (const r of [list, one]) for (const s of ['ma-clerk', 'Tên Thật', 'that@example.com', '0000000001', 'ma-may', '16.123456', String(user._id)]) assert.ok(!r.text.includes(s), s);
    assert.equal((await byId(hidden._id)).status, 403);

    asUser = { clerkId: 'ma-clerk', role: 'user' };
    assert.equal((await byId(hidden._id)).body.user.name, 'Tên Thật');
    asUser = { clerkId: 'khac', role: 'user' };
    assert.ok(!(await byId(shown._id)).text.includes('Tên Thật'));
    asUser = null;
});
