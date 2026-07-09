import { Tooltip, TooltipContent, TooltipTrigger } from "./ui/tooltip";
import { weekRangesOverlap } from "../lib/scheduleConflict";

// ─── Self-contained types (no mockData dependency) ─────────────────────────

export type TimelineSection = {
  maLop: string;
  courseCode: string;
  thu: number;
  kip: "Sáng" | "Chiều" | "Tối";
  tietBd: number;
  tietKt: number;
  phong: string;
  courseName?: string;   // optional — display name from API
  credits?: number;
  sectionType?: string;
  sectionStatus?: string;
  openingGroup?: string;
  timeRange?: string;
  weekRange?: string;
  registeredCount?: number;
  maxCapacity?: number;
};

function isOverlap(a: TimelineSection, b: TimelineSection) {
  if (a.maLop === b.maLop) return false;
  if (a.thu !== b.thu || a.kip !== b.kip) return false;
  if (!weekRangesOverlap(a.weekRange, b.weekRange)) return false;
  return !(a.tietKt < b.tietBd || b.tietKt < a.tietBd);
}

// ─── Rendering ──────────────────────────────────────────────────────────────

const days = [2, 3, 4, 5, 6, 7, 8];
const kips: Array<"Sáng" | "Chiều" | "Tối"> = ["Sáng", "Chiều", "Tối"];
const tiets = [1, 2, 3, 4, 5, 6];

const KIP_HEADER: Record<string, string> = {
  Sáng: "bg-amber-50 text-amber-800 border-amber-200",
  Chiều: "bg-sky-50 text-sky-800 border-sky-200",
  Tối: "bg-violet-50 text-violet-800 border-violet-200",
};

// Per-course color palette (bg, border, text)
const PALETTE: [string, string, string][] = [
  ["bg-blue-100", "border-blue-400", "text-blue-900"],
  ["bg-emerald-100", "border-emerald-500", "text-emerald-900"],
  ["bg-violet-100", "border-violet-400", "text-violet-900"],
  ["bg-amber-100", "border-amber-400", "text-amber-900"],
  ["bg-pink-100", "border-pink-400", "text-pink-900"],
  ["bg-cyan-100", "border-cyan-500", "text-cyan-900"],
  ["bg-lime-100", "border-lime-500", "text-lime-900"],
  ["bg-rose-100", "border-rose-400", "text-rose-900"],
  ["bg-indigo-100", "border-indigo-400", "text-indigo-900"],
  ["bg-orange-100", "border-orange-400", "text-orange-900"],
];

function courseColor(courseCode: string): [string, string, string] {
  let h = 0;
  for (const ch of courseCode) h = (h * 31 + ch.charCodeAt(0)) & 0xffff;
  return PALETTE[h % PALETTE.length];
}

type Entry = { section: TimelineSection; kind: "registered" | "selected" };

function dayLabel(day: number) {
  return day === 8 ? "CN" : `T${day}`;
}

function longDayLabel(day: number) {
  return day === 8 ? "Chủ nhật" : `Thứ ${day}`;
}

function sectionStateLabel(kind: Entry["kind"]) {
  return kind === "selected" ? "Đang chọn" : "Đã đăng ký";
}

