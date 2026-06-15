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

export const authApi = {
  login: (studentCode: string, password: string) =>
    http.post<LoginResponse>("/api/auth/login", { studentCode, password }),

  me: () => http.get<AuthUser>("/api/auth/me"),

  logout: () => http.post("/api/auth/logout"),

  forgotPassword: (email: string) =>
    http.post<{ message: string }>("/api/auth/forgot-password", { email }),

  changePassword: (currentPassword: string, newPassword: string) =>
    http.patch<{ message: string }>("/api/auth/change-password", { currentPassword, newPassword }),
};
