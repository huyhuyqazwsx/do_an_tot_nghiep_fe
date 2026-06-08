import { useState, useEffect, useMemo } from "react";
import { Search, ChevronRight, Loader2 } from "lucide-react";
import { coursesApi, type CourseItem } from "../api/coursesApi";
import { classSectionsApi, type ClassSectionItem } from "../api/classSectionsApi";
import { Card, CardContent, CardHeader, CardDescription } from "../components/ui/card";
import { Input } from "../components/ui/input";
import { Badge } from "../components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "../components/ui/collapsible";
import { Button } from "../components/ui/button";
import { PaginationControls, type PaginationMeta } from "../components/PaginationControls";
import { useDebounce } from "../hooks/useDebounce";
import { useCurrentSemester } from "../lib/semesterStore";

const LOOKUP_LIMIT = 50;
const kipMap: Record<string, string> = { MORNING: "Sáng", AFTERNOON: "Chiều", EVENING: "Tối" };

function formatSectionSchedule(section: ClassSectionItem) {
  const parts = [
    section.dayOfWeek ? `Thứ ${section.dayOfWeek}` : null,
    kipMap[section.timeOfDay ?? ""] ?? section.timeOfDay,
    section.startPeriod && section.endPeriod
      ? `tiết ${section.startPeriod}-${section.endPeriod}`
      : null,
    section.timeRange,
    section.room ? `phòng ${section.room}` : null,
  ].filter(Boolean);

  return parts.length > 0 ? parts.join(" · ") : "Chưa có lịch";
}

export function SearchCoursePage() {
  const { semester, loading: semesterLoading } = useCurrentSemester();
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebounce(query);
  const [page, setPage] = useState(1);
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [sections, setSections] = useState<ClassSectionItem[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setPage(1);
  }, [debouncedQuery]);

  useEffect(() => {
    let cancelled = false;

    if (!semester) {
      setCourses([]);
      setSections([]);
      setMeta(null);
      setLoading(semesterLoading);
      return () => { cancelled = true; };
    }
    const activeSemester = semester;

    async function load() {
      setLoading(true);
      try {
        const cRes = await coursesApi.getList({
          limit: LOOKUP_LIMIT,
          page,
          q: debouncedQuery.trim() || undefined,
        });
        if (cancelled) return;

        const courseItems = cRes.data.items;
        setCourses(courseItems);
        setMeta(cRes.data.meta);

        const courseCodes = courseItems.map((course) => course.code).join(",");
        if (!courseCodes) {
          setSections([]);
          return;
        }

        const sRes = await classSectionsApi.getList({
          semester: activeSemester,
          limit: 1000,
          courseCodes,
          sortBy: "sectionCode",
          sortOrder: "asc",
        });
        if (!cancelled) setSections(sRes.data.items);
      } catch {
        if (!cancelled) {
          setCourses([]);
          setSections([]);
          setMeta(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => { cancelled = true; };
  }, [debouncedQuery, page, semester, semesterLoading]);

  // Index sections by courseId
  const sectionsByCourseId = useMemo(() => {
    const map = new Map<string, ClassSectionItem[]>();
    for (const s of sections) {
      const group = map.get(s.course.id) ?? [];
      group.push(s);
      map.set(s.course.id, group);
    }
    return map;
  }, [sections]);

  return (
    <div className="space-y-6">
      <div>
        <h1>Tra cứu môn học</h1>
        <p className="text-muted-foreground">Tìm theo mã môn hoặc tên môn · {semester ? `Kỳ ${semester}` : "Đang tải kỳ học"}</p>
      </div>

      <Card>
        <CardHeader>
          <div className="relative">
            <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="VD: IT3040, Mạng máy tính..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="pl-9"
            />
          </div>
          <CardDescription>{semesterLoading ? "Đang tải kỳ học..." : meta ? `${meta.total} môn học` : semester ? `Kỳ ${semester}` : "Chưa tải được kỳ học hiện tại"}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="size-6 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <>
              {meta && <PaginationControls meta={meta} itemLabel="môn học" onPageChange={setPage} />}
              <div className="max-h-[calc(100vh-300px)] min-h-[320px] overflow-y-auto rounded-md border p-2">
                {courses.map((c) => {
                  const openSections = sectionsByCourseId.get(c.id) ?? [];
                  const preqCourse = c.prerequisite
                    ? courses.find((x) => x.code === c.prerequisite)
                    : null;
                  return (
                    <Collapsible key={c.code}>
                      <div className="border rounded-md">
                        <CollapsibleTrigger asChild>
                          <Button variant="ghost" className="w-full justify-between h-auto p-4">
                            <div className="text-left">
                              <div className="flex items-center gap-2">
                                <Badge variant="outline">{c.code}</Badge>
                                <span>{c.name}</span>
                              </div>
                              <div className="text-xs text-muted-foreground mt-1">
                                {c.englishName} · {c.credits} TC · {c.courseLoad} · {c.department}
                              </div>
                            </div>
                            <ChevronRight className="size-4" />
                          </Button>
                        </CollapsibleTrigger>
                        <CollapsibleContent className="px-4 pb-4 space-y-2">
                          {preqCourse && (
                            <div className="text-sm">
                              <span className="text-muted-foreground">Tiên quyết:</span>{" "}
                              <Badge variant="secondary">{preqCourse.code}</Badge> {preqCourse.name}
                            </div>
                          )}
                          {!preqCourse && c.prerequisite && (
                            <div className="text-sm">
                              <span className="text-muted-foreground">Tiên quyết:</span>{" "}
                              <Badge variant="secondary">{c.prerequisite}</Badge>
                            </div>
                          )}
                          <div className="text-sm text-muted-foreground">Lớp học phần ({openSections.length}):</div>
                          {openSections.length === 0 && <div className="text-sm">Chưa có lớp nào cho môn này trong kỳ hiện tại.</div>}
                          <div className="max-h-60 space-y-1 overflow-y-auto rounded-md">
                            {openSections.map((s, idx) => {
                              return (
                                <div key={`${s.sectionCode}-${idx}`} className="flex items-center justify-between p-2 rounded bg-muted/40 text-sm">
                                  <div>
                                    <Badge variant="outline">{s.sectionCode}</Badge>{" "}
                                    <span>{formatSectionSchedule(s)}</span>
                                  </div>
                                  <span className="tabular-nums">{s.registeredCount}/{s.maxCapacity}</span>
                                </div>
                              );
                            })}
                          </div>
                        </CollapsibleContent>
                      </div>
                    </Collapsible>
                  );
                })}
              </div>
              {meta && <PaginationControls meta={meta} itemLabel="môn học" onPageChange={setPage} />}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
