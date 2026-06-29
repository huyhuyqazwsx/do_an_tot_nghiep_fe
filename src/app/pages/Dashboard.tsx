import { Link } from "react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { CalendarClock, FilePlus, BookOpen, Search, AlertCircle, Loader2 } from "lucide-react";
import { useAuth } from "../lib/auth";
import { useRegistration } from "../lib/registrationStore";
import { useCurrentSemester } from "../lib/semesterStore";
import { registrationSlotsApi, type CurrentRegistrationWindow } from "../api/registrationSlotsApi";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";

export function DashboardPage() {
  const { studentUser: user } = useAuth();
  const { settings, semester, loading: semesterLoading } = useCurrentSemester();
  const { activeRegistrations, pendingBatchId } = useRegistration();
  const [session, setSession] = useState<CurrentRegistrationWindow | null>(null);
  const [sessionLoading, setSessionLoading] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [serverOffset, setServerOffset] = useState(0);
  const refreshedTargetRef = useRef<number | null>(null);

  const loadSession = useCallback((targetSemester: string) => {
    let cancelled = false;

    setSessionLoading(true);
    registrationSlotsApi
      .getCurrentForMe(targetSemester)
      .then((res) => {
        if (!cancelled) {
          setSession(res.data);
          setServerOffset(new Date(res.data.serverTime).getTime() - Date.now());
          setNow(Date.now());
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSession(null);
          setServerOffset(0);
        }
      })
      .finally(() => {
        if (!cancelled) setSessionLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Fetch current session for the configured semester.
  useEffect(() => {
    refreshedTargetRef.current = null;

    if (!semester) {
      setSession(null);
      setSessionLoading(false);
      setServerOffset(0);
      return;
    }

    return loadSession(semester);
  }, [semester, loadSession]);

  // Countdown timer
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const displayOpenAt = session?.slotWindow?.openAt ?? session?.openAt ?? null;
  const displayCloseAt = session?.slotWindow?.closeAt ?? session?.closeAt ?? null;
  const openAt = displayOpenAt ? new Date(displayOpenAt) : null;
  const closeAt = displayCloseAt ? new Date(displayCloseAt) : null;

  // Adjust client time with the server offset captured when the session was loaded.
  const adjustedNow = now + serverOffset;

  const isRunning = session?.slotWindow
    ? session.slotStatus === "RUNNING"
    : session?.status === "RUNNING";
  const displayStatus = session?.slotWindow ? session.slotStatus : session?.status;
  const targetTime = isRunning ? closeAt : openAt;
  const diff = targetTime ? targetTime.getTime() - adjustedNow : 0;
  const hours = Math.max(0, Math.floor(diff / 3_600_000));
  const minutes = Math.max(0, Math.floor((diff % 3_600_000) / 60_000));
  const seconds = Math.max(0, Math.floor((diff % 60_000) / 1000));
  const isLoadingSessionInfo = semesterLoading || sessionLoading;

  useEffect(() => {
    if (!semester || !session || sessionLoading || !targetTime) return;

    const targetMs = targetTime.getTime();
    if (diff > 0 || refreshedTargetRef.current === targetMs) return;

    refreshedTargetRef.current = targetMs;
    loadSession(semester);
  }, [diff, loadSession, semester, session, sessionLoading, targetTime]);

  const totalCredits = Array.from(
    activeRegistrations.reduce((courseCredits, r) => {
      const course = r.classSection.course;
      if (course) courseCredits.set(course.id, course.credits ?? 0);
      return courseCredits;
    }, new Map<string, number>()).values(),
  ).reduce((sum, credits) => sum + credits, 0);

  return (
    <div className="space-y-6">
      <div>
        <h1>Xin chào, {user?.name}</h1>
        <p className="text-muted-foreground">
          MSSV {user?.studentCode} · Khóa K{(user?.courseYear ?? 0) - 1955} · {user?.department}
        </p>
      </div>

      {pendingBatchId && (
        <Card className="border-amber-300 bg-amber-50/50">
          <CardContent className="p-4 flex items-center gap-3">
            <AlertCircle className="size-5 text-amber-600 shrink-0" />
            <div className="flex-1">
              <div>Bạn có batch đang xử lý</div>
              <div className="text-sm text-muted-foreground">
                Đang chờ kết quả từ hệ thống
              </div>
            </div>
            <Link to={`/batch/${pendingBatchId}`}>
              <Button size="sm">Xem kết quả</Button>
            </Link>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Kỳ học hiện tại</CardDescription>
            <CardTitle>{semesterLoading ? "Đang tải..." : semester ?? "Chưa cấu hình"}</CardTitle>
            {settings && (
              <CardDescription>
                {new Date(settings.registrationOpenAt).toLocaleString("vi-VN")} →{" "}
                {new Date(settings.registrationCloseAt).toLocaleString("vi-VN")}
              </CardDescription>
            )}
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Lớp đã đăng ký</CardDescription>
            <CardTitle>{activeRegistrations.length} lớp</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Tổng tín chỉ</CardDescription>
            <CardTitle>{totalCredits} TC</CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card className="border-primary/40">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CalendarClock className="size-5 text-primary" />
              <CardTitle>
                {isLoadingSessionInfo
                  ? "Đang tải..."
                  : session
                    ? session.slotWindow
                      ? isRunning
                        ? "Khung đăng ký của bạn đang mở"
                        : session.slotStatus === "UPCOMING"
                          ? "Chưa đến khung đăng ký của bạn"
                          : "Khung đăng ký của bạn đã kết thúc"
                      : session.slotStatus === "NOT_ASSIGNED"
                        ? "Bạn chưa được phân khung đăng ký"
                        : session.status === "CLOSED"
                          ? "Phiên đăng ký đã kết thúc"
                          : "Chưa cấu hình khung đăng ký"
                    : "Chưa cấu hình phiên đăng ký"}
              </CardTitle>
            </div>
            {session && (
              <Badge variant={isRunning ? "default" : "secondary"}>
                {session.slotWindow?.name ?? session.name ?? session.semester}
              </Badge>
            )}
          </div>
          {session && (
            <CardDescription>
              {session.slotWindow ? (
                <>
                  MSSV {session.slotWindow.studentCodeFrom} → {session.slotWindow.studentCodeTo} ·{" "}
                  {session.slotWindow.startDate} → {session.slotWindow.endDate}, {session.slotWindow.startTime} →{" "}
                  {session.slotWindow.endTime} mỗi ngày
                </>
              ) : (
                <>
                  Phiên kỳ {session.semester}: {new Date(session.openAt).toLocaleString("vi-VN")} →{" "}
                  {new Date(session.closeAt).toLocaleString("vi-VN")}
                </>
              )}
            </CardDescription>
          )}
        </CardHeader>
        <CardContent>
          {isLoadingSessionInfo ? (
            <div className="flex items-center justify-center py-4">
              <Loader2 className="size-6 animate-spin text-muted-foreground" />
            </div>
          ) : session && displayStatus !== "CLOSED" && displayStatus !== "NOT_ASSIGNED" ? (
            <div className="space-y-2">
              <div className="text-xs text-muted-foreground text-center">
                {isRunning ? "Thời gian còn lại trong khung của bạn:" : "Còn lại đến khung của bạn:"}
              </div>
              <div className="flex gap-3 text-center">
                {[
                  { v: hours, l: "giờ" },
                  { v: minutes, l: "phút" },
                  { v: seconds, l: "giây" },
                ].map((t) => (
                  <div key={t.l} className="flex-1 rounded-lg bg-primary/10 p-4">
                    <div className="text-3xl text-primary tabular-nums">{t.v.toString().padStart(2, "0")}</div>
                    <div className="text-xs text-muted-foreground mt-1">{t.l}</div>
                  </div>
                ))}
              </div>
            </div>
          ) : displayStatus === "CLOSED" ? (
            <p className="text-sm text-muted-foreground text-center py-4">
              {session?.slotWindow
                ? `Khung đăng ký của bạn đã kết thúc`
                : `Phiên đăng ký đã kết thúc lúc ${session ? new Date(session.closeAt).toLocaleString("vi-VN") : ""}`}
            </p>
          ) : (
            <p className="text-sm text-muted-foreground text-center py-4">
              {displayStatus === "NOT_ASSIGNED"
                ? `MSSV ${user?.studentCode} chưa thuộc khung đăng ký nào của kỳ ${semester}`
                : semester
                  ? `Chưa có phiên đăng ký nào được cấu hình cho kỳ ${semester}`
                  : "Chưa tải được kỳ học hiện tại"}
            </p>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <ShortcutCard to="/register" icon={FilePlus} title="Đăng ký tín chỉ" desc="Chọn lớp & submit batch" />
        <ShortcutCard to="/search/class" icon={Search} title="Tra cứu mã lớp" desc="Tìm theo mã lớp học phần" />
        <ShortcutCard to="/search/course" icon={BookOpen} title="Tra cứu môn học" desc="Xem danh sách môn của kỳ" />
      </div>
    </div>
  );
}

function ShortcutCard({ to, icon: Icon, title, desc }: { to: string; icon: any; title: string; desc: string }) {
  return (
    <Link to={to}>
      <Card className="hover:border-primary/50 hover:shadow-sm transition cursor-pointer h-full">
        <CardContent className="p-5 flex items-start gap-3">
          <div className="size-10 rounded-md bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Icon className="size-5" />
          </div>
          <div>
            <div>{title}</div>
            <div className="text-sm text-muted-foreground">{desc}</div>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
