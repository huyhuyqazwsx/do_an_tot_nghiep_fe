import { useState } from "react";
import { useNavigate, Link } from "react-router";
import { GraduationCap, ShieldCheck } from "lucide-react";
import { useAuth } from "../lib/auth";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Checkbox } from "../components/ui/checkbox";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../components/ui/card";
import { toast } from "sonner";

const REMEMBERED_LOGIN_KEY = "studentRememberedLogin";

function getRememberedLogin() {
  try {
    const raw = localStorage.getItem(REMEMBERED_LOGIN_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { studentCode?: string; password?: string };
    return {
      studentCode: parsed.studentCode ?? "",
      password: parsed.password ?? "",
    };
  } catch {
    localStorage.removeItem(REMEMBERED_LOGIN_KEY);
    return null;
  }
}

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const remembered = getRememberedLogin();
  const [id, setId] = useState(remembered?.studentCode ?? "");
  const [pwd, setPwd] = useState(remembered?.password ?? "");
  const [rememberLogin, setRememberLogin] = useState(!!remembered);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const result = await login(id, pwd, "student");
    if (result.ok) {
      if (rememberLogin) {
        localStorage.setItem(
          REMEMBERED_LOGIN_KEY,
          JSON.stringify({ studentCode: id, password: pwd }),
        );
      } else {
        localStorage.removeItem(REMEMBERED_LOGIN_KEY);
      }
      toast.success("Đăng nhập thành công");
      navigate("/dashboard");
    } else if (result.reason === "role-mismatch") {
      toast.error("Tài khoản này không phải tài khoản sinh viên");
    } else {
      toast.error(result.message ?? "Sai thông tin đăng nhập");
    }
    setLoading(false);
  };

  return (
    <div className="min-h-full h-full w-full flex items-center justify-center bg-gradient-to-br from-primary/10 via-background to-primary/5 p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center space-y-3">
          <div className="mx-auto size-14 rounded-xl bg-primary text-primary-foreground flex items-center justify-center">
            <GraduationCap className="size-7" />
          </div>
          <CardTitle>Hệ thống đăng ký tín chỉ HUST</CardTitle>
          <CardDescription>Đăng nhập bằng tài khoản sinh viên của bạn</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="studentId">Mã số sinh viên</Label>
              <Input
                id="studentId"
                placeholder="Nhập MSSV"
                value={id}
                onChange={(e) => setId(e.target.value)}
                required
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
              />
            </div>
            <div className="flex items-center gap-2">
              <Checkbox
                id="rememberLogin"
                checked={rememberLogin}
                onCheckedChange={(checked) => setRememberLogin(checked === true)}
              />
              <Label htmlFor="rememberLogin" className="text-sm font-normal">
                Ghi nhớ thông tin đăng nhập
              </Label>
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Đang đăng nhập..." : "Đăng nhập"}
            </Button>
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Đăng nhập bằng MSSV và mật khẩu đã được cấp</span>
              <Link to="/admin/login" className="inline-flex items-center gap-1 hover:text-foreground transition-colors">
                <ShieldCheck className="size-3.5" /> Cổng quản trị
              </Link>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
