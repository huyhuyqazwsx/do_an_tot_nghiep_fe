import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../../components/ui/card";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { Badge } from "../../components/ui/badge";
import { CalendarRange, Save, GraduationCap, Loader2 } from "lucide-react";
import { settingsApi, type SystemSettings } from "../../api/settingsApi";
import { toast } from "sonner";

// TODO: Add more settings fields as backend model evolves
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

const fromBangkokDateTimeLocal = (value: string, fallback: string) =>
  value ? new Date(`${value}:00+07:00`).toISOString() : fallback;

export function AdminSettingsPage() {
  const [settings, setSettings] = useState<SystemSettings | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    settingsApi
      .getAll()
      .then((res) => setSettings(res.data))
      .catch(() => toast.error("Không thể tải cài đặt"))
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async () => {
    if (!settings) return;
    try {
      const res = await settingsApi.update(settings);
      setSettings(res.data);
      toast.success("Đã lưu cài đặt");
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? "Lỗi lưu cài đặt");
    }
  };

  if (loading || !settings) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="size-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h1>Cài đặt hệ thống</h1>
        <p className="text-muted-foreground">Cấu hình mặc định cho học kỳ hiện hành và quy định đăng ký</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CalendarRange className="size-5" /> Học kỳ hiện hành
          </CardTitle>
          <CardDescription>Các phiên đăng ký mới sẽ áp dụng cho học kỳ này theo mặc định</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>Mã học kỳ</Label>
              {/* TODO: Fetch available semesters from API */}
              <Input value={settings.currentSemester} onChange={(e) => setSettings({ ...settings, currentSemester: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label>Ngày bắt đầu HK</Label>
              <Input type="date" value={settings.semesterStartDate} onChange={(e) => setSettings({ ...settings, semesterStartDate: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label>Ngày kết thúc HK</Label>
              <Input type="date" value={settings.semesterEndDate} onChange={(e) => setSettings({ ...settings, semesterEndDate: e.target.value })} />
            </div>
          </div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Badge>Đang áp dụng</Badge>
            HK {settings.currentSemester} · {settings.semesterStartDate} → {settings.semesterEndDate}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <GraduationCap className="size-5" /> Quy định đăng ký
          </CardTitle>
          <CardDescription>Tham số chung cho toàn bộ phiên đăng ký</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Số tín chỉ tối đa / học kỳ</Label>
              <Input type="number" value={settings.maxCreditsPerSemester} onChange={(e) => setSettings({ ...settings, maxCreditsPerSemester: +e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label>Mở đăng ký lúc</Label>
              <Input
                type="datetime-local"
                value={toBangkokDateTimeLocal(settings.registrationOpenAt)}
                onChange={(e) => setSettings({ ...settings, registrationOpenAt: fromBangkokDateTimeLocal(e.target.value, settings.registrationOpenAt) })}
              />
            </div>
            <div className="space-y-2">
              <Label>Đóng đăng ký lúc</Label>
              <Input
                type="datetime-local"
                value={toBangkokDateTimeLocal(settings.registrationCloseAt)}
                onChange={(e) => setSettings({ ...settings, registrationCloseAt: fromBangkokDateTimeLocal(e.target.value, settings.registrationCloseAt) })}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button onClick={handleSave}>
          <Save className="size-4" /> Lưu thay đổi
        </Button>
      </div>
    </div>
  );
}
