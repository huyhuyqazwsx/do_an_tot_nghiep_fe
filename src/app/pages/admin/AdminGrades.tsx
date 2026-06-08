import { useCallback, useEffect, useState } from "react";
import { Card, CardContent } from "../../components/ui/card";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../../components/ui/dialog";
import { Label } from "../../components/ui/label";
import { Avatar, AvatarFallback } from "../../components/ui/avatar";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "../../components/ui/table";
import { usersApi, type UserItem } from "../../api/usersApi";
import { gradesApi, type StudentGradesResponse } from "../../api/gradesApi";
import { coursesApi } from "../../api/coursesApi";
import { useCurrentSemester } from "../../lib/semesterStore";
import { Search, ArrowLeft, Trash2, Loader2, ChevronLeft, ChevronRight, Plus, Pencil } from "lucide-react";
import { toast } from "sonner";
import { useDebounce } from "../../hooks/useDebounce";

type StudentGradeRow = StudentGradesResponse["grades"][number];
type GradeLetter = "A_PLUS" | "A" | "B_PLUS" | "B" | "C_PLUS" | "C" | "D_PLUS" | "D" | "F";

const gradeScale: Record<GradeLetter, { label: string; point: number }> = {
  A_PLUS: { label: "A+", point: 4.0 },
  A: { label: "A", point: 4.0 },
  B_PLUS: { label: "B+", point: 3.5 },
  B: { label: "B", point: 3.0 },
  C_PLUS: { label: "C+", point: 2.5 },
  C: { label: "C", point: 2.0 },
  D_PLUS: { label: "D+", point: 1.5 },
  D: { label: "D", point: 1.0 },
  F: { label: "F", point: 0 },
};

const gradeLetters = Object.keys(gradeScale) as GradeLetter[];

function letterFromNumber(score: number): GradeLetter {
  if (score >= 9.5) return "A_PLUS";
  if (score >= 8.5) return "A";
  if (score >= 8.0) return "B_PLUS";
  if (score >= 7.0) return "B";
  if (score >= 6.5) return "C_PLUS";
  if (score >= 5.5) return "C";
  if (score >= 5.0) return "D_PLUS";
  if (score >= 4.0) return "D";
  return "F";
}

function displayGradeLetter(letter: string) {
  return gradeScale[letter as GradeLetter]?.label ?? letter.replace("_PLUS", "+");
}

