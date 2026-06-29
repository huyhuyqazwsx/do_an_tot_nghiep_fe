import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { settingsApi, type SystemSettings } from "../api/settingsApi";
import { useAuth } from "./auth";

type SemesterStore = {
  settings: SystemSettings | null;
  semester: string | null;
  loading: boolean;
  refresh: () => Promise<void>;
};

const Ctx = createContext<SemesterStore | null>(null);

export function SemesterProvider({ children }: { children: ReactNode }) {
  const { studentUser, adminUser } = useAuth();
  const isAuthed = !!(studentUser || adminUser);
  const [settings, setSettings] = useState<SystemSettings | null>(null);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!isAuthed) {
      setSettings(null);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const res = await settingsApi.getAll();
      setSettings(res.data);
    } catch (err: any) {
      if (err?.response?.status !== 401) {
        console.error("Failed to load system settings", err);
      }
      setSettings(null);
    } finally {
      setLoading(false);
    }
  }, [isAuthed]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const value = useMemo<SemesterStore>(
    () => ({
      settings,
      semester: settings?.currentSemester ?? null,
      loading,
      refresh,
    }),
    [loading, refresh, settings],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCurrentSemester() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useCurrentSemester outside SemesterProvider");
  return ctx;
}
