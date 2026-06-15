import { useState } from "react";
import { useNavigate, Link } from "react-router";
import { GraduationCap, ShieldCheck, Mail, ArrowLeft } from "lucide-react";
import { useAuth } from "../lib/auth";
import { authApi } from "../api/authApi";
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

type View = "login" | "forgot";

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const remembered = getRememberedLogin();

  const [view, setView] = useState<View>("login");

  // Login form state
  const [id, setId] = useState(remembered?.studentCode ?? "");
  const [pwd, setPwd] = useState(remembered?.password ?? "");
  const [rememberLogin, setRememberLogin] = useState(!!remembered);
  const [loading, setLoading] = useState(false);

  // Forgot password state
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotSent, setForgotSent] = useState(false);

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

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotLoading(true);
    try {
      await authApi.forgotPassword(forgotEmail);
      setForgotSent(true);
    } catch {
      toast.error("Có lỗi xảy ra. Vui lòng thử lại.");
    } finally {
      setForgotLoading(false);
    }
  };

  const handleBackToLogin = () => {
    setView("login");
    setForgotEmail("");
    setForgotSent(false);
  };

  return (
    <div className="min-h-full h-full w-full flex items-center justify-center bg-gradient-to-br from-primary/10 via-background to-primary/5 p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center space-y-3">
          <div className="mx-auto size-14 rounded-xl bg-primary text-primary-foreground flex items-center justify-center">
            {view === "forgot" ? <Mail className="size-7" /> : <GraduationCap className="size-7" />}
          </div>
          <CardTitle>
            {view === "forgot" ? "Quên mật khẩu" : "Hệ thống đăng ký tín chỉ HUST"}
          </CardTitle>
          <CardDescription>
            {view === "forgot"
              ? "Nhập email của bạn để nhận mật khẩu mới"
              : "Đăng nhập bằng tài khoản sinh viên của bạn"}
          </CardDescription>
        </CardHeader>

        <CardContent>
          {/* ── LOGIN FORM ── */}
          {view === "login" && (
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
              <div className="flex items-center justify-between">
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
                <button
                  type="button"
                  onClick={() => setView("forgot")}
                  className="text-xs text-primary hover:underline"
                >
                  Quên mật khẩu?
                </button>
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
          )}

          {/* ── FORGOT PASSWORD FORM ── */}
          {view === "forgot" && !forgotSent && (
            <form onSubmit={handleForgotPassword} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="forgotEmail">Email của bạn</Label>
                <Input
                  id="forgotEmail"
                  type="email"
                  placeholder="example@hust.edu.vn"
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  required
                />
              </div>
              <Button type="submit" className="w-full" disabled={forgotLoading}>
                {forgotLoading ? "Đang gửi..." : "Gửi mật khẩu mới"}
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="w-full"
                onClick={handleBackToLogin}
              >
                <ArrowLeft className="size-4 mr-1" /> Quay lại đăng nhập
              </Button>
            </form>
          )}

          {/* ── SUCCESS STATE ── */}
          {view === "forgot" && forgotSent && (
            <div className="space-y-4 text-center">
              <div className="mx-auto size-12 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                <Mail className="size-6 text-green-600 dark:text-green-400" />
              </div>
              <p className="text-sm text-muted-foreground">
                Nếu email <strong>{forgotEmail}</strong> tồn tại trong hệ thống,
                mật khẩu mới đã được gửi đến hộp thư của bạn.
              </p>
              <Button className="w-full" onClick={handleBackToLogin}>
                <ArrowLeft className="size-4 mr-1" /> Quay lại đăng nhập
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
