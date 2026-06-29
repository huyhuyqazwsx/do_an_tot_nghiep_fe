import http from "./http";

export type AuthUser = {
  id: string;
  studentCode: string;
  name: string;
  email: string;
  role: "STUDENT" | "ADMIN";
  courseYear: number | null;
  department: string | null;
};

export type LoginResponse = {
  accessToken: string;
  user: AuthUser;
};

// Gắn token tường minh để thao tác đúng phiên (khôi phục/đăng xuất từng phiên),
// không phụ thuộc khu vực đường dẫn hiện tại.
const authHeader = (token?: string) =>
  token ? { headers: { Authorization: `Bearer ${token}` } } : undefined;

export const authApi = {
  login: (studentCode: string, password: string) =>
    http.post<LoginResponse>("/api/auth/login", { studentCode, password }),

  me: (token?: string) => http.get<AuthUser>("/api/auth/me", authHeader(token)),

  logout: (token?: string) =>
    http.post("/api/auth/logout", undefined, authHeader(token)),

  sendOtp: (email: string) =>
    http.post<{ message: string }>("/api/auth/forgot-password/send-otp", { email }),

  verifyOtp: (email: string, otp: string) =>
    http.post<{ resetToken: string; message: string }>("/api/auth/forgot-password/verify-otp", { email, otp }),

  resetPassword: (resetToken: string, newPassword: string) =>
    http.post<{ message: string }>("/api/auth/forgot-password/reset", { resetToken, newPassword }),

  changePassword: (currentPassword: string, newPassword: string) =>
    http.patch<{ message: string }>("/api/auth/change-password", { currentPassword, newPassword }),
};
