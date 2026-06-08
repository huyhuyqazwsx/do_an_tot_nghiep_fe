import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from "react";
import axios from "axios";
import { authApi, type AuthUser } from "../api/authApi";

type Role = "student" | "admin";
type LoginResult =
  | { ok: true }
  | {
      ok: false;
      reason: "invalid-credentials" | "role-mismatch";
      message?: string;
    };

type AuthState = {
  role: Role | null;
  user: AuthUser | null;
  loading: boolean;
  login: (id: string, password: string, role: Role) => Promise<LoginResult>;
  logout: () => void;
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

function mapAuthRole(userRole: AuthUser["role"]): Role {
  return userRole === "ADMIN" ? "admin" : "student";
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [role, setRole] = useState<Role | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  // Restore session on mount
  useEffect(() => {
    const token = localStorage.getItem("accessToken");
    if (!token) {
      setLoading(false);
      return;
    }
    authApi
      .me()
      .then((res) => {
        const u = res.data;
        setUser(u);
        setRole(mapAuthRole(u.role));
      })
      .catch(() => {
        localStorage.removeItem("accessToken");
      })
      .finally(() => setLoading(false));
  }, []);

  const login = useCallback(async (id: string, password: string, r: Role): Promise<LoginResult> => {
    try {
      const res = await authApi.login(id, password);
      const { accessToken, user: u } = res.data;
      const authenticatedRole = mapAuthRole(u.role);

      if (authenticatedRole !== r) {
        localStorage.removeItem("accessToken");
        setUser(null);
        setRole(null);
        authApi.logout().catch(() => {});
        return { ok: false, reason: "role-mismatch" };
      }

      localStorage.setItem("accessToken", accessToken);
      setUser(u);
      setRole(authenticatedRole);
      return { ok: true };
    } catch (error) {
      return {
        ok: false,
        reason: "invalid-credentials",
        message: getErrorMessage(error),
      };
    }
  }, []);

  const logout = useCallback(() => {
    authApi.logout().catch(() => {});
    localStorage.removeItem("accessToken");
    setRole(null);
    setUser(null);
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  return (
    <AuthContext.Provider value={{ role, user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be inside AuthProvider");
  return ctx;
}
