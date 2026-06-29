import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from "react";
import { registrationsApi, type RegistrationItem } from "../api/registrationsApi";
import { toast } from "sonner";
import { useCurrentSemester } from "./semesterStore";
import { STUDENT_TOKEN_KEY } from "../api/http";

const BATCH_POLL_INTERVAL_MS = 3000;

type Store = {
  /** Danh sách kết quả đăng ký thô từ API, gồm cả hủy/thất bại nếu API trả về. */
  registered: RegistrationItem[];
  /** Danh sách lớp đang đăng ký thành công, dùng cho dashboard/lịch học. */
  activeRegistrations: RegistrationItem[];
  /** Loading state */
  loading: boolean;
  /** Batch đang pending (nếu có) */
  pendingBatchId: string | null;
  /** Gửi batch đăng ký — trả về batchId */
  createBatch: (sectionCodes: string[]) => Promise<string | null>;
  /** Gửi batch hủy — trả về batchId */
  cancelBatch: (sectionCodes: string[]) => Promise<string | null>;
  /** Refresh danh sách đăng ký */
  refresh: () => Promise<void>;
};

const Ctx = createContext<Store | null>(null);

function isActiveRegistration(item: RegistrationItem) {
  return item.status === "SUCCESS" && item.batch.type === "CREATE";
}

export function RegistrationProvider({ children }: { children: ReactNode }) {
  const { semester } = useCurrentSemester();
  const [registered, setRegistered] = useState<RegistrationItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [pendingBatchId, setPendingBatchId] = useState<string | null>(null);

  const fetchRegistrations = useCallback(async () => {
    if (!semester) {
      setRegistered([]);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const res = await registrationsApi.getMyRegistrations(semester);
      setRegistered(res.data);
    } catch (err: any) {
      // Only show error if it's not a 401 (handled by http interceptor)
      if (err?.response?.status !== 401) {
        console.error("Failed to fetch registrations", err);
      }
    } finally {
      setLoading(false);
    }
  }, [semester]);

  // Fetch on mount (only if logged in — token exists) and whenever current semester changes.
  useEffect(() => {
    const token = localStorage.getItem(STUDENT_TOKEN_KEY);
    if (token && semester) {
      fetchRegistrations();
    }
    if (!semester) {
      setRegistered([]);
    }
  }, [fetchRegistrations, semester]);

  useEffect(() => {
    if (!pendingBatchId) return;

    let stopped = false;

    const pollBatch = async () => {
      try {
        const res = await registrationsApi.getBatchResult(pendingBatchId);
        if (stopped) return;

        if (res.data.status === "COMPLETED") {
          setPendingBatchId(null);
          await fetchRegistrations();
          const failedCount = res.data.items.filter((item) => item.status === "FAILED").length;
          if (failedCount > 0) {
            toast.warning(`Batch đã xử lý xong, có ${failedCount} mục thất bại`);
          } else {
            toast.success("Batch đã xử lý xong");
          }
        }
      } catch (err: any) {
        if (!stopped && err?.response?.status !== 401) {
          console.error("Failed to poll batch", err);
        }
      }
    };

    void pollBatch();
    const timer = window.setInterval(pollBatch, BATCH_POLL_INTERVAL_MS);

    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, [fetchRegistrations, pendingBatchId]);

  const createBatch = useCallback(
    async (sectionCodes: string[]) => {
      if (!semester) {
        toast.error("Chưa tải được kỳ học hiện tại");
        return null;
      }

      try {
        const res = await registrationsApi.createBatch(semester, sectionCodes);
        if (res.data.accepted) {
          setPendingBatchId(res.data.batchId);
          return res.data.batchId;
        }
        return null;
      } catch (err: any) {
        const msg = err?.response?.data?.message ?? "Lỗi khi gửi đăng ký";
        toast.error(typeof msg === "string" ? msg : msg[0]);
        return null;
      }
    },
    [semester],
  );

  const cancelBatch = useCallback(
    async (sectionCodes: string[]) => {
      if (!semester) {
        toast.error("Chưa tải được kỳ học hiện tại");
        return null;
      }

      try {
        const res = await registrationsApi.cancelBatch(semester, sectionCodes);
        if (res.data.accepted) {
          setPendingBatchId(res.data.batchId);
          return res.data.batchId;
        }
        return null;
      } catch (err: any) {
        const msg = err?.response?.data?.message ?? "Lỗi khi gửi hủy";
        toast.error(typeof msg === "string" ? msg : msg[0]);
        return null;
      }
    },
    [semester],
  );

  const value: Store = {
    registered,
    activeRegistrations: registered.filter(isActiveRegistration),
    loading,
    pendingBatchId,
    createBatch,
    cancelBatch,
    refresh: fetchRegistrations,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useRegistration() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useRegistration outside provider");
  return ctx;
}
