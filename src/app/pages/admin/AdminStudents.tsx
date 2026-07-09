import { useCallback, useEffect, useRef, useState } from "react";
import { ConfirmDialog } from "../../components/ui/confirm-dialog";
import { Card, CardContent } from "../../components/ui/card";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../components/ui/select";
import { Avatar, AvatarFallback } from "../../components/ui/avatar";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "../../components/ui/dialog";
import { Label } from "../../components/ui/label";
import { Switch } from "../../components/ui/switch";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "../../components/ui/table";
import { usersApi, type UserItem } from "../../api/usersApi";
import { Plus, Upload, Search, Eye, Pencil, Loader2, ChevronLeft, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { useDebounce } from "../../hooks/useDebounce";

const PAGE_SIZE = 20;
type StudentForm = {
  studentCode: string;
  name: string;
  email: string;
  password: string;
  role: "STUDENT" | "ADMIN";
  courseYear: string;
  department: string;
  isActive: boolean;
};

const emptyStudentForm: StudentForm = {
  studentCode: "",
  name: "",
  email: "",
  password: "1",
  role: "STUDENT",
  courseYear: "2022",
  department: "CNTT",
  isActive: true,
};

function StudentDialog({
  open,
  user,
  onOpenChange,
  onSaved,
}: {
  open: boolean;
  user: UserItem | null;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState<StudentForm>(emptyStudentForm);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(user ? {
      studentCode: user.studentCode,
      name: user.name,
      email: user.email,
      password: "",
      role: user.role,
      courseYear: user.courseYear?.toString() ?? "",
      department: user.department ?? "",
      isActive: user.isActive,
    } : emptyStudentForm);
  }, [open, user]);

  const handleSave = async () => {
    if (!form.studentCode.trim() || !form.name.trim() || !form.email.trim()) {
      toast.error("Vui lòng nhập MSSV, họ tên và email");
      return;
    }
    if (!user && !form.password.trim()) {
      toast.error("Vui lòng nhập mật khẩu");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        studentCode: form.studentCode.trim(),
        name: form.name.trim(),
        email: form.email.trim(),
        ...(form.password.trim() ? { password: form.password.trim() } : {}),
        role: form.role,
        courseYear: form.courseYear ? Number(form.courseYear) : undefined,
        department: form.department.trim() || undefined,
        isActive: form.isActive,
      };
      if (user) {
        await usersApi.update(user.studentCode, payload);
        toast.success("Đã cập nhật sinh viên");
      } else {
        await usersApi.create(payload);
        toast.success("Đã thêm sinh viên");
      }
      onSaved();
      onOpenChange(false);
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? "Lưu sinh viên thất bại");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{user ? "Sửa sinh viên" : "Thêm sinh viên"}</DialogTitle>
        </DialogHeader>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-2">
            <Label>MSSV</Label>
            <Input value={form.studentCode} disabled={!!user} onChange={(e) => setForm({ ...form, studentCode: e.target.value })} />
          </div>
          <div className="space-y-2">
            <Label>Họ tên</Label>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label>Email</Label>
            <Input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <div className="space-y-2">
            <Label>{user ? "Mật khẩu mới" : "Mật khẩu"}</Label>
            <Input type="password" value={form.password} placeholder={user ? "Để trống nếu không đổi" : "1"} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </div>
          <div className="space-y-2">
            <Label>Vai trò</Label>
            <Select value={form.role} onValueChange={(v) => setForm({ ...form, role: v as "STUDENT" | "ADMIN" })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="STUDENT">STUDENT</SelectItem>
                <SelectItem value="ADMIN">ADMIN</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Khóa</Label>
            <Input type="number" value={form.courseYear} onChange={(e) => setForm({ ...form, courseYear: e.target.value })} />
          </div>
          <div className="space-y-2">
            <Label>Ngành</Label>
            <Input value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} />
          </div>
          <div className="sm:col-span-2 flex items-center justify-between rounded-md border p-3">
            <Label>Đang hoạt động</Label>
            <Switch checked={form.isActive} onCheckedChange={(v) => setForm({ ...form, isActive: v })} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Hủy</Button>
          <Button onClick={handleSave} disabled={saving}>{saving && <Loader2 className="size-4 animate-spin" />} Lưu</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function AdminStudentsPage() {
  const [q, setQ] = useState("");
  const [dep, setDep] = useState("all");
  const [isActive, setIsActive] = useState<string>("all");
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<UserItem[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<UserItem | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<UserItem | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const debouncedQ = useDebounce(q, 350);

  const fetch = useCallback(() => {
    setLoading(true);
    usersApi
      .getList({
        q: debouncedQ || undefined,
        department: dep !== "all" ? dep : undefined,
        isActive: isActive !== "all" ? isActive === "true" : undefined,
        role: "STUDENT",
        page,
        limit: PAGE_SIZE,
      })
      .then((res) => {
        setItems(res.data.items);
        setTotal(res.data.meta.total);
        setTotalPages(res.data.meta.totalPages);
      })
      .catch(() => toast.error("Không thể tải danh sách sinh viên"))
      .finally(() => setLoading(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedQ, dep, isActive, page]);

  useEffect(() => { fetch(); }, [fetch]);
  useEffect(() => { setPage(1); }, [debouncedQ, dep, isActive]);

  const openCreate = () => {
    setEditing(null);
    setDialogOpen(true);
  };

  const openEdit = (user: UserItem) => {
    setEditing(user);
    setDialogOpen(true);
  };

  const handleDeleteClick = (user: UserItem) => {
    setConfirmDelete(user);
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    try {
      await usersApi.remove(confirmDelete.studentCode);
      toast.success("Đã xóa sinh viên");
      fetch();
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? "Xóa sinh viên thất bại");
    } finally {
      setConfirmDelete(null);
    }
  };

  const handleImport = async (file?: File) => {
    if (!file) return;
    try {
      const res = await usersApi.importCsv(file);
      toast.success(
        `Import xong: thêm ${res.data.inserted}, trùng file ${res.data.skippedDuplicateRows}, đã tồn tại ${res.data.skippedExisting}`,
      );
      fetch();
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? "Import CSV thất bại");
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-2">
          <h1>Sinh viên</h1>
          {!loading && <Badge variant="secondary">{total} sinh viên</Badge>}
        </div>
        <div className="flex items-center gap-2">
          <input ref={fileInputRef} type="file" accept=".csv" className="hidden" onChange={(e) => handleImport(e.target.files?.[0])} />
          <Button variant="outline" onClick={() => fileInputRef.current?.click()}><Upload className="size-4" /> Import CSV</Button>
          <Button onClick={openCreate}><Plus className="size-4" /> Thêm sinh viên</Button>
        </div>
      </div>

      <div className="flex gap-3 flex-wrap">
        <div className="relative w-72">
          <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Tìm MSSV, họ tên, email..." className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <Select value={dep} onValueChange={setDep}>
          <SelectTrigger className="w-48"><SelectValue placeholder="Tất cả ngành" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tất cả ngành</SelectItem>
            <SelectItem value="CNTT">CNTT</SelectItem>
            <SelectItem value="Kỹ thuật máy tính">Kỹ thuật máy tính</SelectItem>
            <SelectItem value="Hệ thống thông tin">Hệ thống thông tin</SelectItem>
          </SelectContent>
        </Select>
        <Select value={isActive} onValueChange={setIsActive}>
          <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tất cả trạng thái</SelectItem>
            <SelectItem value="true">Đang học</SelectItem>
            <SelectItem value="false">Không hoạt động</SelectItem>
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
                  <TableHead>Vai trò</TableHead>
                  <TableHead>Khóa</TableHead>
                  <TableHead>Ngành</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead className="text-right">Hành động</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.length === 0 ? (
                  <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">Không tìm thấy sinh viên nào.</TableCell></TableRow>
                ) : items.map((u) => (
                  <TableRow key={u.id}>
                    <TableCell className="font-mono">{u.studentCode}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Avatar className="size-8"><AvatarFallback>{u.name.split(" ").slice(-1)[0]?.[0] ?? "U"}</AvatarFallback></Avatar>
                        <div>
                          <div>{u.name}</div>
                          <div className="text-xs text-muted-foreground">{u.email}</div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell><Badge variant="outline">{u.role}</Badge></TableCell>
                    <TableCell>{u.courseYear ? `K${u.courseYear - 1955}` : "—"}</TableCell>
                    <TableCell>{u.department ?? "—"}</TableCell>
                    <TableCell>
                      <Badge variant={u.isActive ? "default" : "secondary"}>
                        {u.isActive ? "Đang học" : "Không hoạt động"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="icon"><Eye className="size-4" /></Button>
                      <Button variant="ghost" size="icon" onClick={() => openEdit(u)}><Pencil className="size-4" /></Button>
                      <Button variant="ghost" size="icon" onClick={() => handleDeleteClick(u)}>×</Button>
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
      <StudentDialog open={dialogOpen} user={editing} onOpenChange={setDialogOpen} onSaved={fetch} />

      <ConfirmDialog
        open={!!confirmDelete}
        onOpenChange={(open) => !open && setConfirmDelete(null)}
        title="Xác nhận xóa"
        description={`Bạn có chắc chắn muốn xóa sinh viên ${confirmDelete?.studentCode}?`}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
