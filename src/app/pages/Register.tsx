import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import { useNavigate } from "react-router";
import {
  Search,
  X,
  AlertTriangle,
  Send,
  CalendarDays,
  ListChecks,
  CheckCircle2,
  Trash2,
  Loader2,
} from "lucide-react";
import { useRegistration } from "../lib/registrationStore";
import { useCurrentSemester } from "../lib/semesterStore";
import { useAuth } from "../lib/auth";
import {
  classSectionsApi,
  type ClassSectionItem,
} from "../api/classSectionsApi";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Badge } from "../components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../components/ui/table";
import { Alert, AlertDescription, AlertTitle } from "../components/ui/alert";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "../components/ui/tabs";
import { Checkbox } from "../components/ui/checkbox";
import { WeekTimeline, type TimelineSection } from "../components/WeekTimeline";
import type { PaginationMeta } from "../components/PaginationControls";
import { toast } from "sonner";
import { weekRangesOverlap } from "../lib/scheduleConflict";

// ─── Helpers to adapt API data for WeekTimeline ──────────────────────────────

const kipMap: Record<string, "Sáng" | "Chiều" | "Tối"> = {
  MORNING: "Sáng",
  AFTERNOON: "Chiều",
  EVENING: "Tối",
};

const REGISTRATION_DRAFT_VERSION = 1;

type RegistrationDraft = {
  version: number;
  selected: string[];
  rows: ClassSectionItem[];
};

function getRegistrationDraftKey(studentCode: string, semester: string) {
  return `registration:draft:${studentCode}:${semester}`;
}

