import { useEffect, useRef, useState, type ComponentType } from "react";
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
  Activity,
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Clock3,
  Database,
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
  const [resetToast, setResetToast] = useState<{ text: string; success: boolean } | null>(null);
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = (text: string, success: boolean) => {
    if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    setResetToast({ text, success });
    resetTimerRef.current = setTimeout(() => setResetToast(null), 5000);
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
      .then((res) => showToast(`${res.data.message} — Đã xóa ${res.data.redisKeysDeleted} Redis keys`, true))
      .catch(() => showToast("Reset thất bại, kiểm tra log server.", false))
      .finally(() => setResetting(false));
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
    ? `Trung bình items/s trong ${metricsWindowLabel}`
    : "items/s theo API hiện tại";
  const failedRuntimeItems = overview.totalFailedItems1m ?? overview.totalFailedItems24h ?? 0;
  const redisStatus = data.cache?.redis.status ?? "down";
  const redisPingMs = data.cache?.redis.pingMs ?? null;

  const totalFlowItems = registrationFlow.successItems + registrationFlow.failedItems;
  const successPercent = totalFlowItems > 0
    ? Math.round((registrationFlow.successItems / totalFlowItems) * 100)
    : 0;
  const failPercent = totalFlowItems > 0
    ? Math.round((registrationFlow.failedItems / totalFlowItems) * 100)
    : 0;

  const flowStats = [
    { label: "Tổng batch", value: formatNumber(registrationFlow.totalBatches), percent: 100 },
    { label: "Đang xử lý", value: formatNumber(registrationFlow.pendingBatches), percent: registrationFlow.totalBatches > 0 ? Math.round((registrationFlow.pendingBatches / registrationFlow.totalBatches) * 100) : 0 },
    { label: "Items thành công", value: formatNumber(registrationFlow.successItems), percent: successPercent },
    { label: "Items thất bại", value: formatNumber(registrationFlow.failedItems), percent: failPercent },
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
    { label: "Slot setting", value: "TTL 30 phút", detail: "Cache cấu hình slot", tone: "good" },
    { label: "Thông tin lớp", value: "Ổn định", detail: "Prewarm trước giờ mở", tone: "good" },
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
      {resetToast && (
        <div
          style={{ animation: "slideDownFade 0.3s ease" }}
          className={`fixed top-6 right-6 z-50 flex w-80 items-start gap-3 rounded-xl border shadow-2xl p-4 ${
            resetToast.success
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-rose-200 bg-rose-50 text-rose-900"
          }`}
        >
          <div className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full ${
            resetToast.success ? "bg-emerald-100" : "bg-rose-100"
          }`}>
            {resetToast.success
              ? <CheckCircle2 className="size-5 text-emerald-600" />
              : <XCircle className="size-5 text-rose-600" />}
          </div>
          <div className="flex-1 min-w-0">
            <div className="font-semibold text-sm">{resetToast.success ? "Reset thành công" : "Reset thất bại"}</div>
            <div className="mt-0.5 text-xs leading-relaxed opacity-80">{resetToast.text}</div>
          </div>
          <button
            onClick={() => setResetToast(null)}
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

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              {flowStats.map((item) => (
                <div key={item.label} className="rounded-lg border p-3">
                  <div className="text-xs text-muted-foreground">{item.label}</div>
                  <div className="mt-1 text-lg">{item.value}</div>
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
