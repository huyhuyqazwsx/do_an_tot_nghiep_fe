import { useState } from "react";
import { useNavigate } from "react-router";
import {
  User, Mail, Hash, Building2, GraduationCap,
  KeyRound, Eye, EyeOff, ShieldCheck,
} from "lucide-react";
import { useAuth } from "../../lib/auth";
import { authApi } from "../../api/authApi";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../../components/ui/card";
import { Avatar, AvatarFallback } from "../../components/ui/avatar";
import { Separator } from "../../components/ui/separator";
import { toast } from "sonner";

export function AdminProfilePage() {
  const { adminUser: user, logoutAdmin: logout } = useAuth();
  const navigate = useNavigate();

  // Change password state
  const [currentPwd, setCurrentPwd] = useState("");
  const [newPwd, setNewPwd] = useState("");
  const [confirmPwd, setConfirmPwd] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPwd !== confirmPwd) {
      toast.error("Mật khẩu xác nhận không khớp");
      return;
    }
    setLoading(true);
    try {
      const res = await authApi.changePassword(currentPwd, newPwd);
      toast.success(res.data.message);
      // Đổi mật khẩu thành công → invalidate session → buộc đăng nhập lại
      setTimeout(() => {
        logout();
        navigate("/admin/login");
      }, 1500);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      toast.error(msg ?? "Đổi mật khẩu thất bại");
    } finally {
      setLoading(false);
    }
  };

  const initials = user?.name.split(" ").slice(-1)[0]?.[0]?.toUpperCase() ?? "U";

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Hồ sơ cá nhân</h1>
        <p className="text-muted-foreground text-sm mt-1">Xem thông tin tài khoản và đổi mật khẩu</p>
      </div>

      {/* ── Profile Info Card ── */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <User className="size-4" /> Thông tin quản trị viên
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-5 mb-6">
            <Avatar className="size-16 text-xl">
              <AvatarFallback className="bg-primary text-primary-foreground text-2xl">
                {initials}
              </AvatarFallback>
            </Avatar>
            <div>
              <div className="text-xl font-semibold">{user?.name}</div>
              <div className="text-sm text-muted-foreground">{user?.email}</div>
            </div>
          </div>
          <Separator className="mb-5" />
          <div className="grid grid-cols-2 gap-4 text-sm">
            <InfoRow icon={<Hash className="size-4" />} label="Mã quản trị viên" value={user?.studentCode} />
            <InfoRow icon={<Mail className="size-4" />} label="Email" value={user?.email} />
            <InfoRow
              icon={<GraduationCap className="size-4" />}
              label="Khoá"
              value={user?.courseYear ? `K${user.courseYear - 1955}` : "—"}
            />
            <InfoRow
              icon={<Building2 className="size-4" />}
              label="Khoa / Viện"
              value={user?.department ?? "—"}
            />
            <InfoRow
              icon={<ShieldCheck className="size-4" />}
              label="Vai trò"
              value={user?.role === "ADMIN" ? "Quản trị viên" : "Sinh viên"}
            />
          </div>
        </CardContent>
      </Card>

      {/* ── Change Password Card ── */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <KeyRound className="size-4" /> Đổi mật khẩu
          </CardTitle>
          <CardDescription>
            Sau khi đổi thành công, bạn sẽ được đăng xuất và cần đăng nhập lại.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleChangePassword} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="currentPwd">Mật khẩu hiện tại</Label>
              <div className="relative">
                <Input
                  id="currentPwd"
                  type={showCurrent ? "text" : "password"}
                  value={currentPwd}
                  onChange={(e) => setCurrentPwd(e.target.value)}
                  required
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showCurrent ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="newPwd">Mật khẩu mới</Label>
              <div className="relative">
                <Input
                  id="newPwd"
                  type={showNew ? "text" : "password"}
                  value={newPwd}
                  onChange={(e) => setNewPwd(e.target.value)}
                  required
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowNew((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showNew ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirmPwd">Xác nhận mật khẩu mới</Label>
              <Input
                id="confirmPwd"
                type="password"
                value={confirmPwd}
                onChange={(e) => setConfirmPwd(e.target.value)}
                required
              />
            </div>
            <Button type="submit" disabled={loading} className="w-full sm:w-auto">
              {loading ? "Đang xử lý..." : "Đổi mật khẩu"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

function InfoRow({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value?: string | null;
}) {
  return (
    <div className="flex items-start gap-3">
      <span className="text-muted-foreground mt-0.5">{icon}</span>
      <div>
        <div className="text-xs text-muted-foreground">{label}</div>
        <div className="font-medium">{value ?? "—"}</div>
      </div>
    </div>
  );
}
