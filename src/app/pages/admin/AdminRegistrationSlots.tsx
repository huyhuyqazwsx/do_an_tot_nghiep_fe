import { useEffect, useMemo, useState } from "react";
import { ConfirmDialog } from "../../components/ui/confirm-dialog";
import { CalendarClock, Loader2, Pencil, Plus, Save, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../../components/ui/card";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../../components/ui/table";
import {
  registrationSlotsApi,
  type RegistrationSlotItem,
  type RegistrationSlotPayload,
} from "../../api/registrationSlotsApi";
import { settingsApi, type SystemSettings } from "../../api/settingsApi";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../components/ui/dialog";

type SlotForm = {
  semester: string;
  name: string;
  studentCodeFrom: string;
  studentCodeTo: string;
  startDate: string;
  endDate: string;
  startTime: string;
  endTime: string;
};

const REGISTRATION_TIME_ZONE = "Asia/Bangkok";

const toBangkokDateTimeLocal = (value: string) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: REGISTRATION_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const byType = new Map(parts.map((part) => [part.type, part.value]));

  return `${byType.get("year")}-${byType.get("month")}-${byType.get("day")}T${byType.get("hour")}:${byType.get("minute")}`;
};

const formatDate = (value: string) => {
  const [year, month, day] = value.split("-");
  return day && month && year ? `${day}/${month}/${year}` : value;
};

const getSettingsDateBounds = (settings: SystemSettings) => ({
  startDate: toBangkokDateTimeLocal(settings.registrationOpenAt).slice(0, 10),
  endDate: toBangkokDateTimeLocal(settings.registrationCloseAt).slice(0, 10),
});