export function WeekTimeline({
  registered,
  selected,
}: {
  registered: TimelineSection[];
  selected: TimelineSection[];
}) {
  const entries: Entry[] = [
    ...registered.map((s) => ({ section: s, kind: "registered" as const })),
    ...selected.map((s) => ({ section: s, kind: "selected" as const })),
  ];

  const conflictKeys = new Set<string>();
  for (let i = 0; i < entries.length; i++) {
    for (let j = i + 1; j < entries.length; j++) {
      if (isOverlap(entries[i].section, entries[j].section)) {
        conflictKeys.add(entries[i].section.maLop);
        conflictKeys.add(entries[j].section.maLop);
      }
    }
  }

  const findAt = (thu: number, kip: string, tiet: number) =>
    entries.find(
      (e) =>
        e.section.thu === thu &&
        e.section.kip === kip &&
        tiet >= e.section.tietBd &&
        tiet <= e.section.tietKt
    );

  // Row height in px, shared between tr and inner div.
  // Keep it compact enough for T2-CN to be visible without excessive page scroll.
  const ROW_H = 62;

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="inline-block size-3 rounded bg-blue-100 border border-blue-400" />
          Đã đăng ký
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block size-3 rounded bg-blue-100 border border-dashed border-blue-400" />
          Đang chọn
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block size-3 rounded bg-destructive/20 border border-destructive" />
          Trùng lịch
        </span>
      </div>

      <div className="overflow-x-auto rounded-md border">
        <table className="w-full border-collapse text-xs" style={{ tableLayout: "fixed" }}>
          <colgroup>
            <col style={{ width: "3rem" }} />
            {kips.flatMap((kip) =>
              tiets.map((t) => (
                <col key={`${kip}-${t}`} style={{ width: "56px" }} />
              ))
            )}
          </colgroup>
          <thead>
            <tr>
              <th
                rowSpan={2}
                className="border-b border-r p-1 bg-muted/30 text-muted-foreground text-center align-middle"
              >
                Thứ
              </th>
              {kips.map((kip) => (
                <th
                  key={kip}
                  colSpan={6}
                  className={`border-b border-r p-1.5 text-center ${KIP_HEADER[kip]}`}
                >
                  {kip}
                </th>
              ))}
            </tr>
            <tr>
              {kips.flatMap((kip) =>
                tiets.map((t) => (
                  <th
                    key={`${kip}-${t}`}
                    className={`border-b p-1 text-center text-muted-foreground bg-muted/10 ${
                      t === 6 ? "border-r" : ""
                    }`}
                  >
                    T{t}
                  </th>
                ))
              )}
            </tr>
          </thead>
          <tbody>
            {days.map((d) => (
              <tr key={d} style={{ height: `${ROW_H}px` }}>
                <td className="border-b border-r text-center font-medium text-muted-foreground bg-muted/20 p-1 align-middle">
                  {dayLabel(d)}
                </td>
                {kips.flatMap((kip) =>
                  tiets.map((t) => {
                    const e = findAt(d, kip, t);

                    // inside a colSpan — omit DOM node
                    if (e && e.section.tietBd !== t) return null;

                    const lastInKip = t === 6;
                    if (!e) {
                      return (
                        <td
                          key={`${kip}-${t}`}
                          className={`border-b bg-muted/5 ${lastInKip ? "border-r" : ""}`}
                        />
                      );
                    }

                    const span = e.section.tietKt - e.section.tietBd + 1;
                    const conflict = conflictKeys.has(e.section.maLop);
                    const [bg, border, text] = conflict
                      ? ["bg-destructive/15", "border-destructive", "text-destructive"]
                      : courseColor(e.section.courseCode);
                    const dashed = e.kind === "selected" && !conflict;

                    return (
                      <td
                        key={`${kip}-${t}`}
                        colSpan={span}
                        className={`border-b p-0.5 align-top ${
                          e.section.tietKt === 6 || lastInKip ? "border-r" : ""
                        }`}
                        style={{ height: `${ROW_H}px` }}
                      >
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <div
                              className={`rounded border ${bg} ${border} ${text} ${
                                dashed ? "border-dashed" : ""
                              } p-1.5 flex flex-col gap-0.5 overflow-hidden`}
                          style={{ height: `${ROW_H - 4}px` }}
                        >
                          <div className="font-semibold leading-tight" style={{ fontSize: "10px" }}>
                            {e.section.courseName ?? e.section.courseCode}
                          </div>
                          {e.section.sectionType && (
                            <div
                              className="w-fit rounded-sm border bg-white/45 px-1 font-medium leading-tight"
                              style={{ fontSize: "8px" }}
                            >
                              {e.section.sectionType}
                            </div>
                          )}
                          <div className="mt-auto opacity-70 leading-tight" style={{ fontSize: "9px" }}>
                            {e.section.maLop}
                          </div>
                          <div className="opacity-60 leading-tight" style={{ fontSize: "9px" }}>
                            {e.section.phong}
                          </div>
                            </div>
                          </TooltipTrigger>
                          <TooltipContent
                            side="top"
                            align="start"
                            sideOffset={8}
                            className="max-w-[360px] border bg-popover p-3 text-popover-foreground shadow-lg"
                          >
                            <div className="space-y-2">
                              <div>
                                <div className="font-semibold leading-snug">
                                  {e.section.courseName ?? e.section.courseCode}
                                </div>
                                <div className="text-[11px] text-muted-foreground">
                                  {e.section.courseCode}
                                  {e.section.credits !== undefined ? ` · ${e.section.credits} TC` : ""}
                                </div>
                              </div>
                              <div className="grid grid-cols-[88px_1fr] gap-x-3 gap-y-1 text-[11px]">
                                <span className="text-muted-foreground">Trạng thái</span>
                                <span>{sectionStateLabel(e.kind)}</span>
                                <span className="text-muted-foreground">Mã lớp</span>
                                <span className="font-mono">{e.section.maLop}</span>
                                <span className="text-muted-foreground">Loại</span>
                                <span>{e.section.sectionType ?? "N/A"}</span>
                                <span className="text-muted-foreground">Lịch</span>
                                <span>
                                  {longDayLabel(e.section.thu)} · {e.section.kip} · tiết {e.section.tietBd}–{e.section.tietKt}
                                </span>
                                {e.section.timeRange && (
                                  <>
                                    <span className="text-muted-foreground">Giờ</span>
                                    <span>{e.section.timeRange}</span>
                                  </>
                                )}
                                {e.section.weekRange && (
                                  <>
                                    <span className="text-muted-foreground">Tuần</span>
                                    <span>{e.section.weekRange}</span>
                                  </>
                                )}
                                <span className="text-muted-foreground">Phòng</span>
                                <span>{e.section.phong || "N/A"}</span>
                                {e.section.openingGroup && (
                                  <>
                                    <span className="text-muted-foreground">Đợt mở</span>
                                    <span>{e.section.openingGroup}</span>
                                  </>
                                )}
                                {e.section.sectionStatus && (
                                  <>
                                    <span className="text-muted-foreground">Tình trạng</span>
                                    <span>{e.section.sectionStatus}</span>
                                  </>
                                )}
                                {e.section.registeredCount !== undefined && e.section.maxCapacity !== undefined && (
                                  <>
                                    <span className="text-muted-foreground">Slot</span>
                                    <span>{e.section.registeredCount}/{e.section.maxCapacity}</span>
                                  </>
                                )}
                              </div>
                            </div>
                          </TooltipContent>
                        </Tooltip>
                      </td>
                    );
                  })
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
