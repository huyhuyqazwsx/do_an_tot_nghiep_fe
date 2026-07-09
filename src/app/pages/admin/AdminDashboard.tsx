import { useEffect, useRef, useState, useCallback, type ComponentType } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import { Badge } from "../../components/ui/badge";
import { Progress } from "../../components/ui/progress";
import { Separator } from "../../components/ui/separator";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "../../components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "../../components/ui/dialog";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Clock3,
  Database,
  Download,
  Flame,
  Layers,
  Loader2,
  RefreshCcw,
  RotateCcw,
  ShieldCheck,
  TrendingUp,
  Trash2,
  Users,
  X,
  XCircle,
  Zap,
} from "lucide-react";
import { dashboardApi, type DashboardOverview } from "../../api/dashboardApi";
import { settingsApi } from "../../api/settingsApi";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer,
} from "recharts";

// ─── Types ────────────────────────────────────────────────────────────────────

type ActionToast = {
  title: string;
  text: string;
  success: boolean;
};

type TimeSeriesPoint = {
  time: string;
  timestamp: number;
  avgProcessing: number | null;
  avgQueue: number | null;
  avgTotal: number | null;
  maxProcessing: number | null;
  maxQueue: number | null;
  maxTotal: number | null;
  minProcessing: number | null;
  minQueue: number | null;
  minTotal: number | null;
  batchCount: number;
  itemsPerSecond: number | null;
};

const MAX_CHART_POINTS = 40; // ~2 phút ở 3s interval
const EXPORT_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatNumber(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return n.toLocaleString("vi-VN");
  return String(n);
}

function formatDuration(ms: number | null): string {
  if (ms === null) return "—";
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

function toDateLocalValue(date: Date): string {
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return localDate.toISOString().slice(0, 10);
}

function getFilenameFromContentDisposition(header: string): string | null {
  const utf8Match = header.match(/filename\*=UTF-8''([^;]+)/i);
  if (utf8Match) return decodeURIComponent(utf8Match[1]);

  const filenameMatch = header.match(/filename="?([^";]+)"?/i);
  return filenameMatch?.[1] ?? null;
}

