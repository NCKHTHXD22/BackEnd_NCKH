import axios from "axios";
import { ADMIN_CHANGED, ADMIN_UNAUTHORIZED } from "../services/auth";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5001/api";

const axiosClient = axios.create({
  baseURL: API_BASE,
  timeout: 60000, // 60s để chờ Render wake up
});

axiosClient.interceptors.request.use((config) => {
  const adminToken = localStorage.getItem("adminToken");
  const clerkToken = localStorage.getItem("clerkToken");

  // Không gắn token nếu là API login
  if (!config.url.includes("/auth/login")) {
    if (adminToken) {
      config.headers.Authorization = `Bearer ${adminToken}`;
    } else if (clerkToken) {
      config.headers.Authorization = `Bearer ${clerkToken}`;
    }
  }

  return config;
});

// Các route của trang quản trị. Sự kiện chỉ khung /admin lắng nghe nên trang công khai không bị ảnh hưởng
const isAdminCall = (config) => /^\/(admin\/(?!auth\/)|help\/|water-level\/|reservoir-alerts\/check)/.test(config?.url ?? "");

axiosClient.interceptors.response.use(
  (response) => {
    if (isAdminCall(response.config) && response.config.method !== "get") {
      window.dispatchEvent(new Event(ADMIN_CHANGED));
    }
    return response;
  },
  (error) => {
    // adminAuth: 401 là phiên hết hạn, 403 là tài khoản quản trị không còn
    if (isAdminCall(error.config) && [401, 403].includes(error.response?.status)) {
      window.dispatchEvent(new Event(ADMIN_UNAUTHORIZED));
    }
    return Promise.reject(error);
  },
);


export default axiosClient;