function StudentGradesDetail({ studentCode, onBack }: { studentCode: string; onBack: () => void }) {
  const { semester } = useCurrentSemester();
  const [data, setData] = useState<StudentGradesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingGrade, setEditingGrade] = useState<StudentGradeRow | null>(null);
  const [courseCode, setCourseCode] = useState("");
  const [formSemester, setFormSemester] = useState(semester ?? "");
  const [gradeNumber, setGradeNumber] = useState("");
  const [gradeLetter, setGradeLetter] = useState<GradeLetter>("A");

  const fetchGrades = useCallback(() => {
    setLoading(true);
    gradesApi
      .getByStudent(studentCode)
      .then((res) => setData(res.data))
      .catch(() => toast.error("Không thể tải bảng điểm"))
      .finally(() => setLoading(false));
  }, [studentCode]);

  useEffect(() => {
    fetchGrades();
  }, [fetchGrades]);

  useEffect(() => {
    if (!dialogOpen && semester) setFormSemester(semester);
  }, [dialogOpen, semester]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="size-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" size="icon" onClick={onBack}><ArrowLeft className="size-4" /></Button>
        <p className="text-muted-foreground">Không tìm thấy sinh viên.</p>
      </div>
    );
  }

  const { user, grades } = data;

  const weightedGpa = grades.reduce(
    (acc, g) => ({
      points: acc.points + (g.gradePoint ?? 0) * g.course.credits,
      credits: acc.credits + g.course.credits,
    }),
    { points: 0, credits: 0 },
  );
  const gpa = weightedGpa.credits > 0 ? (weightedGpa.points / weightedGpa.credits).toFixed(2) : "—";

  const resetForm = () => {
    setEditingGrade(null);
    setCourseCode("");
    setFormSemester(semester ?? "");
    setGradeNumber("");
    setGradeLetter("A");
  };

  const openCreate = () => {
    resetForm();
    setDialogOpen(true);
  };

  const openEdit = (grade: StudentGradeRow) => {
    setEditingGrade(grade);
    setCourseCode(grade.course.code);
    setFormSemester(grade.semester);
    setGradeNumber(grade.gradeNumber !== null ? String(Number(grade.gradeNumber).toFixed(1)) : "");
    setGradeLetter((grade.gradeLetter as GradeLetter) || "A");
    setDialogOpen(true);
  };

  const handleGradeNumberChange = (value: string) => {
    setGradeNumber(value);
    const parsed = Number(value);
    if (!Number.isNaN(parsed) && parsed >= 0 && parsed <= 10) {
      setGradeLetter(letterFromNumber(parsed));
    }
  };

  const handleSave = async () => {
    const trimmedCourseCode = courseCode.trim();
    const trimmedSemester = formSemester.trim();
    const parsedGradeNumber = gradeNumber.trim() === "" ? undefined : Number(gradeNumber);

    if (!editingGrade && !trimmedCourseCode) {
      toast.error("Nhập mã môn cần thêm điểm");
      return;
    }

    if (!trimmedSemester) {
      toast.error("Nhập học kỳ");
      return;
    }

    if (parsedGradeNumber !== undefined && (Number.isNaN(parsedGradeNumber) || parsedGradeNumber < 0 || parsedGradeNumber > 10)) {
      toast.error("Điểm số phải nằm trong khoảng 0-10");
      return;
    }

    const gradePoint = gradeScale[gradeLetter].point;
    setSaving(true);
    try {
      if (editingGrade) {
        await gradesApi.update(editingGrade.id, {
          gradeLetter,
          gradePoint,
          ...(parsedGradeNumber !== undefined ? { gradeNumber: parsedGradeNumber } : {}),
        });
        toast.success("Đã cập nhật điểm");
      } else {
        const course = await coursesApi.getByCode(trimmedCourseCode);
        await gradesApi.create({
          userId: user.id,
          courseId: course.data.id,
          semester: trimmedSemester,
          gradeLetter,
          gradePoint,
          ...(parsedGradeNumber !== undefined ? { gradeNumber: parsedGradeNumber } : {}),
        });
        toast.success("Đã thêm điểm");
      }
      setDialogOpen(false);
      resetForm();
      fetchGrades();
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? "Không thể lưu điểm");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (gradeId: string) => {
    try {
      await gradesApi.remove(gradeId);
      setData((prev) =>
        prev ? { ...prev, grades: prev.grades.filter((g) => g.id !== gradeId) } : prev,
      );
      toast.success("Đã xóa bản ghi điểm");
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? "Lỗi xóa");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={onBack}><ArrowLeft className="size-4" /></Button>
        <h1>Bảng điểm sinh viên</h1>
        <Button className="ml-auto gap-1.5" onClick={openCreate}>
          <Plus className="size-4" />
          Thêm điểm
        </Button>
      </div>

      <Card>
        <CardContent className="p-5 flex items-center gap-4">
          <Avatar className="size-12"><AvatarFallback>{user.name.split(" ").slice(-1)[0]?.[0] ?? "U"}</AvatarFallback></Avatar>
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <span>{user.name}</span>
              <Badge variant="outline" className="font-mono">{user.studentCode}</Badge>
              {user.courseYear && <Badge variant="secondary">K{user.courseYear - 1955}</Badge>}
            </div>
            <div className="text-sm text-muted-foreground">{user.department} · {user.email}</div>
          </div>
          <div className="text-right">
            <div className="text-sm text-muted-foreground">GPA</div>
            <div>{gpa}</div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Mã môn</TableHead>
                <TableHead>Tên môn</TableHead>
                <TableHead className="text-right">TC</TableHead>
                <TableHead>HK</TableHead>
                <TableHead>Điểm số</TableHead>
                <TableHead>Điểm chữ</TableHead>
                <TableHead className="text-right">GPA</TableHead>
                <TableHead className="text-right">Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {grades.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                    Chưa có bản ghi điểm.
                  </TableCell>
                </TableRow>
              ) : (
                grades.map((g) => (
                  <TableRow key={g.id}>
                    <TableCell className="font-mono">{g.course.code}</TableCell>
                    <TableCell>{g.course.name}</TableCell>
                    <TableCell className="text-right">{g.course.credits}</TableCell>
                    <TableCell>{g.semester}</TableCell>
                    <TableCell>
                      {g.gradeNumber !== null ? (
                        <span className={g.gradeNumber < 5 ? "text-red-600" : g.gradeNumber >= 8 ? "text-emerald-600" : ""}>
                          {Number(g.gradeNumber).toFixed(1)}
                        </span>
                      ) : "—"}
                    </TableCell>
                    <TableCell><Badge variant="outline">{displayGradeLetter(g.gradeLetter)}</Badge></TableCell>
                    <TableCell className="text-right">{g.gradePoint !== null ? Number(g.gradePoint).toFixed(1) : "—"}</TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="icon" onClick={() => openEdit(g)}>
                        <Pencil className="size-4" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => handleDelete(g.id)}>
                        <Trash2 className="size-4 text-red-600" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={(open) => {
        setDialogOpen(open);
        if (!open) resetForm();
      }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingGrade ? "Sửa điểm" : "Thêm điểm"}</DialogTitle>
            <DialogDescription>
              {editingGrade
                ? "Cập nhật điểm số và điểm chữ của bản ghi đã chọn."
                : "Nhập mã môn để thêm một bản ghi điểm cho sinh viên này."}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Mã môn</Label>
                <Input
                  value={courseCode}
                  onChange={(e) => setCourseCode(e.target.value)}
                  placeholder="IT4210"
                  disabled={!!editingGrade}
                />
              </div>
              <div className="space-y-2">
                <Label>Học kỳ</Label>
                <Input
                  value={formSemester}
                  onChange={(e) => setFormSemester(e.target.value)}
                  placeholder="20242"
                  disabled={!!editingGrade}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Điểm số</Label>
                <Input
                  type="number"
                  min={0}
                  max={10}
                  step={0.1}
                  value={gradeNumber}
                  onChange={(e) => handleGradeNumberChange(e.target.value)}
                  placeholder="8.5"
                />
              </div>
              <div className="space-y-2">
                <Label>Điểm chữ</Label>
                <Select value={gradeLetter} onValueChange={(value) => setGradeLetter(value as GradeLetter)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {gradeLetters.map((letter) => (
                      <SelectItem key={letter} value={letter}>
                        {displayGradeLetter(letter)} · {gradeScale[letter].point.toFixed(1)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="rounded-md border bg-muted/30 px-3 py-2 text-sm text-muted-foreground">
              GPA quy đổi: <span className="font-medium text-foreground">{gradeScale[gradeLetter].point.toFixed(1)}</span>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={saving}>Hủy</Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="size-4 animate-spin" />}
              Lưu
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function StudentList({ onSelect }: { onSelect: (code: string) => void }) {
  const [q, setQ] = useState("");
  const [dep, setDep] = useState("all");
  const [page, setPage] = useState(1);
  const [users, setUsers] = useState<UserItem[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);

  const debouncedQ = useDebounce(q, 350);

  const fetch = useCallback(() => {
    setLoading(true);
    usersApi
      .getList({
        q: debouncedQ || undefined,
        department: dep !== "all" ? dep : undefined,
        role: "STUDENT",
        page,
        limit: 20,
      })
      .then((res) => {
        setUsers(res.data.items);
        setTotal(res.data.meta.total);
        setTotalPages(res.data.meta.totalPages);
      })
      .catch(() => toast.error("Không thể tải danh sách sinh viên"))
      .finally(() => setLoading(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedQ, dep, page]);

  useEffect(() => { fetch(); }, [fetch]);
  useEffect(() => { setPage(1); }, [debouncedQ, dep]);

  return (
    <div className="space-y-5">
      <h1>Quản lý điểm</h1>

      <div className="flex gap-3 flex-wrap">
        <div className="relative w-72">
          <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Tìm MSSV hoặc họ tên..." className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <Select value={dep} onValueChange={setDep}>
          <SelectTrigger className="w-56"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tất cả ngành</SelectItem>
            <SelectItem value="CNTT">CNTT</SelectItem>
            <SelectItem value="Kỹ thuật máy tính">Kỹ thuật máy tính</SelectItem>
            <SelectItem value="Hệ thống thông tin">Hệ thống thông tin</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="size-6 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>MSSV</TableHead>
                  <TableHead>Sinh viên</TableHead>
                  <TableHead>Khóa</TableHead>
                  <TableHead>Ngành</TableHead>
                  <TableHead>Trạng thái</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.length === 0 ? (
                  <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">Không tìm thấy sinh viên nào.</TableCell></TableRow>
                ) : users.map((s) => (
                  <TableRow key={s.id} className="cursor-pointer hover:bg-muted/50" onClick={() => onSelect(s.studentCode)}>
                    <TableCell className="font-mono">{s.studentCode}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Avatar className="size-8"><AvatarFallback>{s.name.split(" ").slice(-1)[0]?.[0] ?? "U"}</AvatarFallback></Avatar>
                        <div>
                          <div>{s.name}</div>
                          <div className="text-xs text-muted-foreground">{s.email}</div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>{s.courseYear ? `K${s.courseYear - 1955}` : "—"}</TableCell>
                    <TableCell>{s.department ?? "—"}</TableCell>
                    <TableCell>
                      <Badge variant={s.isActive ? "default" : "secondary"}>
                        {s.isActive ? "Đang học" : "Không hoạt động"}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>Trang {page}/{totalPages} · {total} sinh viên</span>
          <div className="flex gap-2">
            <Button variant="outline" size="icon" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              <ChevronLeft className="size-4" />
            </Button>
            <Button variant="outline" size="icon" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

export function AdminGradesPage() {
  const [selected, setSelected] = useState<string | null>(null);
  return selected
    ? <StudentGradesDetail studentCode={selected} onBack={() => setSelected(null)} />
    : <StudentList onSelect={setSelected} />;
}
