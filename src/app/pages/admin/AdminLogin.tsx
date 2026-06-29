import { useState } from "react";
import { useNavigate, Link } from "react-router";
import { ShieldCheck, ArrowLeft } from "lucide-react";
import { useAuth } from "../../lib/auth";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { Checkbox } from "../../components/ui/checkbox";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../../components/ui/card";
import { toast } from "sonner";

const REMEMBERED_ADMIN_LOGIN_KEY = "adminRememberedLogin";

function getRememberedAdminLogin() {
  try {
    const raw = localStorage.getItem(REMEMBERED_ADMIN_LOGIN_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { username?: string; password?: string };
    return {
      username: parsed.username ?? "",
      password: parsed.password ?? "",
    };
  } catch {
    localStorage.removeItem(REMEMBERED_ADMIN_LOGIN_KEY);
    return null;
  }
}

export function AdminLoginPage() {
  const { loginAdmin } = useAuth();
  const navigate = useNavigate();
  const remembered = getRememberedAdminLogin();
  const [id, setId] = useState(remembered?.username ?? "");
  const [pwd, setPwd] = useState(remembered?.password ?? "");
  const [rememberLogin, setRememberLogin] = useState(!!remembered);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const result = await loginAdmin(id, pwd);
    if (result.ok) {
      if (rememberLogin) {
        localStorage.setItem(
          REMEMBERED_ADMIN_LOGIN_KEY,
          JSON.stringify({ username: id, password: pwd }),
        );
      } else {
        localStorage.removeItem(REMEMBERED_ADMIN_LOGIN_KEY);
      }
      toast.success("Đăng nhập quản trị thành công");
      navigate("/admin");
    } else if (result.reason === "role-mismatch") {
      toast.error("Tài khoản này không phải tài khoản quản trị viên");
    } else {
      toast.error(result.message ?? "Sai thông tin đăng nhập");
    }
    setLoading(false);
  };

  return (
    <div className="min-h-full h-full w-full flex items-center justify-center bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center space-y-3">
          <div className="mx-auto size-14 rounded-xl bg-foreground text-background flex items-center justify-center">
            <ShieldCheck className="size-7" />
          </div>
          <CardTitle>Cổng quản trị HUST Credit</CardTitle>
          <CardDescription>Đăng nhập bằng tài khoản quản trị viên được cấp</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="username">Tên đăng nhập</Label>
              <Input
                id="username"
                placeholder="Tên đăng nhập hoặc MSSV"
                value={id}
                onChange={(e) => setId(e.target.value)}
                required
                autoComplete="username"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Mật khẩu</Label>
              <Input
                id="password"
                type="password"
                value={pwd}
                onChange={(e) => setPwd(e.target.value)}
                required
                autoComplete="current-password"
              />
            </div>
            <div className="flex items-center gap-2">
              <Checkbox
                id="rememberAdminLogin"
                checked={rememberLogin}
                onCheckedChange={(checked) => setRememberLogin(checked === true)}
              />
              <Label htmlFor="rememberAdminLogin" className="text-sm font-normal">
                Ghi nhớ thông tin đăng nhập
              </Label>
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Đang đăng nhập..." : "Đăng nhập"}
            </Button>
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <Link to="/login" className="inline-flex items-center gap-1 hover:text-foreground transition-colors">
                <ArrowLeft className="size-3.5" /> Về trang sinh viên
              </Link>
              <span>Tài khoản quản trị viên</span>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
