import axios from "axios";

// Hai phiên đăng nhập độc lập, mỗi bên một khóa storage riêng.
export const STUDENT_TOKEN_KEY = "accessToken";
export const ADMIN_TOKEN_KEY = "adminAccessToken";

/** Đang ở khu vực quản trị (đường dẫn bắt đầu bằng /admin)? */
function isAdminArea() {
  return window.location.pathname.startsWith("/admin");
}

/** Token theo khu vực đang đứng: /admin → token admin, còn lại → token sinh viên. */
function getAreaToken() {
  const key = isAdminArea() ? ADMIN_TOKEN_KEY : STUDENT_TOKEN_KEY;
  return localStorage.getItem(key);
}

const http = axios.create({
  baseURL: "/",
  headers: { "Content-Type": "application/json" },
});

// ─── Request interceptor: gắn JWT theo khu vực ───────────────────────────────

http.interceptors.request.use((config) => {
  // Không ghi đè nếu lời gọi đã tự gắn token (khôi phục / đăng xuất theo phiên).
  if (!config.headers.Authorization) {
    const token = getAreaToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

// ─── Response interceptor: xử lý 401 theo đúng khu vực ────────────────────────

http.interceptors.response.use(
  (res) => res,
  (error) => {
    if (error.response?.status === 401) {
      const admin = isAdminArea();
      localStorage.removeItem(admin ? ADMIN_TOKEN_KEY : STUDENT_TOKEN_KEY);
      // Về đúng trang đăng nhập của khu vực, trừ khi đang ở trang login rồi.
      if (!window.location.pathname.includes("/login")) {
        window.location.href = admin ? "/admin/login" : "/login";
      }
    }
    return Promise.reject(error);
  },
);

export default http;
