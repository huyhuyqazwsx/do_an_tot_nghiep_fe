import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from "react";
import axios from "axios";
import { authApi, type AuthUser } from "../api/authApi";
import { STUDENT_TOKEN_KEY, ADMIN_TOKEN_KEY } from "../api/http";

type LoginResult =
  | { ok: true }
  | {
      ok: false;
      reason: "invalid-credentials" | "role-mismatch";
      message?: string;
    };

type AuthState = {
  loading: boolean;
  // Hai phiên độc lập: có thể đăng nhập đồng thời cả sinh viên lẫn admin.
  studentUser: AuthUser | null;
  adminUser: AuthUser | null;
  loginStudent: (id: string, password: string) => Promise<LoginResult>;
  loginAdmin: (id: string, password: string) => Promise<LoginResult>;
  logoutStudent: () => void;
  logoutAdmin: () => void;
};

const AuthContext = createContext<AuthState | null>(null);

function getErrorMessage(error: unknown): string | undefined {
  if (!axios.isAxiosError(error)) return undefined;
  const message = (error.response?.data as { message?: unknown } | undefined)?.message;
  if (typeof message === "string") return message;
  if (Array.isArray(message)) {
    return (
      message
        .filter((item): item is string => typeof item === "string")
        .join("\n") || undefined
    );
  }
  return undefined;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [studentUser, setStudentUser] = useState<AuthUser | null>(null);
  const [adminUser, setAdminUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  // Khôi phục cả hai phiên độc lập khi tải lại trang.
  useEffect(() => {
    const studentToken = localStorage.getItem(STUDENT_TOKEN_KEY);
    const adminToken = localStorage.getItem(ADMIN_TOKEN_KEY);

    const restoreStudent = studentToken
      ? authApi
          .me(studentToken)
          .then((res) => {
            // Token sinh viên mà lại là admin → bỏ, tránh lẫn vai trò.
            if (res.data.role === "ADMIN") {
              localStorage.removeItem(STUDENT_TOKEN_KEY);
            } else {
              setStudentUser(res.data);
            }
          })
          .catch(() => localStorage.removeItem(STUDENT_TOKEN_KEY))
      : Promise.resolve();

    const restoreAdmin = adminToken
      ? authApi
          .me(adminToken)
          .then((res) => {
            if (res.data.role === "ADMIN") {
              setAdminUser(res.data);
            } else {
              localStorage.removeItem(ADMIN_TOKEN_KEY);
            }
          })
          .catch(() => localStorage.removeItem(ADMIN_TOKEN_KEY))
      : Promise.resolve();

    Promise.all([restoreStudent, restoreAdmin]).finally(() => setLoading(false));
  }, []);

  const loginStudent = useCallback(
    async (id: string, password: string): Promise<LoginResult> => {
      try {
        const res = await authApi.login(id, password);
        const { accessToken, user } = res.data;
        if (user.role === "ADMIN") {
          // Tài khoản admin không được đăng nhập ở cổng sinh viên.
          return { ok: false, reason: "role-mismatch" };
        }
        localStorage.setItem(STUDENT_TOKEN_KEY, accessToken);
        setStudentUser(user);
        return { ok: true };
      } catch (error) {
        return {
          ok: false,
          reason: "invalid-credentials",
          message: getErrorMessage(error),
        };
      }
    },
    [],
  );

  const loginAdmin = useCallback(
    async (id: string, password: string): Promise<LoginResult> => {
      try {
        const res = await authApi.login(id, password);
        const { accessToken, user } = res.data;
        if (user.role !== "ADMIN") {
          return { ok: false, reason: "role-mismatch" };
        }
        localStorage.setItem(ADMIN_TOKEN_KEY, accessToken);
        setAdminUser(user);
        return { ok: true };
      } catch (error) {
        return {
          ok: false,
          reason: "invalid-credentials",
          message: getErrorMessage(error),
        };
      }
    },
    [],
  );

  const logoutStudent = useCallback(() => {
    const token = localStorage.getItem(STUDENT_TOKEN_KEY);
    authApi.logout(token ?? undefined).catch(() => {});
    localStorage.removeItem(STUDENT_TOKEN_KEY);
    setStudentUser(null);
  }, []);

  const logoutAdmin = useCallback(() => {
    const token = localStorage.getItem(ADMIN_TOKEN_KEY);
    authApi.logout(token ?? undefined).catch(() => {});
    localStorage.removeItem(ADMIN_TOKEN_KEY);
    setAdminUser(null);
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  return (
    <AuthContext.Provider
      value={{
        loading,
        studentUser,
        adminUser,
        loginStudent,
        loginAdmin,
        logoutStudent,
        logoutAdmin,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be inside AuthProvider");
  return ctx;
}
