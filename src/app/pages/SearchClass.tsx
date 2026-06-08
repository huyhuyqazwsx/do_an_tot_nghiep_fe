import { useState, useEffect, type FormEvent } from "react";
import { Search, Loader2 } from "lucide-react";
import {
  classSectionsApi,
  type ClassSectionItem,
} from "../api/classSectionsApi";
import { useCurrentSemester } from "../lib/semesterStore";
import {
  Card,
  CardContent,
  CardHeader,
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
import type { PaginationMeta } from "../components/PaginationControls";

const kipMap: Record<string, string> = {
  MORNING: "Sáng",
  AFTERNOON: "Chiều",
  EVENING: "Tối",
};

export function SearchClassPage() {
  const { semester, loading: semesterLoading } = useCurrentSemester();
  const [sectionCode, setSectionCode] = useState("");
  const [lookupCode, setLookupCode] = useState("");
  const [sections, setSections] = useState<ClassSectionItem[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    if (!lookupCode || !semester) {
      setSections([]);
      setMeta(null);
      setLoading(false);
      return () => {
        cancelled = true;
      };
    }
    setLoading(true);
    classSectionsApi
      .lookupByCode(semester, lookupCode)
      .then((res) => {
        if (cancelled) return;
        setSections(res.data.items);
        setMeta(res.data.meta);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [lookupCode, semester]);

  const submitLookup = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!semester) return;
    setLookupCode(sectionCode.trim());
  };

  return (
    <div className="space-y-6">
      <div>
        <h1>Tra cứu mã lớp</h1>
        <p className="text-muted-foreground">
          Nhập chính xác mã lớp học phần{semester ? ` · Kỳ ${semester}` : ""}
        </p>
      </div>

      <Card>
        <CardHeader>
          <form onSubmit={submitLookup} className="flex gap-2">
            <div className="relative flex-1">
              <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Nhập chính xác mã lớp"
                value={sectionCode}
                onChange={(e) => setSectionCode(e.target.value)}
                className="pl-9"
              />
            </div>
            <Button type="submit" disabled={!semester}>
              Xem lớp
            </Button>
          </form>
          <CardDescription>
            {semesterLoading
              ? "Đang tải kỳ học..."
              : meta
                ? `${meta.total} kết quả`
                : semester
                  ? `Kỳ ${semester}`
                  : "Chưa tải được kỳ học hiện tại"}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="size-6 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <>
              <div className="max-h-[calc(100vh-300px)] min-h-[320px] overflow-y-auto rounded-md border">
                <Table>
                  <TableHeader className="sticky top-0 z-10 bg-background">
                    <TableRow>
                      <TableHead>Mã lớp</TableHead>
                      <TableHead>Môn học</TableHead>
                      <TableHead>Lịch học</TableHead>
                      <TableHead>Phòng</TableHead>
                      <TableHead>Tuần</TableHead>
                      <TableHead>Loại</TableHead>
                      <TableHead>Đặt mở</TableHead>
                      <TableHead className="text-right">Slot</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {sections.map((s, idx) => {
                      const kip =
                        kipMap[s.timeOfDay ?? ""] ?? s.timeOfDay ?? "";
                      return (
                        <TableRow key={`${s.sectionCode}-${idx}`}>
                          <TableCell>
                            <div>{s.sectionCode}</div>
                            {s.linkedSectionCode && (
                              <div className="text-xs text-muted-foreground">
                                Kèm: {s.linkedSectionCode}
                              </div>
                            )}
                          </TableCell>
                          <TableCell>
                            <div>{s.course.name}</div>
                            <div className="text-xs text-muted-foreground">
                              {s.course.code}
                            </div>
                          </TableCell>
                          <TableCell className="text-sm">
                            Thứ {s.dayOfWeek ?? "?"} · {kip}
                            <div className="text-xs text-muted-foreground">
                              Tiết {s.startPeriod ?? "?"}–{s.endPeriod ?? "?"} (
                              {s.timeRange})
                            </div>
                          </TableCell>
                          <TableCell>{s.room}</TableCell>
                          <TableCell className="text-sm">
                            {s.weekRange}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline">{s.sectionType}</Badge>
                          </TableCell>
                          <TableCell>
                            <Badge variant="secondary">{s.openingGroup}</Badge>
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {s.registeredCount}/{s.maxCapacity}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