type ScheduledClassSectionItem = ClassSectionItem & {
  dayOfWeek: number;
  timeOfDay: string;
  startPeriod: number;
  endPeriod: number;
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

function hasConcreteSchedule(
  s: ClassSectionItem,
): s is ScheduledClassSectionItem {
  return (
    s.dayOfWeek !== null &&
    s.timeOfDay !== null &&
    s.startPeriod !== null &&
    s.endPeriod !== null
  );
}

function isClockValue(value: number) {
  return value > 100;
}

function normalizeSchedule(s: ClassSectionItem): NormalizedSchedule | null {
  if (!hasConcreteSchedule(s)) return null;

  if (!isClockValue(s.startPeriod) && !isClockValue(s.endPeriod)) {
    if (s.startPeriod < 1 || s.endPeriod > 6 || s.startPeriod > s.endPeriod)
      return null;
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
    .filter(({ start, end }) => s.startPeriod < end && s.endPeriod > start)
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

function formatSchedule(s: ClassSectionItem) {
  const schedule = normalizeSchedule(s);
  if (!schedule) return "Không có lịch";
  const kipLabel = kipMap[schedule.timeOfDay] ?? schedule.timeOfDay;
  const dayLabel = s.dayOfWeek === 8 ? "Chủ nhật" : `Thứ ${s.dayOfWeek}`;
  if (schedule.clockRange) {
    return `${dayLabel} · ${kipLabel} · ${schedule.clockRange} · T${schedule.startSlot}–T${schedule.endSlot}`;
  }
  return `${dayLabel} · ${kipLabel} · tiết ${schedule.startSlot}–${schedule.endSlot}`;
}

function formatShortSchedule(s?: ClassSectionItem) {
  if (!s) return "";
  const schedule = normalizeSchedule(s);
  if (!schedule) return "Không lịch";
  const dayLabel = schedule.dayOfWeek === 8 ? "CN" : `T${schedule.dayOfWeek}`;
  return `${dayLabel} t${schedule.startSlot}–${schedule.endSlot}`;
}

function toTimelineSection(s: ClassSectionItem): TimelineSection | null {
  const schedule = normalizeSchedule(s);
  if (!schedule) return null;
  const kip = kipMap[schedule.timeOfDay];
  if (!kip) return null;

  return {
    maLop: s.sectionCode,
    courseCode: s.course.code,
    courseName: s.course.name,
    credits: s.course.credits,
    sectionType: s.sectionType ?? undefined,
    sectionStatus: s.sectionStatus ?? undefined,
    openingGroup: s.openingGroup ?? undefined,
    timeRange: schedule.clockRange ?? s.timeRange ?? undefined,
    weekRange: s.weekRange ?? undefined,
    registeredCount: s.registeredCount,
    maxCapacity: s.maxCapacity,
    thu: schedule.dayOfWeek,
    kip,
    tietBd: schedule.startSlot,
    tietKt: schedule.endSlot,
    phong: s.room ?? "",
  };
}

// ─── Overlap check ───────────────────────────────────────────────────────────

function isOverlap(a: ClassSectionItem, b: ClassSectionItem) {
  if (a.sectionCode === b.sectionCode) return false;
  const aSchedule = normalizeSchedule(a);
  const bSchedule = normalizeSchedule(b);
  if (!aSchedule || !bSchedule) return false;
  if (
    aSchedule.dayOfWeek !== bSchedule.dayOfWeek ||
    aSchedule.timeOfDay !== bSchedule.timeOfDay
  )
    return false;
  if (!weekRangesOverlap(a.weekRange, b.weekRange)) return false;
  return !(
    aSchedule.endSlot < bSchedule.startSlot ||
    bSchedule.endSlot < aSchedule.startSlot
  );
}

const registrationStatusMeta: Record<
  string,
  {
    label: string;
    variant: "default" | "secondary" | "destructive" | "outline";
    className?: string;
  }
> = {
  SUCCESS: {
    label: "Thành công",
    variant: "secondary",
    className: "bg-emerald-100 text-emerald-800 border-emerald-300",
  },
  FAILED: { label: "Thất bại", variant: "destructive" },
  CANCELLED: { label: "Đã hủy", variant: "secondary" },
  PENDING: { label: "Đang xử lý", variant: "outline" },
};

export function RegisterPage() {
  const navigate = useNavigate();
  const { studentUser: user } = useAuth();
  const {
    registered,
    loading,
    createBatch,
    cancelBatch,
    pendingBatchId,
    refresh,
  } = useRegistration();
  const { semester, loading: semesterLoading } = useCurrentSemester();
  const [sectionCode, setSectionCode] = useState("");
  const [lookupCode, setLookupCode] = useState("");
  const [selected, setSelected] = useState<string[]>([]); // sectionCodes
  const [toCancel, setToCancel] = useState<string[]>([]); // sectionCodes
  const [sections, setSections] = useState<ClassSectionItem[]>([]);
  const [sectionCache, setSectionCache] = useState<
    Record<string, ClassSectionItem>
  >({});
  const [sectionRowsCache, setSectionRowsCache] = useState<
    Record<string, ClassSectionItem[]>
  >({});
  const [sectionsMeta, setSectionsMeta] = useState<PaginationMeta | null>(null);
  const [loadingSections, setLoadingSections] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [draftHydrated, setDraftHydrated] = useState(false);

  const hasPending = !!pendingBatchId;
  const draftKey = useMemo(
    () =>
      user?.studentCode && semester
        ? getRegistrationDraftKey(user.studentCode, semester)
        : null,
    [semester, user?.studentCode],
  );

  const mergeSectionRows = useCallback((items: ClassSectionItem[]) => {
    setSectionCache((prev) => {
      const next = { ...prev };
      for (const item of items) {
        if (!next[item.sectionCode]) next[item.sectionCode] = item;
      }
      return next;
    });
    setSectionRowsCache((prev) => {
      const next = { ...prev };
      for (const item of items) {
        const rows = next[item.sectionCode] ?? [];
        if (!rows.some((row) => row.id === item.id)) {
          next[item.sectionCode] = [...rows, item];
        }
      }
      return next;
    });
  }, []);

  useEffect(() => {
    setDraftHydrated(false);
    setSelected([]);
    setSectionCache({});
    setSectionRowsCache({});

    if (!draftKey) {
      setDraftHydrated(true);
      return;
    }

    const raw = localStorage.getItem(draftKey);
    if (!raw) {
      setDraftHydrated(true);
      return;
    }

    try {
      const parsed = JSON.parse(raw) as RegistrationDraft;
      if (
        parsed.version !== REGISTRATION_DRAFT_VERSION ||
        !Array.isArray(parsed.selected) ||
        !Array.isArray(parsed.rows)
      ) {
        localStorage.removeItem(draftKey);
        setDraftHydrated(true);
        return;
      }

      mergeSectionRows(parsed.rows);
      setSelected([...new Set(parsed.selected.filter(Boolean))]);
    } catch {
      localStorage.removeItem(draftKey);
    } finally {
      setDraftHydrated(true);
    }
  }, [draftKey, mergeSectionRows]);

  useEffect(() => {
    if (!draftHydrated || !draftKey) return;

    const selectedRows = selected.flatMap(
      (code) => sectionRowsCache[code] ?? [],
    );
    const draft: RegistrationDraft = {
      version: REGISTRATION_DRAFT_VERSION,
      selected,
      rows: selectedRows,
    };

    try {
      localStorage.setItem(draftKey, JSON.stringify(draft));
    } catch {
      // Ignore storage quota/private-mode failures; the registration flow still works in-memory.
    }
  }, [draftHydrated, draftKey, selected, sectionRowsCache]);

  // ─── Fetch class sections from API ──────────────────────────────────────────

  useEffect(() => {
    let cancelled = false;
    if (!lookupCode || !semester) {
      setSections([]);
      setSectionsMeta(null);
      setLoadingSections(false);
      return () => {
        cancelled = true;
      };
    }
    setLoadingSections(true);
    classSectionsApi
      .lookupByCode(semester, lookupCode)
      .then((res) => {
        if (cancelled) return;
        setSections(res.data.items);
        setSectionsMeta(res.data.meta);
        mergeSectionRows(res.data.items);
      })
      .catch((err) => {
        if (!cancelled) {
          console.error("Failed to load class sections", err);
          toast.error("Không thể tải danh sách lớp");
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingSections(false);
      });
    return () => {
      cancelled = true;
    };
  }, [lookupCode, mergeSectionRows, semester]);

  // ─── Build a map: sectionCode → first row (for display) ────────────────────

  const currentSectionMap = useMemo(() => {
    const map = new Map<string, ClassSectionItem>();
    for (const s of sections) {
      if (!map.has(s.sectionCode)) map.set(s.sectionCode, s);
    }
    return map;
  }, [sections]);

  const sectionMap = useMemo(() => {
    const map = new Map<string, ClassSectionItem>();
    for (const s of Object.values(sectionCache)) map.set(s.sectionCode, s);
    return map;
  }, [sectionCache]);

  // ─── Unique sections for listing (dedup by sectionCode) ─────────────────────

  const uniqueSections = useMemo(
    () => [...currentSectionMap.values()],
    [currentSectionMap],
  );

  const fetchAndCacheSectionRows = async (code: string) => {
    if (sectionRowsCache[code]?.length) return sectionRowsCache[code];
    if (!semester) return [];

    const res = await classSectionsApi.lookupByCode(semester, code);
    mergeSectionRows(res.data.items);
    return res.data.items;
  };

  const getRowsForSectionCode = (code: string) => {
    const rows = sectionRowsCache[code];
    if (rows?.length) return rows;
    const representative = sectionMap.get(code);
    return representative ? [representative] : [];
  };

  useEffect(() => {
    if (!draftHydrated || !semester || selected.length === 0) return;

    const missingCodes = selected.filter(
      (code) => !sectionRowsCache[code]?.length,
    );
    if (missingCodes.length === 0) return;

    let cancelled = false;
    Promise.allSettled(
      missingCodes.map((code) => classSectionsApi.lookupByCode(semester, code)),
    ).then((results) => {
      if (cancelled) return;
      const rows = results.flatMap((result) =>
        result.status === "fulfilled" ? result.value.data.items : [],
      );
      if (rows.length > 0) mergeSectionRows(rows);
    });

    return () => {
      cancelled = true;
    };
  }, [draftHydrated, mergeSectionRows, sectionRowsCache, selected, semester]);

  const isLinkedCompanion = (a: ClassSectionItem, b: ClassSectionItem) =>
    a.linkedSectionCode === b.sectionCode ||
    b.linkedSectionCode === a.sectionCode;

  const isLabCompanion = (a: ClassSectionItem, b: ClassSectionItem) => {
    const isLab = (s: ClassSectionItem) =>
      s.sectionType === "TN" || s.sectionType === "TH";
    return (
      a.course.id === b.course.id &&
      ((a.requiresLab && isLab(b)) || (b.requiresLab && isLab(a)))
    );
  };

  const isAutoLinkedTheory = (code: string, codes = selected) =>
    codes.some((selectedCode) => {
      if (selectedCode === code) return false;
      const selectedSection = sectionMap.get(selectedCode);
      return selectedSection?.linkedSectionCode === code;
    });

  // ─── Registered sectionCodes set ────────────────────────────────────────────
  const successfulRegistrations = useMemo(
    () =>
      registered.filter(
        (r) => r.status === "SUCCESS" && r.batch.type === "CREATE",
      ),
    [registered],
  );

  const registrationResults = useMemo(
    () =>
      registered.filter(
        (r) => r.batch.type === "CREATE" && r.status !== "CANCELLED",
      ),
    [registered],
  );

  const registeredCodes = useMemo(
    () =>
      new Set(successfulRegistrations.map((r) => r.classSection.sectionCode)),
    [successfulRegistrations],
  );

  // ─── Conflict detection ────────────────────────────────────────────────────

  const conflicts = useMemo(() => {
    const errs: string[] = [];
    const selectedSections = selected
      .map((code) => sectionMap.get(code))
      .filter(Boolean) as ClassSectionItem[];
    const selectedScheduleRows = selected.flatMap(getRowsForSectionCode);
    const registeredSections = successfulRegistrations.map(
      (r) => r.classSection,
    );

    // Duplicate course in batch, except linked LT/BT or required lab pairs.
    const duplicateCourseMessages = new Set<string>();
    for (let i = 0; i < selectedSections.length; i++) {
      for (let j = i + 1; j < selectedSections.length; j++) {
        const a = selectedSections[i];
        const b = selectedSections[j];
        if (a.course.id !== b.course.id) continue;
        if (isLinkedCompanion(a, b) || isLabCompanion(a, b)) continue;
        duplicateCourseMessages.add(
          `Trùng môn ${a.course.code} giữa ${a.sectionCode} và ${b.sectionCode}`,
        );
      }
    }
    errs.push(...duplicateCourseMessages);

    // Time overlap within batch
    for (let i = 0; i < selectedScheduleRows.length; i++) {
      for (let j = i + 1; j < selectedScheduleRows.length; j++) {
        if (isOverlap(selectedScheduleRows[i], selectedScheduleRows[j]))
          errs.push(
            `Trùng lịch giữa ${selectedScheduleRows[i].sectionCode} và ${selectedScheduleRows[j].sectionCode}`,
          );
      }
    }

    // Overlap with already registered
    selectedScheduleRows.forEach((s) => {
      registeredSections.forEach((r) => {
        if (isOverlap(s as any, r as any))
          errs.push(
            `Lớp ${s.sectionCode} trùng lịch với ${r.sectionCode} đã đăng ký`,
          );
      });
      if (registeredCodes.has(s.sectionCode))
        errs.push(`Lớp ${s.sectionCode} đã được đăng ký`);
    });

    // Check thí nghiệm / thực hành — phải khớp với BE (check 2 chiều)
    const isLabSection = (x: { sectionType: string | null }) =>
      x.sectionType === "TN" || x.sectionType === "TH";
    // Lớp lý thuyết đi kèm: nhận diện theo LOẠI lớp (LT / LT_BT / BT),
    // không dựa vào requiresLab vì cờ này không nhất quán giữa các môn.
    const isTheorySection = (x: { sectionType: string | null }) =>
      x.sectionType === "LT" ||
      x.sectionType === "LT_BT" ||
      x.sectionType === "BT";

    selectedSections.forEach((s) => {
      // Chiều 1: lớp LT yêu cầu kèm TN/TH nhưng batch thiếu lớp thực hành
      if (s.requiresLab) {
        const hasLabInBatch = selectedSections.some(
          (x) => x.course.id === s.course.id && isLabSection(x),
        );
        const hasLabRegistered = registeredSections.some(
          (x) => x.course.id === s.course.id && isLabSection(x),
        );

        if (!hasLabInBatch && !hasLabRegistered) {
          errs.push(
            `Lớp ${s.sectionCode} yêu cầu phải đăng ký kèm lớp thực hành/thí nghiệm của môn ${s.course.code}.`,
          );
        }
      }

      // Chiều 2: lớp TN/TH phải có lớp lý thuyết tương ứng (trong batch hoặc đã đăng ký)
      if (isLabSection(s)) {
        const hasTheoryInBatch = selectedSections.some(
          (x) => x.course.id === s.course.id && isTheorySection(x),
        );
        const hasTheoryRegistered = registeredSections.some(
          (x) => x.course.id === s.course.id && isTheorySection(x),
        );

        if (!hasTheoryInBatch && !hasTheoryRegistered) {
          errs.push(
            `Lớp TN/TH ${s.sectionCode} cần đăng ký kèm lớp lý thuyết của môn ${s.course.code}.`,
          );
        }
      }
    });

    return [...new Set(errs)];
  }, [
    registeredCodes,
    sectionMap,
    sectionRowsCache,
    selected,
    successfulRegistrations,
  ]);

  const toggle = async (code: string) => {
    let targetSection = sectionMap.get(code);
    if (!targetSection) {
      const rows = await fetchAndCacheSectionRows(code);
      targetSection = rows[0];
    }

    if (
      targetSection?.sectionType === "LT" &&
      (!selected.includes(code) || isAutoLinkedTheory(code))
    ) {
      toast.error(
        "Không thể chọn trực tiếp lớp lý thuyết. Lớp lý thuyết sẽ được tự động kèm theo lớp bài tập.",
      );
      return;
    }

    if (targetSection?.linkedSectionCode) {
      await fetchAndCacheSectionRows(targetSection.linkedSectionCode);
    }

    setSelected((s) => {
      const isSelected = s.includes(code);
      const relatedCodes = new Set<string>();
      relatedCodes.add(code);

      if (targetSection?.linkedSectionCode) {
        relatedCodes.add(targetSection.linkedSectionCode);
      }

      if (isSelected) {
        return s.filter((x) => !relatedCodes.has(x));
      } else {
        const next = new Set(s);
        relatedCodes.forEach((x) => next.add(x));
        return Array.from(next);
      }
    });
  };

  const toggleCancel = (code: string) => {
    setToCancel((s) => {
      const isSelected = s.includes(code);
      const relatedCodes = new Set<string>();
      relatedCodes.add(code);

      const targetSection = registered.find(
        (r) => r.classSection.sectionCode === code,
      )?.classSection;
      if (targetSection) {
        if (targetSection.linkedSectionCode) {
          relatedCodes.add(targetSection.linkedSectionCode);
        }

        successfulRegistrations.forEach((r) => {
          if (r.classSection.linkedSectionCode === targetSection.sectionCode) {
            relatedCodes.add(r.classSection.sectionCode);
          }
        });

        const allForCourse = successfulRegistrations
          .map((r) => r.classSection)
          .filter((x) => x.course.id === targetSection.course.id);
        const courseRequiresLab = allForCourse.some(
          (x) =>
            x.requiresLab || x.sectionType === "TN" || x.sectionType === "TH",
        );
        if (courseRequiresLab) {
          allForCourse.forEach((x) => relatedCodes.add(x.sectionCode));
        }
      }

      if (isSelected) {
        return s.filter((x) => !relatedCodes.has(x));
      } else {
        const next = new Set(s);
        relatedCodes.forEach((x) => next.add(x));
        return Array.from(next);
      }
    });
  };

  const submitCreate = async () => {
    if (selected.length === 0) {
      toast.error("Chọn ít nhất 1 lớp");
      return;
    }
    if (conflicts.length > 0) {
      toast.error("Còn lỗi xung đột, vui lòng kiểm tra");
      return;
    }
    setSubmitting(true);
    const batchId = await createBatch(selected);
    setSubmitting(false);
    if (batchId) {
      toast.success("Đã gửi batch đăng ký");
      setSelected([]);
      if (draftKey) localStorage.removeItem(draftKey);
      navigate(`/batch/${batchId}`);
    }
  };

  const submitCancel = async () => {
    if (toCancel.length === 0) {
      toast.error("Chọn ít nhất 1 lớp để hủy");
      return;
    }
    setSubmitting(true);
    const batchId = await cancelBatch(toCancel);
    setSubmitting(false);
    if (batchId) {
      toast.success("Đã gửi yêu cầu hủy");
      setToCancel([]);
      navigate(`/batch/${batchId}`);
    }
  };

  const submitLookup = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!semester) {
      toast.error("Chưa tải được kỳ học hiện tại");
      return;
    }
    setLookupCode(sectionCode.trim());
  };

  const totalCredits = useMemo(() => {
    const courseCredits = new Map<string, number>();
    successfulRegistrations.forEach((r) => {
      if (r.classSection.course) {
        courseCredits.set(
          r.classSection.course.id,
          r.classSection.course.credits ?? 0,
        );
      }
    });
    return [...courseCredits.values()].reduce(
      (sum, credits) => sum + credits,
      0,
    );
  }, [successfulRegistrations]);

  const selectedCredits = useMemo(() => {
    const courseCredits = new Map<string, number>();
    selected.forEach((code) => {
      const section = sectionMap.get(code);
      if (!section?.course) return;
      courseCredits.set(section.course.id, section.course.credits ?? 0);
    });
    return [...courseCredits.values()].reduce(
      (sum, credits) => sum + credits,
      0,
    );
  }, [sectionMap, selected]);

  // ─── Timeline data ─────────────────────────────────────────────────────────

  const registeredTimeline = successfulRegistrations.flatMap((r) => {
    const section = toTimelineSection(r.classSection as ClassSectionItem);
    return section ? [section] : [];
  });
  const selectedTimeline = selected.flatMap((code) =>
    getRowsForSectionCode(code).flatMap((row) => {
      const section = toTimelineSection(row);
      return section ? [section] : [];
    }),
  );

  return (
    <Tabs defaultValue="list" className="space-y-5">
      {/* ── Header row: title + tabs inline ── */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Đăng ký tín chỉ
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            Kỳ {semesterLoading ? "Đang tải..." : (semester ?? "Chưa cấu hình")}{" "}
            ·{" "}
            {loading
              ? "Đang tải..."
              : `${successfulRegistrations.length} lớp đăng ký thành công · ${totalCredits} TC`}
          </p>
        </div>
        <TabsList>
          <TabsTrigger value="list" className="gap-1.5">
            <ListChecks className="size-4" />
            Mã lớp cần đăng ký
          </TabsTrigger>
          <TabsTrigger value="registered" className="gap-1.5">
            <CheckCircle2 className="size-4" />
            Kết quả
            {registrationResults.length > 0 && !loading && (
              <Badge variant="secondary" className="ml-1 h-4 px-1 text-[10px]">
                {registrationResults.length}
              </Badge>
            )}
          </TabsTrigger>
        </TabsList>
      </div>

      {hasPending && (
        <Alert>
          <AlertTriangle className="size-4" />
          <AlertTitle>Đang có batch xử lý</AlertTitle>
          <AlertDescription>
            Bạn không thể tạo batch mới khi batch trước đang PENDING. Vui lòng
            đợi kết quả.
          </AlertDescription>
        </Alert>
      )}

      {/* ── Tab: Mã lớp cần đăng ký & Thời khoá biểu ── */}
      <TabsContent value="list" className="mt-0">
        <div className="space-y-4">
          <Card>
            <CardContent className="p-4 space-y-3">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
                <div className="space-y-1">
                  <h2 className="text-base font-semibold">
                    Mã lớp cần đăng ký
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    Nhập mã lớp chính xác, xem nhanh kết quả rồi click hàng để
                    thêm hoặc bỏ khỏi giỏ.
                  </p>
                </div>
                <form
                  onSubmit={submitLookup}
                  className="flex w-full flex-col gap-2 sm:flex-row lg:w-auto"
                >
                  <div className="relative sm:w-[360px]">
                    <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      placeholder="Nhập chính xác mã lớp"
                      value={sectionCode}
                      onChange={(e) => setSectionCode(e.target.value)}
                      className="pl-9"
                    />
                  </div>
                  <Button
                    type="submit"
                    className="shrink-0"
                    disabled={!semester}
                  >
                    Xem lớp
                  </Button>
                </form>
              </div>

              <div className="flex flex-wrap items-center gap-2 border-t pt-3 text-xs text-muted-foreground">
                <Badge variant="secondary">
                  {selected.length} lớp đang chọn
                </Badge>
                <Badge
                  variant={conflicts.length > 0 ? "destructive" : "outline"}
                >
                  {conflicts.length > 0
                    ? `${conflicts.length} xung đột`
                    : "Chưa có xung đột"}
                </Badge>
                {sectionsMeta && (
                  <span>
                    Kết quả gần nhất:{" "}
                    <span className="font-medium text-foreground">
                      {sectionsMeta.total}
                    </span>{" "}
                    lớp
                  </span>
                )}
              </div>
            </CardContent>
          </Card>

          {(lookupCode || loadingSections) && (
            <Card>
              <CardContent className="p-0">
                {loadingSections ? (
                  <div className="flex items-center justify-center px-4 py-6">
                    <Loader2 className="size-5 animate-spin text-muted-foreground" />
                    <span className="ml-2 text-sm text-muted-foreground">
                      Đang tải mã lớp...
                    </span>
                  </div>
                ) : uniqueSections.length === 0 ? (
                  <div className="px-4 py-5 text-center text-sm text-muted-foreground">
                    Không tìm thấy lớp phù hợp với mã{" "}
                    <span className="font-mono text-foreground">
                      {lookupCode}
                    </span>
                    .
                  </div>
                ) : (
                  <div className="space-y-3 p-3">
                    <div className="max-h-[240px] overflow-auto rounded-md border">
                      <Table>
                        <TableHeader className="sticky top-0 z-10 bg-background">
                          <TableRow>
                            <TableHead className="w-[120px]">Mã lớp</TableHead>
                            <TableHead>Môn học</TableHead>
                            <TableHead>Lịch</TableHead>
                            <TableHead className="w-[90px]">Loại</TableHead>
                            <TableHead className="w-[100px] text-right">
                              Slot
                            </TableHead>
                            <TableHead className="w-[110px] text-right">
                              Trạng thái
                            </TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {uniqueSections.map((s) => {
                            const full = s.registeredCount >= s.maxCapacity;
                            const inSel = selected.includes(s.sectionCode);
                            const isRegistered = registeredCodes.has(
                              s.sectionCode,
                            );
                            return (
                              <TableRow
                                key={s.sectionCode}
                                onClick={() => {
                                  if (!full && !isRegistered)
                                    void toggle(s.sectionCode);
                                }}
                                className={`${full || isRegistered ? "cursor-not-allowed" : "cursor-pointer"} ${inSel ? "bg-primary/10" : ""} ${full ? "opacity-50" : ""}`}
                              >
                                <TableCell>
                                  <div className="flex items-center gap-2">
                                    {inSel && (
                                      <Badge variant="default">✓</Badge>
                                    )}
                                    <span className="font-mono">
                                      {s.sectionCode}
                                    </span>
                                  </div>
                                </TableCell>
                                <TableCell>
                                  <div className="font-medium">
                                    {s.course.name}
                                  </div>
                                  <div className="text-xs text-muted-foreground">
                                    {s.course.code} · {s.course.credits} TC
                                  </div>
                                </TableCell>
                                <TableCell className="text-sm">
                                  {formatSchedule(s)}
                                  {s.room && (
                                    <div className="text-xs text-muted-foreground">
                                      {s.room}
                                    </div>
                                  )}
                                </TableCell>
                                <TableCell>
                                  <Badge variant="outline">
                                    {s.sectionType ?? "N/A"}
                                  </Badge>
                                </TableCell>
                                <TableCell className="text-right tabular-nums">
                                  <span
                                    className={full ? "text-destructive" : ""}
                                  >
                                    {s.registeredCount}/{s.maxCapacity}
                                  </span>
                                </TableCell>
                                <TableCell className="text-right">
                                  {isRegistered ? (
                                    <Badge variant="secondary">
                                      Đã đăng ký
                                    </Badge>
                                  ) : full ? (
                                    <Badge variant="destructive">
                                      Hết slot
                                    </Badge>
                                  ) : s.sectionType === "LT" && !inSel ? (
                                    <Badge variant="outline">Chọn qua BT</Badge>
                                  ) : inSel ? (
                                    <Badge variant="default">Đang chọn</Badge>
                                  ) : (
                                    <Badge variant="outline">Có thể chọn</Badge>
                                  )}
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {selected.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 rounded-md border bg-background px-3 py-2">
              <span className="mr-1 text-xs font-medium text-muted-foreground">
                Đang chọn
              </span>
              {selected.map((code) => {
                const s = sectionMap.get(code);
                const autoTheory =
                  s?.sectionType === "LT" && isAutoLinkedTheory(code);
                return (
                  <div
                    key={code}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-full border bg-muted/40 text-xs"
                  >
                    <span className="max-w-[180px] truncate">
                      {s?.course.name ?? code}
                    </span>
                    {s?.sectionType && (
                      <Badge variant="outline" className="h-4 px-1 text-[10px]">
                        {s.sectionType}
                      </Badge>
                    )}
                    <span className="text-muted-foreground shrink-0">
                      {code}
                    </span>
                    {s && !hasConcreteSchedule(s) && (
                      <span className="text-muted-foreground">không lịch</span>
                    )}
                    {autoTheory ? (
                      <span className="text-muted-foreground">tự kèm</span>
                    ) : (
                      <button
                        onClick={() => void toggle(code)}
                        className="ml-0.5 text-muted-foreground hover:text-foreground"
                      >
                        <X className="size-3" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2">
                <CalendarDays className="size-5" />
                Thời khoá biểu tuần
              </CardTitle>
              <CardDescription>
                Lớp đã đăng ký · Lớp{" "}
                <span className="text-primary font-medium">đang chọn</span>{" "}
                (viền nét đứt) ·{" "}
                <span className="text-destructive font-medium">Trùng lịch</span>
              </CardDescription>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <div className="min-w-[760px]">
                <WeekTimeline
                  registered={registeredTimeline}
                  selected={selectedTimeline}
                />
              </div>
            </CardContent>
          </Card>
        </div>
      </TabsContent>

      {/* ── Tab: Đã đăng ký ── */}
      <TabsContent value="registered" className="mt-0">
        <Card>
          <CardHeader>
            <CardTitle>Kết quả đăng ký</CardTitle>
            <CardDescription>
              {loading
                ? "Đang tải dữ liệu..."
                : `${successfulRegistrations.length} thành công · ${registrationResults.length - successfulRegistrations.length} mục khác · ${totalCredits} tín chỉ`}
            </CardDescription>
          </CardHeader>
          <CardContent className="pb-0">
            {loading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="size-6 animate-spin text-muted-foreground" />
                <span className="ml-2 text-muted-foreground">
                  Đang tải kết quả đăng ký...
                </span>
              </div>
            ) : registrationResults.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">
                Chưa có kết quả đăng ký nào.
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10"></TableHead>
                    <TableHead>Môn học</TableHead>
                    <TableHead>Mã lớp</TableHead>
                    <TableHead>Lịch</TableHead>
                    <TableHead>Phòng</TableHead>
                    <TableHead>Trạng thái</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {registrationResults.map((r) => {
                    const s = r.classSection;
                    const canCancel = r.status === "SUCCESS" && r.batch.type === "CREATE";
                    const checked = toCancel.includes(s.sectionCode);
                    const statusMeta =
                      registrationStatusMeta[r.status] ??
                      registrationStatusMeta.PENDING;
                    return (
                      <TableRow
                        key={r.id}
                        className={`${canCancel ? "cursor-pointer" : ""} ${checked ? "bg-destructive/5" : ""}`}
                        onClick={() => canCancel && toggleCancel(s.sectionCode)}
                      >
                        <TableCell onClick={(e) => e.stopPropagation()}>
                          <Checkbox
                            checked={checked}
                            disabled={!canCancel}
                            onCheckedChange={() =>
                              canCancel && toggleCancel(s.sectionCode)
                            }
                          />
                        </TableCell>
                        <TableCell>
                          <div>{s.course.name}</div>
                          <div className="text-xs text-muted-foreground">
                            {s.course.code} · {s.course.credits} TC
                          </div>
                          {r.failureReason && (
                            <div className="text-xs text-destructive mt-1">
                              {r.failureReason}
                            </div>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{s.sectionCode}</Badge>
                        </TableCell>
                        <TableCell className="text-sm">
                          {formatSchedule(s as ClassSectionItem)}
                          {s.room && (
                            <div className="text-xs text-muted-foreground">
                              {s.room}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="text-sm">{s.room}</TableCell>
                        <TableCell>
                          <Badge
                            variant={statusMeta.variant}
                            className={statusMeta.className}
                          >
                            {statusMeta.label}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}

            {/* Sticky action bar */}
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
                <Button
                  variant="destructive"
                  size="sm"
                  disabled={hasPending || submitting}
                  onClick={submitCancel}
                  className="gap-1.5"
                >
                  <Trash2 className="size-3.5" />
                  Hủy {toCancel.length} lớp
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </TabsContent>

      {/* ── Bottom baskets ── */}
      <div className="grid md:grid-cols-2 gap-4">
        {/* Giỏ đăng ký mới */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base">
                  Giỏ đăng ký ({selected.length}/10)
                </CardTitle>
                {selected.length > 0 && (
                  <CardDescription>
                    {selected.length} lớp · {selectedCredits} tín chỉ
                  </CardDescription>
                )}
              </div>
              {selected.length > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() => setSelected([])}
                >
                  Xoá tất cả
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {selected.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Sang tab <strong>Mã lớp cần đăng ký</strong> để chọn lớp.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {selected.map((code) => {
                  const s = sectionMap.get(code);
                  const autoTheory =
                    s?.sectionType === "LT" && isAutoLinkedTheory(code);
                  return (
                    <div
                      key={code}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-full border bg-muted/40 text-xs"
                    >
                      <span className="max-w-[140px] truncate">
                        {s?.course.name ?? code}
                      </span>
                      {s?.sectionType && (
                        <Badge
                          variant="outline"
                          className="h-4 px-1 text-[10px]"
                        >
                          {s.sectionType}
                        </Badge>
                      )}
                      <span className="text-muted-foreground shrink-0">
                        {formatShortSchedule(s)}
                      </span>
                      {autoTheory ? (
                        <span className="text-muted-foreground">tự kèm</span>
                      ) : (
                        <button
                          onClick={() => void toggle(code)}
                          className="ml-0.5 text-muted-foreground hover:text-foreground"
                        >
                          <X className="size-3" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
            {conflicts.length > 0 && (
              <Alert variant="destructive" className="py-2">
                <AlertTriangle className="size-4" />
                <AlertTitle>Có {conflicts.length} xung đột</AlertTitle>
                <AlertDescription>
                  <ul className="list-disc pl-4 mt-1 space-y-0.5 text-xs">
                    {conflicts.slice(0, 4).map((c, i) => (
                      <li key={i}>{c}</li>
                    ))}
                  </ul>
                </AlertDescription>
              </Alert>
            )}
            <div className="flex justify-end">
              <Button
                disabled={
                  selected.length === 0 ||
                  conflicts.length > 0 ||
                  hasPending ||
                  submitting
                }
                onClick={submitCreate}
                className="gap-2"
              >
                {submitting ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Send className="size-4" />
                )}
                Gửi đăng ký
                {selected.length > 0
                  ? ` (${selected.length} lớp · ${selectedCredits} TC)`
                  : ""}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Giỏ hủy */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">
                Giỏ hủy ({toCancel.length})
              </CardTitle>
              {toCancel.length > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() => setToCancel([])}
                >
                  Xoá tất cả
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {toCancel.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Sang tab <strong>Đã đăng ký</strong> để tick chọn lớp cần hủy.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {toCancel.map((code) => {
                  const r = registered.find(
                    (r) => r.classSection.sectionCode === code,
                  );
                  return (
                    <div
                      key={code}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-full border border-destructive/40 bg-destructive/5 text-xs text-destructive"
                    >
                      <span className="max-w-[140px] truncate">
                        {r?.classSection.course.name ?? code}
                      </span>
                      <span className="opacity-70 shrink-0">{code}</span>
                      <button
                        onClick={() => toggleCancel(code)}
                        className="ml-0.5 hover:opacity-70"
                      >
                        <X className="size-3" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
            <div className="flex justify-end">
              <Button
                variant="destructive"
                disabled={toCancel.length === 0 || hasPending || submitting}
                onClick={submitCancel}
                className="gap-2"
              >
                {submitting ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Trash2 className="size-4" />
                )}
                Gửi hủy{toCancel.length > 0 ? ` (${toCancel.length} lớp)` : ""}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </Tabs>
  );
}
