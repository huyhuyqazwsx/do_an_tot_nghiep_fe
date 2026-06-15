import { useEffect, useState } from "react";
import { BookOpen, TrendingUp, Award } from "lucide-react";
import http from "../api/http";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../components/ui/table";
import { Badge } from "../components/ui/badge";

type Grade = {
  id: string;
  semester: string;
  gradeLetter: string | null;
  gradePoint: number | null;
  gradeNumber: number | null;
  course: { code: string; name: string; credits: number };
};

type GradesResponse = {
  grades: Grade[];
};

const LETTER_COLOR: Record<string, string> = {
  "A+": "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400",
  "A":  "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400",
  "B+": "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400",
  "B":  "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400",
  "C+": "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400",
  "C":  "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400",
  "D+": "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400",
  "D":  "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400",
  "F":  "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
};

function groupBySemester(grades: Grade[]) {
  const map = new Map<string, Grade[]>();
  for (const g of grades) {
    if (!map.has(g.semester)) map.set(g.semester, []);
    map.get(g.semester)!.push(g);
  }
  return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
}

function calcCPA(grades: Grade[]) {
  let totalCredits = 0;
  let totalPoints = 0;
  for (const g of grades) {
    if (g.gradePoint != null) {
      const credits = Number(g.course.credits);
      const point = Number(g.gradePoint);
      totalCredits += credits;
      totalPoints += point * credits;
    }
  }
  if (totalCredits === 0) return null;
  return (totalPoints / totalCredits).toFixed(2);
}

export function GradesPage() {
  const [grades, setGrades] = useState<Grade[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    http
      .get<GradesResponse>("/api/grades/me")
      .then((res) => setGrades(res.data.grades))
      .catch(() => setGrades([]))
      .finally(() => setLoading(false));
  }, []);

  const grouped = groupBySemester(grades);
  const cpa = calcCPA(grades);
  const totalCredits = grades.reduce(
    (s, g) => s + (g.gradePoint != null ? g.course.credits : 0),
    0,
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-48 text-muted-foreground">
        Đang tải bảng điểm...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Bảng điểm</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Kết quả học tập theo từng học kỳ
        </p>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-5 flex items-center gap-3">
            <div className="size-10 rounded-lg bg-primary/10 flex items-center justify-center">
              <BookOpen className="size-5 text-primary" />
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Tổng môn học</div>
              <div className="text-2xl font-bold">{grades.length}</div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5 flex items-center gap-3">
            <div className="size-10 rounded-lg bg-blue-500/10 flex items-center justify-center">
              <Award className="size-5 text-blue-500" />
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Tín chỉ tích lũy</div>
              <div className="text-2xl font-bold">{totalCredits}</div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5 flex items-center gap-3">
            <div className="size-10 rounded-lg bg-emerald-500/10 flex items-center justify-center">
              <TrendingUp className="size-5 text-emerald-500" />
            </div>
            <div>
              <div className="text-xs text-muted-foreground">CPA tích lũy</div>
              <div className="text-2xl font-bold">{cpa ?? "—"}</div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* No data */}
      {grades.length === 0 && (
        <div className="text-center py-16 text-muted-foreground">
          <BookOpen className="size-10 mx-auto mb-3 opacity-40" />
          <p>Chưa có dữ liệu điểm</p>
        </div>
      )}

      {/* Grouped by semester */}
      {grouped.map(([semester, semGrades]) => {
        const semCPA = calcCPA(semGrades);
        const semCredits = semGrades.reduce(
          (s, g) => s + (g.gradePoint != null ? g.course.credits : 0),
          0,
        );
        return (
          <Card key={semester}>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">
                  Học kỳ {semester}
                </CardTitle>
                <div className="flex gap-4 text-sm text-muted-foreground">
                  <span>{semCredits} TC</span>
                  {semCPA && <span>CPA: <strong className="text-foreground">{semCPA}</strong></span>}
                </div>
              </div>
            </CardHeader>
            <CardContent className="pt-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Mã môn</TableHead>
                    <TableHead>Tên môn học</TableHead>
                    <TableHead className="text-center">TC</TableHead>
                    <TableHead className="text-center">Điểm số</TableHead>
                    <TableHead className="text-center">Điểm chữ</TableHead>
                    <TableHead className="text-center">Điểm hệ 4</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {semGrades.map((g) => (
                    <TableRow key={g.id}>
                      <TableCell className="font-mono text-sm">{g.course.code}</TableCell>
                      <TableCell>{g.course.name}</TableCell>
                      <TableCell className="text-center">{g.course.credits}</TableCell>
                      <TableCell className="text-center">
                        {g.gradeNumber != null ? Number(g.gradeNumber).toFixed(1) : "—"}
                      </TableCell>
                      <TableCell className="text-center">
                        {g.gradeLetter ? (
                          <Badge
                            className={LETTER_COLOR[g.gradeLetter] ?? ""}
                            variant="outline"
                          >
                            {g.gradeLetter}
                          </Badge>
                        ) : "—"}
                      </TableCell>
                      <TableCell className="text-center">
                        {g.gradePoint != null ? Number(g.gradePoint).toFixed(1) : "—"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
