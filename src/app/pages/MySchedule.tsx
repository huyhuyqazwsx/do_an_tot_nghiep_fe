import { useState } from "react";
import { Trash2 } from "lucide-react";
import { useRegistration } from "../lib/registrationStore";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";
import { Checkbox } from "../components/ui/checkbox";
import { WeekTimeline, type TimelineSection } from "../components/WeekTimeline";
import { useNavigate } from "react-router";
import { toast } from "sonner";

const kipMap: Record<string, "Sáng" | "Chiều" | "Tối"> = {
  MORNING: "Sáng",
  AFTERNOON: "Chiều",
  EVENING: "Tối",
};

type ScheduleSection = {
  dayOfWeek: number | null;
  timeOfDay: string | null;
  startPeriod: number | null;
  endPeriod: number | null;
  timeRange: string | null;
};

type NormalizedSchedule = {
  dayOfWeek: number;
  timeOfDay: string;
  startSlot: number;
  endSlot: number;
  clockRange?: string;
};

const clockSlots: Record<string, Array<[number, number]>> = {
  MORNING: [
    [645, 730],
    [735, 820],
    [830, 915],
    [920, 1005],
    [1015, 1100],
    [1105, 1150],
  ],
  AFTERNOON: [
    [1230, 1315],
    [1320, 1405],
    [1415, 1500],
    [1505, 1550],
    [1600, 1645],
    [1650, 1735],
  ],
  EVENING: [
    [1800, 1845],
    [1850, 1935],
    [1940, 2025],
    [2030, 2115],
    [2120, 2205],
    [2210, 2255],
  ],
};

function isClockValue(value: number) {
  return value > 100;
}

function normalizeSchedule(s: ScheduleSection): NormalizedSchedule | null {
  if (
    s.dayOfWeek === null ||
    s.timeOfDay === null ||
    s.startPeriod === null ||
    s.endPeriod === null
  ) {
    return null;
  }

  if (!isClockValue(s.startPeriod) && !isClockValue(s.endPeriod)) {
    if (s.startPeriod < 1 || s.endPeriod > 6 || s.startPeriod > s.endPeriod) {
      return null;
    }

    return {
      dayOfWeek: s.dayOfWeek,
      timeOfDay: s.timeOfDay,
      startSlot: s.startPeriod,
      endSlot: s.endPeriod,
    };
  }

  const slots = clockSlots[s.timeOfDay];
  if (!slots) return null;

  const overlappedSlots = slots
    .map(([start, end], index) => ({ start, end, slot: index + 1 }))
    .filter(({ start, end }) => s.startPeriod! < end && s.endPeriod! > start)
    .map(({ slot }) => slot);

  if (overlappedSlots.length === 0) return null;

  return {
    dayOfWeek: s.dayOfWeek,
    timeOfDay: s.timeOfDay,
    startSlot: Math.min(...overlappedSlots),
    endSlot: Math.max(...overlappedSlots),
    clockRange: s.timeRange ?? `${s.startPeriod}-${s.endPeriod}`,
  };
}

