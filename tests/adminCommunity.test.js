// Duyệt báo cáo ngập, yêu cầu cứu trợ, người dùng và quản trị viên. Chạy trên MongoDB trong bộ nhớ.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import jwt from 'jsonwebtoken';
import { start } from './support/api.js';

let api, call, Post, Help, User, Admin, Notification, AuditLog, JWT_SECRET;
before(async () => {
    api = await start(async app => {
        app.use(express.json());
        app.use('/api/admin', (await import('../src/api/routes/adminSystem.routes.js')).default);
        app.use('/api/admin', (await import('../src/api/routes/admin.routes.js')).default);
        app.use('/api/help', (await import('../src/api/routes/help.routes.js')).default);
    });
    call = api.call;
    const load = async n => (await import(`../src/core/entities/${n}.js`)).default;
    [Post, Help, User, Admin, Notification, AuditLog] = await Promise.all(['FloodPost', 'Help', 'User', 'Admin', 'Notification', 'AdminAuditLog'].map(load));
    ({ ENV: { JWT_SECRET } } = await import('../src/api/config/env.js'));
});
after(() => api.stop());

let seq = 0;
const newUser = (over = {}) => User.create({ clerkId: `u${++seq}`, email: `u${seq}@example.com`, name: `Người ${seq}`, ...over });
const newPost = (over = {}) => Post.create({ reportType: 'flood_point', location: { province: 'Đà Nẵng', address: 'Đường A', latitude: 16.05, longitude: 108.2 }, floodLevel: 20, areaType: 'Ngoài đường', floodTime: new Date(), ...over });
const lastAudit = () => AuditLog.findOne({}).sort({ _id: -1 }).lean();

test('chưa đăng nhập thì mọi API quản trị trả 401', async () => {
    for (const [m, p] of [['GET', '/admin/posts'], ['PATCH', '/admin/posts/x/approve'], ['GET', '/admin/users'], ['GET', '/admin/admins'], ['GET', '/admin/help'], ['GET', '/admin/overview'], ['PATCH', '/help/x/approve'], ['GET', '/help']]) {
        assert.equal((await call(m, `/api${p}`, { token: null })).status, 401, `${m} ${p}`);
    }
});

test('duyệt, từ chối và hoàn tác một báo cáo; người gửi được báo', async () => {
    const user = await newUser(), post = await newPost({ user: user._id });
    assert.equal((await call('PATCH', `/api/admin/posts/${post._id}/reject`, { body: { reason: '  ' } })).status, 400);
    assert.equal((await call('PATCH', `/api/admin/posts/${post._id}/reject`, { body: { reason: 'Ảnh mờ' } })).status, 200);
    assert.deepEqual([(await Post.findById(post._id)).status, (await Post.findById(post._id)).rejectReason], ['rejected', 'Ảnh mờ']);
    assert.equal(await Notification.countDocuments({ user: user._id, type: 'post_rejected' }), 1);
    assert.equal((await lastAudit()).action, 'post.reject');

    assert.equal((await call('PATCH', `/api/admin/posts/${post._id}/restore`, { body: { status: 'pending' } })).status, 200);
    assert.deepEqual([(await Post.findById(post._id)).status, (await Post.findById(post._id)).rejectReason], ['pending', '']);
    assert.equal(await Notification.countDocuments({ user: user._id }), 0, 'hoàn tác phải gỡ thông báo cũ');
    assert.equal((await call('PATCH', `/api/admin/posts/${post._id}/restore`, { body: { status: 'xoa' } })).status, 400);
});

test('báo cáo ẩn danh: không tạo thông báo nào', async () => {
    const n = await Notification.countDocuments();
    const a = await newPost(), b = await newPost();
    await call('PATCH', `/api/admin/posts/${a._id}/approve`);
    await call('PATCH', `/api/admin/posts/${b._id}/reject`, { body: { reason: 'Trùng' } });
    assert.equal(await Notification.countDocuments(), n);
});

