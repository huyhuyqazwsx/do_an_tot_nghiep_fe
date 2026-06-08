import { useCallback, useEffect, useMemo, useState } from "react";
import { Card, CardContent } from "../../components/ui/card";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "../../components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogTrigger } from "../../components/ui/dialog";
import { Label } from "../../components/ui/label";
import { coursesApi, type CourseItem } from "../../api/coursesApi";
import { Plus, Pencil, Trash2, Search, Loader2, ChevronLeft, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { useDebounce } from "../../hooks/useDebounce";

const PAGE_SIZE = 20;

export function AdminCoursesPage() {
  const [q, setQ] = useState("");
  const [dep, setDep] = useState<string>("all");
  const [page, setPage] = useState(1);
  const [openNew, setOpenNew] = useState(false);
  const [items, setItems] = useState<CourseItem[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [departments, setDepartments] = useState<string[]>([]);

  // Form state
  const [formCode, setFormCode] = useState("");
  const [formName, setFormName] = useState("");
  const [formEnglish, setFormEnglish] = useState("");
  const [formCredits, setFormCredits] = useState(3);
  const [formLoad, setFormLoad] = useState("");
  const [formDept, setFormDept] = useState("");
  const [formPrereq, setFormPrereq] = useState("");

  const debouncedQ = useDebounce(q, 350);

  const fetchCourses = useCallback(() => {
    setLoading(true);
    coursesApi
      .getList({
        q: debouncedQ || undefined,
        department: dep !== "all" ? dep : undefined,
        page,
        limit: PAGE_SIZE,
      })
      .then((res) => {
        setItems(res.data.items);
        setTotal(res.data.meta.total);
        setTotalPages(res.data.meta.totalPages);
        // Collect departments for filter dropdown on first load
        if (departments.length === 0 && dep === "all" && !debouncedQ) {
          setDepartments(
            Array.from(new Set(res.data.items.map((c) => c.department).filter(Boolean))) as string[]
          );
        }
      })
      .catch(() => toast.error("Không thể tải danh sách môn học"))
      .finally(() => setLoading(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedQ, dep, page]);

  useEffect(() => { fetchCourses(); }, [fetchCourses]);
  // Reset to page 1 when filters change
  useEffect(() => { setPage(1); }, [debouncedQ, dep]);

  const handleCreate = async () => {
    try {
      await coursesApi.create({
        code: formCode,
        name: formName,
        englishName: formEnglish || null,
        credits: formCredits,
        courseLoad: formLoad || null,
        department: formDept || null,
        prerequisite: formPrereq || null,
      });
      toast.success(`Đã thêm môn ${formCode}`);
      setOpenNew(false);
      fetchCourses();
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? "Lỗi khi thêm môn học");
    }
  };

  const handleDelete = async (code: string) => {
    try {
      await coursesApi.remove(code);
      toast.success(`Đã xóa môn ${code}`);
      fetchCourses();
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? "Lỗi khi xóa");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-2">
          <h1>Môn học</h1>
          {!loading && <Badge variant="secondary">{total} môn</Badge>}
        </div>
        <Dialog open={openNew} onOpenChange={setOpenNew}>
          <DialogTrigger asChild>
            <Button><Plus className="size-4" /> Thêm môn học</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Thêm môn học mới</DialogTitle>
              <DialogDescription>Khai báo thông tin môn học vào chương trình đào tạo.</DialogDescription>
            </DialogHeader>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2"><Label>Mã môn</Label><Input placeholder="IT3040" value={formCode} onChange={(e) => setFormCode(e.target.value)} /></div>
                <div className="space-y-2"><Label>Số tín chỉ</Label><Input type="number" value={formCredits} onChange={(e) => setFormCredits(+e.target.value)} /></div>
              </div>
              <div className="space-y-2"><Label>Tên môn học</Label><Input placeholder="Cấu trúc dữ liệu và giải thuật" value={formName} onChange={(e) => setFormName(e.target.value)} /></div>
              <div className="space-y-2"><Label>Tên tiếng Anh</Label><Input placeholder="Data Structures and Algorithms" value={formEnglish} onChange={(e) => setFormEnglish(e.target.value)} /></div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2"><Label>Khối lượng</Label><Input placeholder="3(3-1-0-6)" value={formLoad} onChange={(e) => setFormLoad(e.target.value)} /></div>
                <div className="space-y-2"><Label>Khoa/Viện</Label><Input placeholder="CNTT" value={formDept} onChange={(e) => setFormDept(e.target.value)} /></div>
              </div>
              <div className="space-y-2"><Label>Môn tiên quyết</Label><Input placeholder="IT1110" value={formPrereq} onChange={(e) => setFormPrereq(e.target.value)} /></div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setOpenNew(false)}>Hủy</Button>
              <Button onClick={handleCreate}>Lưu</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="flex gap-3 flex-wrap">
        <div className="relative w-72">
          <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Tìm theo mã hoặc tên môn..." className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <Select value={dep} onValueChange={(v) => { setDep(v); }}>
          <SelectTrigger className="w-56"><SelectValue placeholder="Khoa/Viện" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tất cả khoa/viện</SelectItem>
            {departments.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}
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
                  <TableHead>Mã môn</TableHead>
                  <TableHead>Tên môn học</TableHead>
                  <TableHead>Khối lượng</TableHead>
                  <TableHead className="text-right">TC</TableHead>
                  <TableHead>Khoa/Viện</TableHead>
                  <TableHead>Tiên quyết</TableHead>
                  <TableHead className="text-right">Hành động</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.length === 0 ? (
                  <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">Không tìm thấy môn học nào.</TableCell></TableRow>
                ) : items.map((c) => (
                  <TableRow key={c.code}>
                    <TableCell className="font-mono">{c.code}</TableCell>
                    <TableCell>
                      <div>{c.name}</div>
                      <div className="text-xs text-muted-foreground">{c.englishName}</div>
                    </TableCell>
                    <TableCell className="font-mono">{c.courseLoad}</TableCell>
                    <TableCell className="text-right">{c.credits}</TableCell>
                    <TableCell>{c.department}</TableCell>
                    <TableCell className="font-mono">{c.prerequisite ?? <span className="text-muted-foreground">—</span>}</TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="icon"><Pencil className="size-4" /></Button>
                      <Button variant="ghost" size="icon" onClick={() => handleDelete(c.code)}>
                        <Trash2 className="size-4 text-red-600" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Phân trang */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>Trang {page}/{totalPages} · {total} môn</span>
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
