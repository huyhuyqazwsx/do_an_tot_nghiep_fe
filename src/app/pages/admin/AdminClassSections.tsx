import { useCallback, useEffect, useRef, useState } from "react";
import { ConfirmDialog } from "../../components/ui/confirm-dialog";
import { Card, CardContent } from "../../components/ui/card";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../components/ui/select";
import { Checkbox } from "../../components/ui/checkbox";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "../../components/ui/dialog";
import { Label } from "../../components/ui/label";
import { Switch } from "../../components/ui/switch";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "../../components/ui/table";
import { Progress } from "../../components/ui/progress";
import { classSectionsApi, type ClassSectionItem, type ClassSectionPayload } from "../../api/classSectionsApi";
import { settingsApi } from "../../api/settingsApi";
import { Plus, Search, X, Loader2, ChevronLeft, ChevronRight, Upload, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useDebounce } from "../../hooks/useDebounce";

const PAGE_SIZE = 50;
const kipMap: Record<string, string> = { MORNING: "Sáng", AFTERNOON: "Chiều", EVENING: "Tối" };

const STATUS_LABELS: Record<string, string> = {
  ADJUSTING_REGISTRATION: "Điều chỉnh ĐK",
  REGISTRATION_CLOSED: "Kết thúc ĐK",
  CANCELLED: "Huỷ lớp",
  SCHEDULING: "Đang xếp TKB",
  OPEN_FOR_REGISTRATION: "Đăng ký",
};

const STATUS_BADGE: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  ADJUSTING_REGISTRATION: "default",
  SCHEDULING: "outline",
  REGISTRATION_CLOSED: "secondary",
  CANCELLED: "destructive",
  OPEN_FOR_REGISTRATION: "default",
};

const emptyClassForm: ClassSectionPayload = {
  sectionCode: "",
  courseCode: "",
  semester: "",
  linkedSectionCode: "",
  dayOfWeek: undefined,
  timeOfDay: undefined,
  startPeriod: undefined,
  endPeriod: undefined,
  timeRange: "",
  weekRange: "",
  room: "",
  sectionType: "LT_BT",
  openingGroup: "MAIN",
  sectionStatus: "ADJUSTING_REGISTRATION",
  requiresLab: false,
  maxCapacity: 80,
  registeredCount: 0,
};

const defaultScheduleFields: Partial<ClassSectionPayload> = {
  dayOfWeek: 2,
  timeOfDay: "MORNING",
  startPeriod: 1,
  endPeriod: 3,
  timeRange: "0645-0910",
  weekRange: "1-16",
  room: "",
};

const hasScheduleData = (item: ClassSectionItem | ClassSectionPayload) =>
  item.dayOfWeek !== null && item.dayOfWeek !== undefined &&
  item.startPeriod !== null && item.startPeriod !== undefined &&
  item.endPeriod !== null && item.endPeriod !== undefined &&
  !!item.timeRange;

