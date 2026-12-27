import axiosClient from "./axiosClient";

const data = (request) => request.then((res) => res.data);
const get = (url, params) => data(axiosClient.get(url, { params }));
const post = (url, body) => data(axiosClient.post(url, body));
const put = (url, body) => data(axiosClient.put(url, body));
const patch = (url, body) => data(axiosClient.patch(url, body));
const remove = (url) => data(axiosClient.delete(url));

const adminApi = {
  // Đăng nhập
  login: (body) => post("/admin/auth/login", body),

  // Tổng quan
  overview: () => get("/admin/overview"),
  waiting: () => get("/admin/waiting"),

  // Dữ liệu mô hình HEC-HMS. Mọi thay đổi kèm updatedAt lúc đọc; người khác đã sửa trước thì máy chủ trả 409.
  hecRuns: (params) => get("/admin/hec-runs", params),
  hecRun: (id) => get(`/admin/hec-runs/${id}`),
  hecSeries: (id, params) => get(`/admin/hec-runs/${id}/series`, params).then((r) => r.series),
  reviewHecRun: (id, body) => patch(`/admin/hec-runs/${id}/review`, body),
  activateHecRun: (id, updatedAt) => patch(`/admin/hec-runs/${id}/activate`, { updatedAt }),
  exportHecRun: (id) => axiosClient.get(`/admin/hec-runs/${id}/export`, { responseType: "blob", timeout: 0 }),
  hecLibrary: () => get("/admin/hec-library"),
  hecDevices: () => get("/admin/hec-devices"),
  approveDevice: (id) => post(`/admin/hec-devices/${id}/approve`),
  revokeDevice: (id) => post(`/admin/hec-devices/${id}/revoke`),
  compareInflow: (params) => get("/admin/inflow-compare", params),

  // Quan trắc
  updateStation: (id, body) => put(`/water-level/${id}`, body),
  lakeSpecs: () => get("/admin/lake-specs").then((r) => r.items),
  updateLakeSpec: (id, body) => put(`/admin/lake-specs/${id}`, body),
  jobs: () => get("/admin/jobs"),
  runJob: (name) => post(`/admin/jobs/${name}/run`),
  checkAlerts: () => post("/reservoir-alerts/check"),

  // Báo cáo ngập
  posts: (params) => get("/admin/posts", params),
  approvePost: (id) => patch(`/admin/posts/${id}/approve`),
  rejectPost: (id, reason) => patch(`/admin/posts/${id}/reject`, { reason }),
  restorePost: (id, state) => patch(`/admin/posts/${id}/restore`, state),
  updatePost: (id, body) => put(`/admin/posts/${id}`, body),
  deletePost: (id) => remove(`/admin/posts/${id}`),

  // Yêu cầu cứu trợ
  helps: (params) => get("/admin/help", params),
  approveHelp: (id) => patch(`/help/${id}/approve`),
  rejectHelp: (id, reason) => patch(`/help/${id}/reject`, { reason }),
  restoreHelp: (id, state) => patch(`/help/${id}/restore`, state),

  // Người dùng
  getUsers: () => get("/admin/users"),
  changeUserRole: (id, role) => patch(`/admin/users/${id}/role`, { role }),
  banUser: (id) => patch(`/admin/users/${id}/ban`),
  unbanUser: (id) => patch(`/admin/users/${id}/unban`),
  updateUser: (id, body) => put(`/admin/users/${id}`, body),
  deleteUser: (id) => remove(`/admin/users/${id}`),

  // Quản trị viên
  listAdmins: () => get("/admin/admins"),
  createAdmin: (body) => post("/admin/admins", body),
  deleteAdmin: (id) => remove(`/admin/admins/${id}`),
  approveAdmin: (id) => patch(`/admin/admins/${id}/approve`),
  reopenAdmin: (id) => patch(`/admin/admins/${id}/reopen`),

  // Nhật ký
  audit: (params) => get("/admin/audit", params),
};

export default adminApi;