export function MySchedulePage() {
  const { activeRegistrations, pendingBatchId, cancelBatch } = useRegistration();
  const [toCancel, setToCancel] = useState<string[]>([]);
  const navigate = useNavigate();
  const hasPending = !!pendingBatchId;

  const totalCredits = Array.from(
    activeRegistrations.reduce((courseCredits, r) => {
      const course = r.classSection.course;
      if (course) courseCredits.set(course.id, course.credits ?? 0);
      return courseCredits;
    }, new Map<string, number>()).values(),
  ).reduce((sum, credits) => sum + credits, 0);

  // Convert registered items to timeline format
  const timelineSections: TimelineSection[] = activeRegistrations.flatMap((r) => {
    const s = r.classSection;
    const schedule = normalizeSchedule(s);
    if (!schedule) return [];

    const kip = kipMap[schedule.timeOfDay];
    if (!kip) return [];

    return [
      {
        maLop: s.sectionCode,
        courseCode: s.course.code,
        courseName: s.course.name,
        thu: schedule.dayOfWeek,
        kip,
        tietBd: schedule.startSlot,
        tietKt: schedule.endSlot,
        phong: s.room ?? "",
        timeRange: schedule.clockRange ?? s.timeRange ?? undefined,
        weekRange: s.weekRange ?? undefined,
        credits: s.course.credits,
        sectionType: s.sectionType ?? undefined,
      },
    ];
  });

  const toggleCancel = (code: string) =>
    setToCancel((prev) =>
      prev.includes(code) ? prev.filter((m) => m !== code) : [...prev, code],
    );

  const handleCancel = async () => {
    if (toCancel.length === 0) return;
    const id = await cancelBatch(toCancel);
    if (id) {
      toast.success("Đã gửi yêu cầu hủy");
      setToCancel([]);
      navigate(`/batch/${id}`);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1>Lịch học của tôi</h1>
        <p className="text-muted-foreground">
          {activeRegistrations.length} lớp · {totalCredits} tín chỉ
        </p>
      </div>

      {/* Thời khoá biểu — dùng WeekTimeline đồng nhất */}
      <Card>
        <CardHeader>
          <CardTitle>Thời khoá biểu tuần</CardTitle>
          <CardDescription>Toàn bộ lớp đã đăng ký · mỗi tiết = 45 phút</CardDescription>
        </CardHeader>
        <CardContent>
          {activeRegistrations.length === 0 ? (
            <p className="text-sm text-muted-foreground py-6 text-center">
              Chưa có lớp nào. Hãy đăng ký tín chỉ trước.
            </p>
          ) : (
            <WeekTimeline registered={timelineSections} selected={[]} />
          )}
        </CardContent>
      </Card>

      {/* Danh sách đăng ký */}
      <Card>
        <CardHeader>
          <CardTitle>Danh sách đăng ký</CardTitle>
          <CardDescription>Tick chọn lớp muốn hủy — thanh hủy sẽ hiện ngay bên dưới</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 pb-0">
          {activeRegistrations.length === 0 && (
            <p className="text-sm text-muted-foreground pb-4">Chưa có lớp nào đã đăng ký.</p>
          )}
          {activeRegistrations.map((r) => {
            const s = r.classSection;
            const code = s.sectionCode;
            const checked = toCancel.includes(code);
            const schedule = normalizeSchedule(s);
            const kipLabel = schedule ? kipMap[schedule.timeOfDay] ?? schedule.timeOfDay : "";
            const dayLabel = schedule?.dayOfWeek === 8 ? "Chủ nhật" : `Thứ ${schedule?.dayOfWeek}`;
            const scheduleText = schedule
              ? `${dayLabel} · ${kipLabel} · tiết ${schedule.startSlot}-${schedule.endSlot}${s.room ? ` · ${s.room}` : ""}`
              : "Không có lịch";
            return (
              <div
                key={code}
                className={`flex items-center gap-3 p-3 rounded-md border cursor-pointer transition-colors ${
                  checked ? "bg-destructive/5 border-destructive/30" : "hover:bg-muted/30"
                }`}
                onClick={() => toggleCancel(code)}
              >
                <Checkbox
                  checked={checked}
                  onCheckedChange={() => toggleCancel(code)}
                  onClick={(e) => e.stopPropagation()}
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-medium">{s.course.name}</span>
                    <Badge variant="outline">{code}</Badge>
                    <Badge variant="secondary">{s.course.credits} TC</Badge>
                    <Badge variant="secondary" className="bg-emerald-100 text-emerald-800 border-emerald-200">
                      Đã đăng ký
                    </Badge>
                  </div>
                  <div className="text-sm text-muted-foreground mt-0.5">
                    {s.course.code} · {scheduleText}
                  </div>
                </div>
              </div>
            );
          })}

          {/* Sticky action bar — bám dưới card khi có lớp được chọn */}
          {toCancel.length > 0 && (
            <div className="sticky bottom-0 left-0 right-0 flex items-center justify-between gap-3 rounded-b-xl border-t bg-background/95 backdrop-blur px-4 py-3 mt-2 -mx-6">
              <div className="flex items-center gap-2 text-sm">
                <span className="text-muted-foreground">Đã chọn</span>
                <span className="font-semibold">{toCancel.length} lớp</span>
                <span className="text-muted-foreground">·</span>
                <button
                  className="text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground"
                  onClick={() => setToCancel([])}
                >
                  Bỏ chọn tất cả
                </button>
              </div>
              <Button variant="destructive" size="sm" disabled={hasPending} onClick={handleCancel} className="gap-1.5">
                <Trash2 className="size-3.5" />
                Hủy {toCancel.length} lớp
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