function ClassSectionDialog({
  open,
  item,
  defaultSemester,
  onOpenChange,
  onSaved,
}: {
  open: boolean;
  item: ClassSectionItem | null;
  defaultSemester: string;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState<ClassSectionPayload>(emptyClassForm);
  const [hasSchedule, setHasSchedule] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    const nextForm = item ? {
      sectionCode: item.sectionCode,
      linkedSectionCode: item.linkedSectionCode ?? undefined,
      courseCode: item.course.code,
      semester: item.semester,
      dayOfWeek: item.dayOfWeek ?? undefined,
      timeOfDay: item.timeOfDay ?? undefined,
      startPeriod: item.startPeriod ?? undefined,
      endPeriod: item.endPeriod ?? undefined,
      timeRange: item.timeRange ?? undefined,
      weekRange: item.weekRange ?? undefined,
      room: item.room ?? undefined,
      sectionType: item.sectionType ?? undefined,
      openingGroup: item.openingGroup ?? undefined,
      sectionStatus: item.sectionStatus ?? undefined,
      requiresLab: item.requiresLab,
      maxCapacity: item.maxCapacity,
      registeredCount: item.registeredCount,
    } : { ...emptyClassForm, semester: defaultSemester || emptyClassForm.semester };
    setForm(nextForm);
    setHasSchedule(item ? hasScheduleData(nextForm) : false);
  }, [defaultSemester, item, open]);

  const patch = (data: Partial<ClassSectionPayload>) => setForm((prev) => ({ ...prev, ...data }));

  const toggleSchedule = (checked: boolean) => {
    setHasSchedule(checked);
    if (checked) {
      setForm((prev) => ({ ...prev, ...defaultScheduleFields }));
      return;
    }

    setForm((prev) => ({
      ...prev,
      dayOfWeek: undefined,
      timeOfDay: undefined,
      startPeriod: undefined,
      endPeriod: undefined,
      timeRange: "",
      weekRange: "",
      room: "",
    }));
  };

  const normalize = (): ClassSectionPayload => {
    const base: ClassSectionPayload = {
      sectionCode: form.sectionCode.trim(),
      courseCode: form.courseCode.trim(),
      semester: form.semester.trim(),
      linkedSectionCode: form.linkedSectionCode?.trim() || undefined,
      sectionType: form.sectionType?.trim() || undefined,
      openingGroup: form.openingGroup?.trim() || undefined,
      sectionStatus: form.sectionStatus?.trim() || undefined,
      requiresLab: form.requiresLab,
      maxCapacity: form.maxCapacity,
      registeredCount: form.registeredCount,
    };

    if (!hasSchedule) return base;

    return {
      ...base,
      dayOfWeek: form.dayOfWeek,
      timeOfDay: form.timeOfDay,
      startPeriod: form.startPeriod,
      endPeriod: form.endPeriod,
      timeRange: form.timeRange?.trim() || undefined,
      weekRange: form.weekRange?.trim() || undefined,
      room: form.room?.trim() || undefined,
    };
  };

  const handleSave = async () => {
    const payload = normalize();
    if (!payload.sectionCode || !payload.courseCode || !payload.semester) {
      toast.error("Vui lòng nhập mã lớp, mã môn và kỳ học");
      return;
    }
    if (
      hasSchedule &&
      (!payload.dayOfWeek || !payload.startPeriod || !payload.endPeriod || !payload.timeRange)
    ) {
      toast.error("Nếu bật lịch học, vui lòng nhập đủ thứ, tiết bắt đầu, tiết kết thúc và khung giờ");
      return;
    }
    setSaving(true);
    try {
      if (item) {
        await classSectionsApi.update(item.id, payload);
        toast.success("Đã cập nhật lớp học phần");
      } else {
        await classSectionsApi.create(payload);
        toast.success("Đã mở lớp học phần");
      }
      onSaved();
      onOpenChange(false);
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? "Lưu lớp học phần thất bại");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>{item ? "Sửa lớp học phần" : "Mở lớp mới"}</DialogTitle>
        </DialogHeader>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div className="space-y-2">
            <Label>Mã lớp</Label>
            <Input value={form.sectionCode} onChange={(e) => patch({ sectionCode: e.target.value })} />
          </div>
          <div className="space-y-2">
            <Label>Mã lớp kèm</Label>
            <Input placeholder="Nếu có" value={form.linkedSectionCode ?? ""} onChange={(e) => patch({ linkedSectionCode: e.target.value })} />
          </div>
          <div className="space-y-2">
            <Label>Mã môn</Label>
            <Input value={form.courseCode} onChange={(e) => patch({ courseCode: e.target.value })} />
          </div>
          <div className="space-y-2">
            <Label>Kỳ học</Label>
            <Input value={form.semester} onChange={(e) => patch({ semester: e.target.value })} />
          </div>
          <div className="sm:col-span-4 flex items-center justify-between rounded-md border p-3">
            <div>
              <Label>Có lịch học</Label>
              <div className="text-xs text-muted-foreground">Tắt nếu lớp chưa có thời khóa biểu.</div>
            </div>
            <Switch checked={hasSchedule} onCheckedChange={toggleSchedule} />
          </div>
          {hasSchedule && (
            <>
              <div className="space-y-2">
                <Label>Thứ</Label>
                <Input type="number" value={form.dayOfWeek ?? ""} onChange={(e) => patch({ dayOfWeek: e.target.value ? Number(e.target.value) : undefined })} />
              </div>
              <div className="space-y-2">
                <Label>Buổi</Label>
                <Select value={form.timeOfDay ?? "MORNING"} onValueChange={(v) => patch({ timeOfDay: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="MORNING">Sáng</SelectItem>
                    <SelectItem value="AFTERNOON">Chiều</SelectItem>
                    <SelectItem value="EVENING">Tối</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Tiết bắt đầu</Label>
                <Input type="number" value={form.startPeriod ?? ""} onChange={(e) => patch({ startPeriod: e.target.value ? Number(e.target.value) : undefined })} />
              </div>
              <div className="space-y-2">
                <Label>Tiết kết thúc</Label>
                <Input type="number" value={form.endPeriod ?? ""} onChange={(e) => patch({ endPeriod: e.target.value ? Number(e.target.value) : undefined })} />
              </div>
              <div className="space-y-2">
                <Label>Khung giờ</Label>
                <Input value={form.timeRange ?? ""} onChange={(e) => patch({ timeRange: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>Tuần học</Label>
                <Input value={form.weekRange ?? ""} onChange={(e) => patch({ weekRange: e.target.value })} />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label>Phòng</Label>
                <Input value={form.room ?? ""} onChange={(e) => patch({ room: e.target.value })} />
              </div>
            </>
          )}
          <div className="space-y-2">
            <Label>Loại lớp</Label>
            <Input value={form.sectionType ?? ""} onChange={(e) => patch({ sectionType: e.target.value })} />
          </div>
          <div className="space-y-2">
            <Label>Nhóm mở</Label>
            <Input value={form.openingGroup ?? ""} onChange={(e) => patch({ openingGroup: e.target.value })} />
          </div>
          <div className="space-y-2">
            <Label>Trạng thái</Label>
            <Select value={form.sectionStatus ?? ""} onValueChange={(v) => patch({ sectionStatus: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="OPEN_FOR_REGISTRATION">Đăng ký</SelectItem>
                <SelectItem value="ADJUSTING_REGISTRATION">Điều chỉnh ĐK</SelectItem>
                <SelectItem value="SCHEDULING">Đang xếp TKB</SelectItem>
                <SelectItem value="REGISTRATION_CLOSED">Kết thúc ĐK</SelectItem>
                <SelectItem value="CANCELLED">Huỷ lớp</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Sỉ số tối đa</Label>
            <Input type="number" value={form.maxCapacity ?? ""} onChange={(e) => patch({ maxCapacity: e.target.value ? Number(e.target.value) : undefined })} />
          </div>
          <div className="space-y-2">
            <Label>Đã đăng ký</Label>
            <Input type="number" value={form.registeredCount ?? ""} onChange={(e) => patch({ registeredCount: e.target.value ? Number(e.target.value) : undefined })} />
          </div>
          <div className="sm:col-span-4 flex items-center justify-between rounded-md border p-3">
            <Label>Yêu cầu lớp thí nghiệm</Label>
            <Switch checked={!!form.requiresLab} onCheckedChange={(v) => patch({ requiresLab: v })} />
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

export function AdminClassSectionsPage() {
  const [sectionCodeFilter, setSectionCodeFilter] = useState("");
  // Semester được load từ settings (currentSemester), admin có thể sửa tay
  const [semester, setSemester] = useState<string>("");
  const [semesterInput, setSemesterInput] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string[]>([]);
  const [items, setItems] = useState<ClassSectionItem[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<ClassSectionItem | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<ClassSectionItem | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const debouncedSectionCode = useDebounce(sectionCodeFilter, 350);

  // Load currentSemester từ settings một lần duy nhất
  useEffect(() => {
    settingsApi.getAll()
      .then((res) => {
        const current = res.data.currentSemester;
        setSemester(current);
        setSemesterInput(current);
      })
      .catch(() => {
        // fallback nếu settings chưa có
        setSemester("");
        setSemesterInput("");
        toast.error("Không thể tải cấu hình kỳ học, hãy nhập tay");
      });
  }, []);

  const fetch = useCallback(() => {
    setLoading(true);
    classSectionsApi
      .getList({
        semester: semester || undefined,
        sectionCode: debouncedSectionCode.trim() || undefined,
        sectionStatus: statusFilter !== "all" ? statusFilter : undefined,
        page,
        limit: PAGE_SIZE,
      })
      .then((res) => {
        setItems(res.data.items);
        setTotal(res.data.meta.total);
        setTotalPages(res.data.meta.totalPages);
      })
      .catch(() => toast.error("Không thể tải danh sách lớp"))
      .finally(() => setLoading(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [semester, debouncedSectionCode, statusFilter, page]);

  useEffect(() => { fetch(); }, [fetch]);
  useEffect(() => { setPage(1); }, [semester, debouncedSectionCode, statusFilter]);

  // Khi bấm Enter hoặc blur trên ô nhập kỳ → apply filter
  const applySemester = () => {
    const trimmed = semesterInput.trim();
    if (trimmed !== semester) setSemester(trimmed);
  };

  const toggle = (code: string) =>
    setSelected((s) => (s.includes(code) ? s.filter((x) => x !== code) : [...s, code]));

  const openCreate = () => {
    setEditing(null);
    setDialogOpen(true);
  };

  const openEdit = (item: ClassSectionItem) => {
    setEditing(item);
    setDialogOpen(true);
  };

  const handleDeleteClick = (item: ClassSectionItem) => {
    setConfirmDelete(item);
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    try {
      await classSectionsApi.remove(confirmDelete.id);
      toast.success("Đã xóa lớp học phần");
      fetch();
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? "Xóa lớp học phần thất bại");
    } finally {
      setConfirmDelete(null);
    }
  };

  const handleImport = async (file?: File) => {
    if (!file) return;
    try {
      await classSectionsApi.importCsv(file);
      toast.success("Đã import lớp học phần");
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
          <h1>Lớp học phần</h1>
          {!loading && <Badge variant="secondary">{total} lớp</Badge>}
        </div>
        <div className="flex items-center gap-2">
          <input ref={fileInputRef} type="file" accept=".csv" className="hidden" onChange={(e) => handleImport(e.target.files?.[0])} />
          <Button variant="outline" onClick={() => fileInputRef.current?.click()}><Upload className="size-4" /> Import CSV</Button>
          <Button onClick={openCreate}><Plus className="size-4" /> Mở lớp mới</Button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex gap-3 flex-wrap items-center">
        {/* Kỳ học */}
        <div className="flex items-center gap-1.5">
          <span className="text-sm text-muted-foreground whitespace-nowrap">Kỳ học</span>
          <Input
            className="w-28 font-mono"
            placeholder="20252"
            value={semesterInput}
            onChange={(e) => setSemesterInput(e.target.value)}
            onBlur={applySemester}
            onKeyDown={(e) => e.key === "Enter" && applySemester()}
          />
        </div>

        {/* Tìm kiếm */}
        <div className="relative w-72">
          <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Nhập chính xác mã lớp" className="pl-9" value={sectionCodeFilter} onChange={(e) => setSectionCodeFilter(e.target.value)} />
        </div>

        {/* Trạng thái ClassSectionStatus */}
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-52"><SelectValue placeholder="Trạng thái" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tất cả trạng thái</SelectItem>
            <SelectItem value="OPEN_FOR_REGISTRATION">Đăng ký</SelectItem>
            <SelectItem value="ADJUSTING_REGISTRATION">Điều chỉnh ĐK</SelectItem>
            <SelectItem value="SCHEDULING">Đang xếp TKB</SelectItem>
            <SelectItem value="REGISTRATION_CLOSED">Kết thúc ĐK</SelectItem>
            <SelectItem value="CANCELLED">Huỷ lớp</SelectItem>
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
                  <TableHead className="w-8"></TableHead>
                  <TableHead>Mã lớp</TableHead>
                  <TableHead>Môn học</TableHead>
                  <TableHead>Loại</TableHead>
                  <TableHead>Lịch</TableHead>
                  <TableHead>Phòng</TableHead>
                  <TableHead>Tuần</TableHead>
                  <TableHead>Hệ</TableHead>
                  <TableHead className="text-right">Sỉ số</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead className="text-right">Hành động</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={11} className="text-center py-8 text-muted-foreground">
                      {semester ? `Không có lớp học phần nào trong kỳ ${semester}.` : "Nhập mã kỳ học để xem dữ liệu."}
                    </TableCell>
                  </TableRow>
                ) : items.map((s, idx) => {
                  const pct = s.maxCapacity > 0 ? (s.registeredCount / s.maxCapacity) * 100 : 0;
                  const isFull = s.registeredCount >= s.maxCapacity;
                  const kip = kipMap[s.timeOfDay ?? ""] ?? s.timeOfDay ?? "";
                  const statusKey = s.sectionStatus ?? "";
                  const hasSchedule = hasScheduleData(s);
                  return (
                    <TableRow key={`${s.sectionCode}-${idx}`}>
                      <TableCell>
                        <Checkbox checked={selected.includes(s.sectionCode)} onCheckedChange={() => toggle(s.sectionCode)} />
                      </TableCell>
                      <TableCell className="font-mono">
                        {s.sectionCode}
                        {s.linkedSectionCode && <div className="text-xs text-muted-foreground">+ {s.linkedSectionCode}</div>}
                      </TableCell>
                      <TableCell>
                        <div>{s.course.name}</div>
                        <div className="text-xs text-muted-foreground font-mono">{s.course.code}</div>
                      </TableCell>
                      <TableCell>{s.sectionType}</TableCell>
                      <TableCell className="text-sm">
                        {hasSchedule ? (
                          <>
                            <div>Thứ {s.dayOfWeek} · {kip}</div>
                            <div className="text-muted-foreground">Tiết {s.startPeriod}–{s.endPeriod} · {s.timeRange}</div>
                          </>
                        ) : (
                          <span className="text-muted-foreground">Chưa có lịch</span>
                        )}
                      </TableCell>
                      <TableCell className="font-mono">{s.room ?? "—"}</TableCell>
                      <TableCell className="font-mono text-sm">{s.weekRange ?? "—"}</TableCell>
                      <TableCell><Badge variant="outline">{s.openingGroup}</Badge></TableCell>
                      <TableCell className="text-right w-32">
                        <div className="flex flex-col items-end gap-1">
                          <span className={isFull ? "text-red-600" : ""}>{s.registeredCount}/{s.maxCapacity}</span>
                          <Progress value={pct} className="w-20 h-1.5" />
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={STATUS_BADGE[statusKey] ?? "outline"}>
                          {STATUS_LABELS[statusKey] ?? statusKey ?? "—"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="icon" onClick={() => openEdit(s)}><Pencil className="size-4" /></Button>
                        <Button variant="ghost" size="icon" onClick={() => handleDeleteClick(s)}><Trash2 className="size-4" /></Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>Trang {page}/{totalPages} · {total} lớp</span>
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

      {selected.length > 0 && (
        <div className="sticky bottom-4 z-10">
          <Card className="border-primary/40 shadow-lg">
            <CardContent className="p-3 flex items-center justify-between gap-3">
              <span>Đã chọn {selected.length} lớp học phần</span>
              <Button variant="ghost" size="sm" onClick={() => setSelected([])}>
                <X className="size-4" /> Bỏ chọn
              </Button>
            </CardContent>
          </Card>
        </div>
      )}

      <ClassSectionDialog
        open={dialogOpen}
        item={editing}
        defaultSemester={semester}
        onOpenChange={setDialogOpen}
        onSaved={fetch}
      />

      <ConfirmDialog
        open={!!confirmDelete}
        onOpenChange={(open) => !open && setConfirmDelete(null)}
        title="Xác nhận xóa"
        description={`Bạn có chắc chắn muốn xóa lớp ${confirmDelete?.sectionCode}?`}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
