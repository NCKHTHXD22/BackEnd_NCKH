export const setAdminToken = (token) => localStorage.setItem("adminToken", token);
export const getAdminToken = () => localStorage.getItem("adminToken");
export const removeAdminToken = () => localStorage.removeItem("adminToken");

// Sự kiện axiosClient phát cho khung /admin: phiên không còn dùng được (đưa về trang đăng nhập),
// và vừa có thao tác thay đổi thành công (đọc lại số việc chờ)
export const ADMIN_UNAUTHORIZED = "admin:unauthorized";
export const ADMIN_CHANGED = "admin:changed";

/** _id của quản trị viên đang đăng nhập, đọc từ phần nội dung của JWT; chỉ để hiển thị, máy chủ vẫn tự kiểm tra quyền. */
export const getAdminId = () => {
  try {
    return JSON.parse(atob(getAdminToken().split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).adminId;
  } catch {
    return null;
  }
};