test('sửa báo cáo không đổi được loại và trạng thái; xóa có ghi nhật ký', async () => {
    const post = await newPost();
    await call('PUT', `/api/admin/posts/${post._id}`, { body: { floodLevel: 35.5, status: 'approved', reportType: 'landslide' } });
    const now = await Post.findById(post._id);
    assert.deepEqual([now.floodLevel, now.status, now.reportType], [35.5, 'pending', 'flood_point']);
    assert.equal((await call('DELETE', `/api/admin/posts/${post._id}`)).status, 200);
    const log = await lastAudit();
    assert.deepEqual([log.action, log.before.floodLevel], ['post.delete', 35.5]);
});

test('yêu cầu cứu trợ duyệt được chỉ với đăng nhập quản trị', async () => {
    const user = await newUser();
    const help = await Help.create({ user: user._id, address: { province: 'Đà Nẵng', ward: 'Hòa Tiến', street: 'Thôn 1' }, description: 'Cần thuyền' });
    assert.equal((await call('GET', '/api/admin/help')).status, 200);
    assert.equal((await call('PATCH', `/api/help/${help._id}/approve`)).status, 200);
    assert.equal((await Help.findById(help._id)).status, 'approved');
    assert.equal((await call('PATCH', `/api/help/${help._id}/reject`, { body: {} })).status, 400);
    await call('PATCH', `/api/help/${help._id}/restore`, { body: { status: 'pending' } });
    const back = await Help.findById(help._id);
    assert.deepEqual([back.status, back.approvedAt], ['pending', null]);
});

test('người dùng: đổi vai trò, khóa, mở khóa; không tự khóa mình; không lộ mã thiết bị', async () => {
    const user = await newUser({ expoPushToken: 'ma-thiet-bi' });
    assert.equal((await call('PATCH', `/api/admin/users/${user._id}/role`, { body: { role: 'vua' } })).status, 400);
    assert.equal((await call('PATCH', `/api/admin/users/${user._id}/role`, { body: { role: 'admin' } })).body.role, 'admin');
    assert.equal((await call('PATCH', `/api/admin/users/${user._id}/ban`)).body.status, 'banned');
    assert.equal((await call('PATCH', `/api/admin/users/${user._id}/unban`)).body.status, 'active');
    assert.ok(!(await call('GET', '/api/admin/users')).text.includes('ma-thiet-bi'));

    await Admin.updateOne({ _id: api.admin._id }, { email: 'toi@example.com' });
    const me = await newUser({ email: 'Toi@example.com' });
    assert.equal((await call('PATCH', `/api/admin/users/${me._id}/ban`)).status, 400);
    assert.equal((await call('DELETE', `/api/admin/users/${me._id}`)).status, 400);
});

test('quản trị viên: thêm, đăng nhập bằng mật khẩu vừa đặt, không trả mật khẩu băm', async () => {
    const r = await call('POST', '/api/admin/admins', { body: { username: 'moi', password: 'mat-khau-tam', email: 'moi@example.com' } });
    assert.equal(r.status, 201, r.text);
    assert.ok(await (await Admin.findOne({ username: 'moi' })).comparePassword('mat-khau-tam'));
    assert.ok(!(await call('GET', '/api/admin/admins')).text.includes('passwordHash'));
    assert.equal((await call('POST', '/api/admin/admins', { body: { username: 'moi', password: 'x' } })).status, 400);
});

test('quản trị viên chờ duyệt bị chặn kể cả khi còn token; duyệt, hoàn tác; không tự xóa mình', async () => {
    const other = await Admin.create({ username: 'cho', passwordHash: 'x', status: 'pending' });
    const token = jwt.sign({ adminId: other._id }, JWT_SECRET);
    const tryIn = async () => (await call('GET', '/api/admin/users', { token })).status;
    assert.equal(await tryIn(), 403);
    await call('PATCH', `/api/admin/admins/${other._id}/approve`);
    assert.equal(await tryIn(), 200);
    await call('PATCH', `/api/admin/admins/${other._id}/reopen`);
    assert.equal(await tryIn(), 403);
    for (const [m, p] of [['DELETE', ''], ['PATCH', '/reopen']]) assert.equal((await call(m, `/api/admin/admins/${api.admin._id}${p}`)).status, 400);
    assert.equal((await call('DELETE', `/api/admin/admins/${other._id}`)).status, 200);
});