function fallbackExportFilename(semester: string, fromDate: Date, toDate: Date): string {
  const safeSemester = semester.replace(/[^a-zA-Z0-9_-]/g, "_");
  const format = (date: Date) => date.toISOString().replace(/[:.]/g, "-");
  return `dashboard-metrics-${safeSemester}-${format(fromDate)}-${format(toDate)}.csv`;
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function StatCard({
  icon: Icon, label, value, hint, tone,
}: {
  icon: ComponentType<{ className?: string }>;
  label: string;
  value: string;
  hint: string;
  tone: "default" | "warn" | "danger" | "good";
}) {
  const toneClass =
    tone === "danger" ? "bg-rose-50 text-rose-700"
    : tone === "warn" ? "bg-amber-50 text-amber-700"
    : tone === "good" ? "bg-emerald-50 text-emerald-700"
    : "bg-muted text-foreground";
  return (
    <Card>
      <CardContent className="flex items-center gap-4 p-5">
        <div className={`flex size-11 shrink-0 items-center justify-center rounded-lg ${toneClass}`}>
          <Icon className="size-5" />
        </div>
        <div className="min-w-0">
          <div className="text-muted-foreground text-sm">{label}</div>
          <div className="text-xl leading-tight">{value}</div>
          <div className="mt-1 truncate text-xs text-muted-foreground">{hint}</div>
        </div>
      </CardContent>
    </Card>
  );
}

function HealthBadge({ tone }: { tone: string }) {
  if (tone === "good") return <CheckCircle2 className="size-4 text-emerald-600" />;
  if (tone === "warn") return <AlertTriangle className="size-4 text-amber-600" />;
  if (tone === "danger") return <XCircle className="size-4 text-rose-600" />;
  return <ShieldCheck className="size-4 text-muted-foreground" />;
}

// ─── Main page ────────────────────────────────────────────────────────────────

export function AdminDashboardPage() {
  const [data, setData] = useState<DashboardOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [semester, setSemester] = useState<string>("");
  const [resetting, setResetting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [toast, setToast] = useState<ActionToast | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [chartData, setChartData] = useState<TimeSeriesPoint[]>([]);
  const [chartTab, setChartTab] = useState<"processing" | "queue" | "total" | "throughput">("total");
  const [exportFrom, setExportFrom] = useState(() => toDateLocalValue(new Date(Date.now() - EXPORT_WINDOW_MS)));
  const [exportTo, setExportTo] = useState(() => toDateLocalValue(new Date()));
  const [exporting, setExporting] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);

  const appendChartPoint = useCallback((d: DashboardOverview) => {
    const rt = d.realtimeStats;
    if (!rt) return; // Không có data hỗ trợ realtime
    
    const now = new Date();
    const point: TimeSeriesPoint = {
      time: now.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
      timestamp: now.getTime(),
      avgProcessing: rt.processingDuration.avg,
      avgQueue: rt.queueWait.avg,
      avgTotal: rt.totalResponseTime.avg,
      maxProcessing: rt.processingDuration.max,
      maxQueue: rt.queueWait.max,
      maxTotal: rt.totalResponseTime.max,
      minProcessing: rt.processingDuration.min,
      minQueue: rt.queueWait.min,
      minTotal: rt.totalResponseTime.min,
      batchCount: rt.batchCount,
      itemsPerSecond: d.overview.itemsPerSecond ?? 0,
    };
    setChartData((prev) => {
      const next = [...prev, point];
      return next.length > MAX_CHART_POINTS ? next.slice(-MAX_CHART_POINTS) : next;
    });
  }, []);

  const showToast = (title: string, text: string, success: boolean) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ title, text, success });
    toastTimerRef.current = setTimeout(() => setToast(null), 5000);
  };

  // Load semester from settings, then load dashboard
  useEffect(() => {
    settingsApi.getAll().then((res) => {
      const sem = res.data.currentSemester;
      setSemester(sem);
    }).catch(() => {
      setSemester("20252"); // fallback
    });
  }, []);

  useEffect(() => {
    if (!semester) return;

    const fetchData = (isInitial = false) => {
      if (isInitial) {
        setLoading(true);
        setError(null);
      }
      dashboardApi.getOverview(semester)
        .then((res) => {
          setData(res.data);
          appendChartPoint(res.data);
          setError(null);
        })
        .catch((err) => {
          if (isInitial) setError(err.response?.data?.message ?? "Lỗi tải dashboard");
        })
        .finally(() => {
          if (isInitial) setLoading(false);
        });
    };

    fetchData(true);
    const interval = setInterval(() => fetchData(false), 3000);
    return () => clearInterval(interval);
  }, [semester]);

  const doReset = () => {
    setConfirmOpen(false);
    setResetting(true);
    dashboardApi.resetTestData()
      .then((res) => {
        showToast(
          "Reset thành công",
          `${res.data.message} — Đã xóa ${res.data.redisKeysDeleted} Redis keys`,
          true,
        );
        setChartData([]);
      })
      .catch(() => showToast("Reset thất bại", "Kiểm tra log server để biết chi tiết.", false))
      .finally(() => setResetting(false));
  };

  const doExportMetrics = () => {
    if (!semester || !exportFrom || !exportTo) {
      showToast("Export thất bại", "Vui lòng chọn đủ học kỳ và khoảng thời gian.", false);
      return;
    }

    const fromDate = new Date(`${exportFrom}T00:00:00`);
    const toDate = new Date(`${exportTo}T23:59:59`);

    if (Number.isNaN(fromDate.getTime()) || Number.isNaN(toDate.getTime())) {
      showToast("Export thất bại", "Khoảng thời gian export không hợp lệ.", false);
      return;
    }

    if (fromDate.getTime() > toDate.getTime()) {
      showToast("Export thất bại", "Thời điểm bắt đầu phải trước thời điểm kết thúc.", false);
      return;
    }

    setExporting(true);
    dashboardApi.exportMetrics({
      semester,
      from: fromDate.toISOString(),
      to: toDate.toISOString(),
    })
      .then((res) => {
        const header = String(res.headers["content-disposition"] ?? "");
        const filename = getFilenameFromContentDisposition(header)
          ?? fallbackExportFilename(semester, fromDate, toDate);
        const blob = res.data instanceof Blob
          ? res.data
          : new Blob([res.data], { type: "text/csv;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
        setExportModalOpen(false);
        showToast("Export thành công", "File thống kê đã được tải xuống.", true);
      })
      .catch(() => showToast("Export thất bại", "Không thể tải file thống kê từ server.", false))
      .finally(() => setExporting(false));
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="size-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-20">
        <XCircle className="size-8 text-rose-500" />
        <p className="text-muted-foreground">{error ?? "Không có dữ liệu"}</p>
      </div>
    );
  }

  const { overview, registrationFlow, hotSections, registrationSession, warnings } = data;
  const hasNewRuntimeMetrics = data.windows?.metricsSeconds !== undefined;
  const metricsSeconds = data.windows?.metricsSeconds ?? 60;
  const metricsWindowLabel = metricsSeconds >= 60
    ? `${Math.round(metricsSeconds / 60)} phút gần nhất`
    : `${metricsSeconds}s gần nhất`;
  const runtimeMetricHint = hasNewRuntimeMetrics ? metricsWindowLabel : "Theo API hiện tại";
  const throughputHint = hasNewRuntimeMetrics
    ? "Trong 1 giây gần nhất"
    : "items/s theo API hiện tại";
  const failedRuntimeItems = overview.totalFailedItems1m ?? overview.totalFailedItems24h ?? 0;
  const redisStatus = data.cache?.redis.status ?? "down";
  const redisPingMs = data.cache?.redis.pingMs ?? null;

  const totalFlowItems = registrationFlow.successItemsCreate + registrationFlow.failedItemsCreate + registrationFlow.successItemsCancel + registrationFlow.failedItemsCancel;
  const successCreatePercent = totalFlowItems > 0
    ? Math.round((registrationFlow.successItemsCreate / totalFlowItems) * 100)
    : 0;
  const successCancelPercent = totalFlowItems > 0
    ? Math.round((registrationFlow.successItemsCancel / totalFlowItems) * 100)
    : 0;
  const failCreatePercent = totalFlowItems > 0
    ? Math.round((registrationFlow.failedItemsCreate / totalFlowItems) * 100)
    : 0;
  const failCancelPercent = totalFlowItems > 0
    ? Math.round((registrationFlow.failedItemsCancel / totalFlowItems) * 100)
    : 0;

  const flowStats = [
    { label: "Tổng batch", value: formatNumber(registrationFlow.totalBatches), percent: 100 },
    { label: "Batch Đăng ký", value: formatNumber(registrationFlow.totalBatchesCreate ?? 0), percent: registrationFlow.totalBatches > 0 ? Math.round(((registrationFlow.totalBatchesCreate ?? 0) / registrationFlow.totalBatches) * 100) : 0 },
    { label: "Batch Hủy", value: formatNumber(registrationFlow.totalBatchesCancel ?? 0), percent: registrationFlow.totalBatches > 0 ? Math.round(((registrationFlow.totalBatchesCancel ?? 0) / registrationFlow.totalBatches) * 100) : 0 },
    { label: "Batch đang xử lý", value: formatNumber(registrationFlow.pendingBatches), percent: registrationFlow.totalBatches > 0 ? Math.round((registrationFlow.pendingBatches / registrationFlow.totalBatches) * 100) : 0 },
    { label: "Items ĐK thành công", value: formatNumber(registrationFlow.successItemsCreate ?? 0), percent: successCreatePercent, color: "text-emerald-600 dark:text-emerald-400" },
    { label: "Items ĐK thất bại", value: formatNumber(registrationFlow.failedItemsCreate ?? 0), percent: failCreatePercent, color: "text-rose-600 dark:text-rose-400" },
    { label: "Items Hủy thành công", value: formatNumber(registrationFlow.successItemsCancel ?? 0), percent: successCancelPercent, color: "text-emerald-600 dark:text-emerald-400" },
    { label: "Items Hủy thất bại", value: formatNumber(registrationFlow.failedItemsCancel ?? 0), percent: failCancelPercent, color: "text-rose-600 dark:text-rose-400" },
  ];

  const overviewStats = [
    { label: "Sinh viên", value: formatNumber(overview.totalStudents), hint: "Tài khoản đang hoạt động", icon: Users, tone: "default" as const },
    { label: "Môn học", value: formatNumber(overview.totalCourses), hint: "Danh mục đào tạo", icon: BookOpen, tone: "default" as const },
    { label: "Lớp học phần", value: formatNumber(overview.totalClassSections), hint: `Kỳ ${semester}`, icon: Layers, tone: "default" as const },
    { label: "Slot mở", value: formatNumber(overview.totalSlots), hint: "Tổng chỉ tiêu đăng ký", icon: Database, tone: "default" as const },
    { label: "Tỉ lệ thành công", value: overview.batchSuccessRate !== null ? `${overview.batchSuccessRate}%` : "—", hint: "Tổng items", icon: TrendingUp, tone: "good" as const },
    { label: hasNewRuntimeMetrics ? "Thất bại 1 phút" : "Thất bại API", value: formatNumber(failedRuntimeItems), hint: runtimeMetricHint, icon: XCircle, tone: failedRuntimeItems > 0 ? "danger" as const : "default" as const },
    { label: "Xử lý TB", value: formatDuration(overview.avgProcessingDurationMs), hint: runtimeMetricHint, icon: Clock3, tone: "warn" as const },
    { label: "Throughput", value: overview.itemsPerSecond !== null ? `${overview.itemsPerSecond} items/s` : "—", hint: throughputHint, icon: Zap, tone: "good" as const },
    { label: "Request/s", value: overview.requestsPerSecond !== null ? `${overview.requestsPerSecond} req/s` : "—", hint: "Tổng HTTP request/giây (realtime)", icon: Activity, tone: "good" as const },
    { label: "Req / 5 phút", value: overview.requestsLast5Min !== null ? formatNumber(overview.requestsLast5Min) : "—", hint: "Tổng request trong 5 phút gần nhất", icon: RotateCcw, tone: "default" as const },
  ];

  const cacheHealth = [
    {
      label: "Redis",
      value: redisStatus === "ready" ? "Đang hoạt động" : redisStatus === "connecting" ? "Đang kết nối" : "Mất kết nối",
      detail: redisPingMs !== null ? `PING ${redisPingMs}ms` : "Không ping được Redis",
      tone: redisStatus === "ready" ? "good" : redisStatus === "connecting" ? "warn" : "danger",
    },
    {
      label: "Redis Traffic",
      value: data.cache?.redis.opsPerSec !== null && data.cache?.redis.opsPerSec !== undefined ? `${formatNumber(data.cache.redis.opsPerSec)} ops/s` : "—",
      detail: data.cache?.redis.totalCommands ? `${formatNumber(data.cache.redis.totalCommands)} lệnh đã xử lý` : "",
      tone: "default" as const,
    },
    { label: "Slot setting", value: "TTL 30 phút", detail: "Cache cấu hình slot", tone: "good" as const },
    { label: "Thông tin lớp", value: "Ổn định", detail: "Prewarm trước giờ mở", tone: "good" as const },
  ] as const;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1>Tổng quan hệ thống</h1>
          <p className="text-muted-foreground">Bảng theo dõi vận hành đăng ký tín chỉ kỳ {semester}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {registrationSession && new Date(registrationSession.openAt) <= new Date() && new Date(registrationSession.closeAt) > new Date() && (
            <Badge className="gap-1.5 px-3 py-1.5">
              <Flame className="size-3.5" />
              Đang mở đăng ký
            </Badge>
          )}
          {overview.avgQueueWaitMs !== null && (
            <Badge variant="secondary" className="gap-1.5 px-3 py-1.5">
              <RefreshCcw className="size-3.5" />
              Queue: {formatDuration(overview.avgQueueWaitMs)}
            </Badge>
          )}
          <Dialog open={exportModalOpen} onOpenChange={setExportModalOpen}>
            <DialogTrigger asChild>
              <button className="inline-flex h-9 items-center gap-1.5 rounded-md border border-sky-300 bg-sky-50 px-3 text-sm font-medium text-sky-700 shadow-sm hover:bg-sky-100">
                <Download className="size-4" />
                Export CSV
              </button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px]">
              <DialogHeader>
                <DialogTitle>Export dữ liệu thống kê</DialogTitle>
                <DialogDescription>
                  Chọn khoảng thời gian để tải về dữ liệu CSV. Hệ thống sẽ tự động xuất dữ liệu từ 00:00 của ngày bắt đầu đến 23:59 của ngày kết thúc.
                </DialogDescription>
              </DialogHeader>
              <div className="grid gap-4 py-4">
                <div className="grid grid-cols-4 items-center gap-4">
                  <label htmlFor="exportFrom" className="text-right text-sm font-medium">
                    Từ ngày
                  </label>
                  <input
                    id="exportFrom"
                    type="date"
                    value={exportFrom}
                    onChange={(event) => setExportFrom(event.target.value)}
                    className="col-span-3 h-9 rounded-md border bg-background px-3 text-sm outline-none focus:border-primary"
                  />
                </div>
                <div className="grid grid-cols-4 items-center gap-4">
                  <label htmlFor="exportTo" className="text-right text-sm font-medium">
                    Đến ngày
                  </label>
                  <input
                    id="exportTo"
                    type="date"
                    value={exportTo}
                    onChange={(event) => setExportTo(event.target.value)}
                    className="col-span-3 h-9 rounded-md border bg-background px-3 text-sm outline-none focus:border-primary"
                  />
                </div>
              </div>
              <DialogFooter>
                <button
                  type="button"
                  onClick={() => setExportModalOpen(false)}
                  className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium shadow-sm transition-colors hover:bg-accent hover:text-accent-foreground"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={doExportMetrics}
                  disabled={exporting}
                  className="inline-flex h-9 items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow transition-colors hover:bg-primary/90 disabled:opacity-50"
                >
                  {exporting ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
                  {exporting ? "Đang xuất..." : "Xuất File"}
                </button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          <button
            onClick={() => setConfirmOpen(true)}
            disabled={resetting}
            className="inline-flex items-center gap-1.5 rounded-md border border-rose-300 bg-rose-50 px-3 py-1.5 text-sm text-rose-700 hover:bg-rose-100 disabled:opacity-50"
          >
            {resetting ? <Loader2 className="size-3.5 animate-spin" /> : <RotateCcw className="size-3.5" />}
            {resetting ? "Đang reset..." : "Reset dữ liệu test"}
          </button>

          {/* ─── Confirm Dialog ─────────────────────────────── */}
          <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <div className="mx-auto mb-2 flex size-12 items-center justify-center rounded-full bg-rose-100">
                  <Trash2 className="size-6 text-rose-600" />
                </div>
                <AlertDialogTitle className="text-center">Xoá toàn bộ dữ liệu test?</AlertDialogTitle>
                <AlertDialogDescription className="text-center">
                  Hành động này sẽ <strong>xoá vĩnh viễn</strong> toàn bộ batch đăng ký, log xử lý, outbox, đặt lại số lượng đã đăng ký về 0 và xoá cache Redis.
                  <br />
                  <span className="mt-2 inline-block font-medium text-rose-600">Không thể hoàn tác.</span>
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter className="sm:justify-center gap-2">
                <AlertDialogCancel>Huỷ bỏ</AlertDialogCancel>
                <AlertDialogAction
                  onClick={doReset}
                  className="bg-rose-600 text-white hover:bg-rose-700 focus-visible:ring-rose-500"
                >
                  Xác nhận xoá
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>
      {toast && (
        <div
          style={{ animation: "slideDownFade 0.3s ease" }}
          className={`fixed top-6 right-6 z-50 flex w-80 items-start gap-3 rounded-xl border shadow-2xl p-4 ${
            toast.success
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-rose-200 bg-rose-50 text-rose-900"
          }`}
        >
          <div className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full ${
            toast.success ? "bg-emerald-100" : "bg-rose-100"
          }`}>
            {toast.success
              ? <CheckCircle2 className="size-5 text-emerald-600" />
              : <XCircle className="size-5 text-rose-600" />}
          </div>
          <div className="flex-1 min-w-0">
            <div className="font-semibold text-sm">{toast.title}</div>
            <div className="mt-0.5 text-xs leading-relaxed opacity-80">{toast.text}</div>
          </div>
          <button
            onClick={() => setToast(null)}
            className="ml-1 shrink-0 rounded p-0.5 opacity-60 hover:opacity-100"
          >
            <X className="size-4" />
          </button>
          <style>{`@keyframes slideDownFade { from { opacity: 0; transform: translateY(-12px); } to { opacity: 1; transform: translateY(0); } }`}</style>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {overviewStats.map((item) => (
          <StatCard key={item.label} {...item} />
        ))}
      </div>

      {/* ── Performance Stats ── */}
      {data.performanceStats && data.performanceStats.batchCount > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2">
              <BarChart3 className="size-5 text-primary" />
              <div>
                <CardTitle>Thống kê hiệu suất xử lý</CardTitle>
                <p className="mt-1 text-sm text-muted-foreground">
                  Dữ liệu từ {data.performanceStats.batchCount} batch trong {metricsWindowLabel}
                </p>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b">
                    <th className="py-2 pr-4 text-left font-medium text-muted-foreground">Chỉ số</th>
                    <th className="py-2 px-4 text-right font-medium text-emerald-600">Min</th>
                    <th className="py-2 px-4 text-right font-medium text-amber-600">Trung bình</th>
                    <th className="py-2 px-4 text-right font-medium text-rose-600">Max</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    { label: "Thời gian xử lý (Processing)", data: data.performanceStats.processingDuration, isTime: true },
                    { label: "Thời gian chờ Queue", data: data.performanceStats.queueWait, isTime: true },
                    { label: "Tổng thời gian phản hồi", data: data.performanceStats.totalResponseTime, isTime: true },
                    { label: "Số items / batch", data: data.performanceStats.itemsPerBatch, isTime: false },
                  ].map((row) => (
                    <tr key={row.label} className="border-b last:border-b-0">
                      <td className="py-3 pr-4 font-medium">{row.label}</td>
                      <td className="py-3 px-4 text-right font-mono">
                        {row.data.min !== null
                          ? row.isTime ? formatDuration(row.data.min) : row.data.min
                          : "—"}
                      </td>
                      <td className="py-3 px-4 text-right font-mono">
                        {row.data.avg !== null
                          ? row.isTime ? formatDuration(row.data.avg) : row.data.avg
                          : "—"}
                      </td>
                      <td className="py-3 px-4 text-right font-mono">
                        {row.data.max !== null
                          ? row.isTime ? formatDuration(row.data.max) : row.data.max
                          : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── Biểu đồ thời gian realtime (4 tab) ── */}
      {chartData.length >= 2 && (() => {
        const chartTabs = [
          {
            key: "processing" as const,
            label: "Xử lý",
            lines: [
              { dataKey: "minProcessing", name: "Min", stroke: "#10b981", dash: "5 3" },
              { dataKey: "avgProcessing", name: "Trung bình", stroke: "#3b82f6", dash: undefined },
              { dataKey: "maxProcessing", name: "Max", stroke: "#ef4444", dash: "5 3" },
            ],
            isTime: true,
          },
          {
            key: "queue" as const,
            label: "Chờ Queue",
            lines: [
              { dataKey: "minQueue", name: "Min", stroke: "#10b981", dash: "5 3" },
              { dataKey: "avgQueue", name: "Trung bình", stroke: "#f59e0b", dash: undefined },
              { dataKey: "maxQueue", name: "Max", stroke: "#ef4444", dash: "5 3" },
            ],
            isTime: true,
          },
          {
            key: "total" as const,
            label: "Tổng phản hồi",
            lines: [
              { dataKey: "minTotal", name: "Min", stroke: "#10b981", dash: "5 3" },
              { dataKey: "avgTotal", name: "Trung bình", stroke: "#8b5cf6", dash: undefined },
              { dataKey: "maxTotal", name: "Max", stroke: "#ef4444", dash: "5 3" },
            ],
            isTime: true,
          },
          {
            key: "throughput" as const,
            label: "Throughput (Items/s)",
            lines: [
              { dataKey: "itemsPerSecond", name: "Items/giây", stroke: "#0ea5e9", dash: undefined },
            ],
            isTime: false,
          },
        ];
        const activeTab = chartTabs.find((t) => t.key === chartTab) ?? chartTabs[2];

        return (
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2">
                  <Activity className="size-5 text-primary" />
                  <div>
                    <CardTitle>Biểu đồ hiệu suất theo thời gian</CardTitle>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Realtime — {chartData.length} điểm dữ liệu, cập nhật mỗi 3s
                    </p>
                  </div>
                </div>
                <div className="flex gap-1 rounded-lg border p-1">
                  {chartTabs.map((tab) => (
                    <button
                      key={tab.key}
                      onClick={() => setChartTab(tab.key)}
                      className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                        chartTab === tab.key
                          ? "bg-primary text-primary-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground hover:bg-muted"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={320}>
                <LineChart data={chartData} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                  <XAxis
                    dataKey="time"
                    tick={{ fontSize: 11 }}
                    interval="preserveStartEnd"
                  />
                  <YAxis
                    tick={{ fontSize: 11 }}
                    tickFormatter={(v: number) =>
                      activeTab.isTime
                        ? v >= 1000 ? `${(v / 1000).toFixed(1)}s` : `${v}ms`
                        : String(v)
                    }
                  />
                  <Tooltip
                    formatter={(value: number, name: string) => [
                      activeTab.isTime ? formatDuration(value) : value,
                      name,
                    ]}
                    labelStyle={{ fontWeight: 600 }}
                    contentStyle={{ borderRadius: 8, fontSize: 13 }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  {activeTab.lines.map((line) => (
                    <Line
                      key={line.dataKey}
                      type="monotone"
                      dataKey={line.dataKey}
                      name={line.name}
                      stroke={line.stroke}
                      strokeWidth={line.dash ? 1.5 : 2}
                      strokeDasharray={line.dash}
                      dot={false}
                      connectNulls
                      isAnimationActive={true}
                      animationDuration={300}
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        );
      })()}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.35fr_0.65fr]">
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <CardTitle>Luồng xử lý đăng ký</CardTitle>
                <p className="mt-1 text-sm text-muted-foreground">Theo dõi batch create/cancel và kết quả thực thi</p>
              </div>
              {registrationSession && (
                <Badge>
                  {new Date(registrationSession.closeAt) > new Date() ? "Đang mở" : "Đã đóng"}
                </Badge>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            {registrationSession && (
              <div className="rounded-lg border p-4">
                <div className="mb-3 flex items-start justify-between gap-3">
                  <div>
                    <div className="font-medium">Khung đăng ký hiện tại</div>
                    <div className="text-sm text-muted-foreground">
                      {new Date(registrationSession.openAt).toLocaleString("vi-VN")} → {new Date(registrationSession.closeAt).toLocaleString("vi-VN")}
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-4">
              {flowStats.map((item) => (
                <div key={item.label} className="rounded-lg border p-3">
                  <div className="text-xs text-muted-foreground">{item.label}</div>
                  <div className={`mt-1 text-lg font-semibold ${"color" in item ? item.color : ""}`}>{item.value}</div>
                  <Progress value={item.percent} className="mt-3 h-1.5" />
                </div>
              ))}
            </div>

            <Separator />

            <div>
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <div className="font-medium">Lớp gần đầy</div>
                  <div className="text-sm text-muted-foreground">Ưu tiên theo dõi trong lúc cao điểm</div>
                </div>
              </div>
              {hotSections.length === 0 ? (
                <p className="py-4 text-center text-sm text-muted-foreground">Chưa có lớp nào vượt 90% chỉ tiêu</p>
              ) : (
                <div className="overflow-hidden rounded-lg border">
                  {hotSections.map((section) => {
                    const percent = Math.round((section.used / section.max) * 100);
                    return (
                      <div key={section.sectionCode} className="grid grid-cols-[96px_1fr_120px] items-center gap-3 border-b p-3 last:border-b-0">
                        <div className="font-mono text-sm">{section.sectionCode}</div>
                        <div className="min-w-0">
                          <div className="truncate">{section.courseName}</div>
                          <div className="mt-1 flex items-center gap-2">
                            <Progress value={percent} className="h-1.5 max-w-56" />
                            <span className="text-xs text-muted-foreground">{section.used}/{section.max}</span>
                          </div>
                        </div>
                        <Badge variant={percent >= 95 ? "destructive" : "secondary"} className="justify-center">
                          {percent >= 95 ? "Căng tải" : "Gần đầy"}
                        </Badge>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Cache &amp; đồng bộ</CardTitle>
              <p className="text-sm text-muted-foreground">Theo thiết kế Redis hiện tại</p>
            </CardHeader>
            <CardContent className="space-y-3">
              {cacheHealth.map((item) => (
                <div key={item.label} className="flex gap-3 rounded-lg border p-3">
                  <HealthBadge tone={item.tone} />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span>{item.label}</span>
                      <Badge variant="outline">{item.value}</Badge>
                    </div>
                    <div className="mt-1 text-sm text-muted-foreground">{item.detail}</div>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Cảnh báo vận hành</CardTitle>
              <p className="text-sm text-muted-foreground">Các điểm nên kiểm tra trước</p>
            </CardHeader>
            <CardContent className="space-y-3">
              {warnings.length === 0 ? (
                <p className="py-2 text-center text-sm text-muted-foreground">Không có cảnh báo</p>
              ) : (
                warnings.map((warning) => (
                  <div
                    key={warning.title}
                    className={`rounded-lg border p-3 ${
                      warning.tone === "danger" ? "border-rose-200 bg-rose-50/70" : "border-amber-200 bg-amber-50/70"
                    }`}
                  >
                    <div className="flex gap-2">
                      <HealthBadge tone={warning.tone} />
                      <div>
                        <div className="font-medium">{warning.title}</div>
                        <div className="mt-1 text-sm text-muted-foreground">{warning.description}</div>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