const isValidTimeString = (value: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

const sanitizeTimeInput = (value: string) => value.replace(/[^\d:]/g, "").slice(0, 5);

const getDefaultSlotTimes = () => ({ startTime: "00:00", endTime: "23:59" });

const emptyForm = (semester = ""): SlotForm => ({
  semester,
  name: "",
  studentCodeFrom: "",
  studentCodeTo: "",
  startDate: "",
  endDate: "",
  startTime: "",
  endTime: "",
});

const getSlotStatus = (slot: RegistrationSlotItem) => {
  if (!isValidTimeString(slot.startTime) || !isValidTimeString(slot.endTime) || slot.startTime >= slot.endTime) {
    return "Lỗi giờ";
  }

  const now = toBangkokDateTimeLocal(new Date().toISOString());
  const today = now.slice(0, 10);
  const time = now.slice(11, 16);

  if (today < slot.startDate) return "Sắp mở";
  if (today > slot.endDate) return "Đã đóng";
  if (time < slot.startTime) return "Sắp mở";
  if (time > slot.endTime) return today < slot.endDate ? "Sắp mở" : "Đã đóng";
  return "Đang mở";
};

const statusVariant = (status: string) => {
  if (status === "Đang mở") return "default";
  if (status === "Sắp mở") return "secondary";
  if (status === "Lỗi giờ") return "destructive";
  return "outline";
};

function toPayload(form: SlotForm): RegistrationSlotPayload {
  return {
    semester: form.semester.trim(),
    name: form.name.trim() || undefined,
    studentCodeFrom: form.studentCodeFrom.trim(),
    studentCodeTo: form.studentCodeTo.trim(),
    startDate: form.startDate,
    endDate: form.endDate,
    startTime: form.startTime,
    endTime: form.endTime,
  };
}

function toForm(slot: RegistrationSlotItem): SlotForm {
  return {
    semester: slot.semester,
    name: slot.name ?? "",
    studentCodeFrom: slot.studentCodeFrom,
    studentCodeTo: slot.studentCodeTo,
    startDate: slot.startDate,
    endDate: slot.endDate,
    startTime: slot.startTime,
    endTime: slot.endTime,
  };
}

export function AdminRegistrationSlotsPage() {
  const [slots, setSlots] = useState<RegistrationSlotItem[]>([]);
  const [semester, setSemester] = useState("");
  const [form, setForm] = useState<SlotForm>(emptyForm());
  const [editing, setEditing] = useState<RegistrationSlotItem | null>(null);
  const [settings, setSettings] = useState<SystemSettings | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<RegistrationSlotItem | null>(null);

  const loadSlots = async (targetSemester = semester) => {
    setLoading(true);
    try {
      const res = await registrationSlotsApi.getList(targetSemester.trim() || undefined);
      setSlots(res.data);
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? "Không thể tải khung đăng ký");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    settingsApi
      .getAll()
      .then((res) => {
        setSettings(res.data);
        const currentSemester = res.data.currentSemester;
        setSemester(currentSemester);
        setForm(emptyForm(currentSemester));
        return loadSlots(currentSemester);
      })
      .catch(() => loadSlots(""));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sortedSlots = useMemo(
    () =>
      [...slots].sort((a, b) => {
        const byDate = a.startDate.localeCompare(b.startDate);
        if (byDate !== 0) return byDate;
        const byTime = a.startTime.localeCompare(b.startTime);
        if (byTime !== 0) return byTime;
        return a.studentCodeFrom.localeCompare(b.studentCodeFrom, "en", { numeric: true });
      }),
    [slots],
  );

  const beginCreate = () => {
    const settingBounds = settings ? getSettingsDateBounds(settings) : null;
    const defaultTimes = getDefaultSlotTimes();

    setEditing(null);
    setForm({
      ...emptyForm(settings?.currentSemester ?? semester),
      startDate: settingBounds?.startDate ?? "",
      endDate: settingBounds?.endDate ?? "",
      startTime: defaultTimes.startTime,
      endTime: defaultTimes.endTime,
    });
    setDialogOpen(true);
  };

  const beginEdit = (slot: RegistrationSlotItem) => {
    setEditing(slot);
    setForm(toForm(slot));
    setDialogOpen(true);
  };

  const handleSubmit = async () => {
    if (
      !form.semester.trim() ||
      !form.studentCodeFrom.trim() ||
      !form.studentCodeTo.trim() ||
      !form.startDate ||
      !form.endDate ||
      !form.startTime ||
      !form.endTime
    ) {
      toast.error("Vui lòng nhập đủ kỳ, khoảng mã sinh viên và thời gian");
      return;
    }

    if (form.studentCodeFrom.trim() > form.studentCodeTo.trim()) {
      toast.error("Mã sinh viên từ phải nhỏ hơn hoặc bằng mã sinh viên đến");
      return;
    }

    if (form.startDate > form.endDate) {
      toast.error("Ngày bắt đầu phải nhỏ hơn hoặc bằng ngày kết thúc");
      return;
    }

    if (!isValidTimeString(form.startTime) || !isValidTimeString(form.endTime)) {
      toast.error("Giờ phải có dạng HH:mm, ví dụ 07:30");
      return;
    }

    if (form.startTime >= form.endTime) {
      toast.error("Giờ bắt đầu phải nhỏ hơn giờ kết thúc trong ngày");
      return;
    }

    if (settings) {
      const firstOpenAt = new Date(`${form.startDate}T${form.startTime}:00+07:00`);
      const lastCloseAt = new Date(`${form.endDate}T${form.endTime}:00+07:00`);
      const settingOpenAt = new Date(settings.registrationOpenAt);
      const settingCloseAt = new Date(settings.registrationCloseAt);

      if (form.semester.trim() !== settings.currentSemester) {
        toast.error(`Chỉ được cấu hình khung cho kỳ hiện tại ${settings.currentSemester}`);
        return;
      }

      if (firstOpenAt < settingOpenAt || lastCloseAt > settingCloseAt) {
        toast.error("Khung đăng ký phải nằm trong thời gian đăng ký của kỳ hiện tại");
        return;
      }
    }

    setSaving(true);
    try {
      const payload = toPayload(form);
      const res = editing
        ? await registrationSlotsApi.update(editing.id, payload)
        : await registrationSlotsApi.create(payload);

      setSlots((prev) => {
        if (!editing) return [res.data, ...prev];
        return prev.map((slot) => (slot.id === res.data.id ? res.data : slot));
      });
      setSemester(payload.semester);
      setForm(emptyForm(payload.semester));
      setEditing(null);
      setDialogOpen(false);
      toast.success(editing ? "Đã cập nhật khung đăng ký" : "Đã tạo khung đăng ký");
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? "Không thể lưu khung đăng ký");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteClick = (slot: RegistrationSlotItem) => {
    setConfirmDelete(slot);
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;

    try {
      await registrationSlotsApi.remove(confirmDelete.id);
      setSlots((prev) => prev.filter((item) => item.id !== confirmDelete.id));
      if (editing?.id === confirmDelete.id) {
        setEditing(null);
        setDialogOpen(false);
      }
      toast.success("Đã xóa khung đăng ký");
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? "Không thể xóa khung đăng ký");
    } finally {
      setConfirmDelete(null);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
          <div>
            <h1>Khung đăng ký</h1>
            <p className="text-muted-foreground">
              Cấu hình khoảng mã sinh viên được phép đăng nhập theo từng ngày và khung giờ trong ngày.
            </p>
            {settings && (
              <p className="text-sm text-muted-foreground mt-1">
                Kỳ hiện tại {settings.currentSemester}: 00:00:00 {formatDate(getSettingsDateBounds(settings).startDate)} →{" "}
                23:59:00 {formatDate(getSettingsDateBounds(settings).endDate)}
              </p>
            )}
          </div>
          <Button onClick={beginCreate}>
            <Plus className="size-4" /> Tạo khung
          </Button>
        </div>
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CalendarClock className="size-5" /> {editing ? "Sửa khung đăng ký" : "Tạo khung đăng ký"}
            </DialogTitle>
            <DialogDescription>
              Khung phải thuộc kỳ hiện tại và nằm trong khoảng mở đăng ký chung.
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="space-y-2">
              <Label>Kỳ học</Label>
              <Input value={form.semester} onChange={(e) => setForm({ ...form, semester: e.target.value })} />
            </div>
            <div className="space-y-2 md:col-span-3">
              <Label>Tên khung</Label>
              <Input
                placeholder="Ví dụ: K67 sáng"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Mã SV từ</Label>
              <Input
                placeholder="20210000"
                value={form.studentCodeFrom}
                onChange={(e) => setForm({ ...form, studentCodeFrom: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Mã SV đến</Label>
              <Input
                placeholder="20219999"
                value={form.studentCodeTo}
                onChange={(e) => setForm({ ...form, studentCodeTo: e.target.value })}
              />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label>Khoảng mã</Label>
              <div className="h-10 rounded-md border bg-muted/40 px-3 flex items-center text-sm font-mono">
                {form.studentCodeFrom || "from"} → {form.studentCodeTo || "to"}
              </div>
            </div>
            <div className="space-y-2">
              <Label>Từ ngày</Label>
              <Input
                type="date"
                min={settings ? getSettingsDateBounds(settings).startDate : undefined}
                max={settings ? getSettingsDateBounds(settings).endDate : undefined}
                value={form.startDate}
                onChange={(e) => setForm({ ...form, startDate: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Đến ngày</Label>
              <Input
                type="date"
                min={settings ? getSettingsDateBounds(settings).startDate : undefined}
                max={settings ? getSettingsDateBounds(settings).endDate : undefined}
                value={form.endDate}
                onChange={(e) => setForm({ ...form, endDate: e.target.value })}
              />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label>Khung giờ mỗi ngày</Label>
              <div className="grid grid-cols-2 gap-3">
                <Input
                  type="text"
                  inputMode="numeric"
                  maxLength={5}
                  placeholder="07:30"
                  className="font-mono"
                  value={form.startTime}
                  onChange={(e) => setForm({ ...form, startTime: sanitizeTimeInput(e.target.value) })}
                />
                <Input
                  type="text"
                  inputMode="numeric"
                  maxLength={5}
                  placeholder="11:30"
                  className="font-mono"
                  value={form.endTime}
                  onChange={(e) => setForm({ ...form, endTime: sanitizeTimeInput(e.target.value) })}
                />
              </div>
            </div>
          </div>

          {settings && (
            <div className="rounded-md border bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
              Giới hạn kỳ: 00:00:00 {formatDate(getSettingsDateBounds(settings).startDate)} → 23:59:00{" "}
              {formatDate(getSettingsDateBounds(settings).endDate)}
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              <X className="size-4" /> Hủy
            </Button>
            <Button onClick={handleSubmit} disabled={saving}>
              {saving ? <Loader2 className="size-4 animate-spin" /> : editing ? <Save className="size-4" /> : <Plus className="size-4" />}
              {editing ? "Lưu thay đổi" : "Tạo khung"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Card>
        <CardHeader>
          <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <div>
              <CardTitle>Danh sách khung đăng ký</CardTitle>
              <CardDescription>Mỗi request login của sinh viên phải khớp một khung đang mở.</CardDescription>
            </div>
            <div className="flex gap-2">
              <Input
                className="w-40"
                placeholder="Kỳ học"
                value={semester}
                onChange={(e) => setSemester(e.target.value)}
              />
              <Button variant="outline" onClick={() => loadSlots()} disabled={loading}>
                {loading ? <Loader2 className="size-4 animate-spin" /> : "Lọc"}
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="size-8 animate-spin text-muted-foreground" />
            </div>
          ) : sortedSlots.length === 0 ? (
            <div className="text-center text-sm text-muted-foreground py-10">
              Chưa có khung đăng ký nào cho kỳ này.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tên khung</TableHead>
                  <TableHead>Kỳ</TableHead>
                  <TableHead>Khoảng mã SV</TableHead>
                  <TableHead>Lịch mở</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead className="text-right">Hành động</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sortedSlots.map((slot) => {
                  const status = getSlotStatus(slot);
                  return (
                    <TableRow key={slot.id}>
                      <TableCell>
                        <div>{slot.name || "Không tên"}</div>
                        <div className="text-xs text-muted-foreground font-mono">{slot.id.slice(0, 8)}...</div>
                      </TableCell>
                      <TableCell>{slot.semester}</TableCell>
                      <TableCell className="font-mono text-sm">
                        {slot.studentCodeFrom} → {slot.studentCodeTo}
                      </TableCell>
                      <TableCell className="text-sm">
                        <div>{slot.startDate} → {slot.endDate}</div>
                        <div className="text-muted-foreground">{slot.startTime} → {slot.endTime} mỗi ngày</div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={statusVariant(status)}>{status}</Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="sm" onClick={() => beginEdit(slot)}>
                          <Pencil className="size-4" /> Sửa
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => handleDeleteClick(slot)}>
                          <Trash2 className="size-4" /> Xóa
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={!!confirmDelete}
        onOpenChange={(open) => !open && setConfirmDelete(null)}
        title="Xác nhận xóa"
        description={`Bạn có chắc chắn muốn xóa khung đăng ký ${confirmDelete?.name ?? confirmDelete?.studentCodeFrom + " - " + confirmDelete?.studentCodeTo}?`}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
