import axios from "axios";

const http = axios.create({
  baseURL: "/",
  headers: { "Content-Type": "application/json" },
});

// ─── Request interceptor: attach JWT token ───────────────────────────────────

http.interceptors.request.use((config) => {
  const token = localStorage.getItem("accessToken");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// ─── Response interceptor: handle 401 ────────────────────────────────────────

http.interceptors.response.use(
  (res) => res,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem("accessToken");
      // Redirect to login unless already on a login page
      if (
        !window.location.pathname.includes("/login")
      ) {
        window.location.href = "/login";
      }
    }
    return Promise.reject(error);
  },
);

export default http;
