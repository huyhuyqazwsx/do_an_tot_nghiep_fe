import { useState } from "react";
import { useNavigate, Link } from "react-router";
import { GraduationCap, ShieldCheck, Mail, ArrowLeft, KeyRound, Lock } from "lucide-react";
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

type View = "login" | "forgot-email" | "forgot-otp" | "forgot-reset";

export function LoginPage() {
  const { loginStudent } = useAuth();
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
  const [forgotOtp, setForgotOtp] = useState("");
  const [forgotResetToken, setForgotResetToken] = useState("");
  const [forgotNewPassword, setForgotNewPassword] = useState("");
  const [forgotConfirmPassword, setForgotConfirmPassword] = useState("");
  const [forgotLoading, setForgotLoading] = useState(false);
  const [resendCountdown, setResendCountdown] = useState(0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const result = await loginStudent(id, pwd);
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

  // Bước 1: Gửi OTP
  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotLoading(true);
    try {
      await authApi.sendOtp(forgotEmail);
      toast.success("Mã OTP đã được gửi về email của bạn!");
      setView("forgot-otp");
      setResendCountdown(60);
      const interval = setInterval(() => {
        setResendCountdown((c) => {
          if (c <= 1) { clearInterval(interval); return 0; }
          return c - 1;
        });
      }, 1000);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      toast.error(msg ?? "Có lỗi xảy ra. Vui lòng thử lại.");
    } finally {
      setForgotLoading(false);
    }
  };

  // Bước 2: Verify OTP
  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotLoading(true);
    try {
      const res = await authApi.verifyOtp(forgotEmail, forgotOtp);
      setForgotResetToken(res.data.resetToken);
      toast.success("Xác thực OTP thành công!");
      setView("forgot-reset");
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      toast.error(msg ?? "OTP không hợp lệ hoặc đã hết hạn.");
    } finally {
      setForgotLoading(false);
    }
  };

  // Bước 3: Đặt lại mật khẩu
  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (forgotNewPassword !== forgotConfirmPassword) {
      toast.error("Mật khẩu xác nhận không khớp.");
      return;
    }
    setForgotLoading(true);
    try {
      await authApi.resetPassword(forgotResetToken, forgotNewPassword);
      toast.success("Đặt lại mật khẩu thành công! Vui lòng đăng nhập lại.");
      handleBackToLogin();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      toast.error(msg ?? "Có lỗi xảy ra. Vui lòng thử lại từ đầu.");
    } finally {
      setForgotLoading(false);
    }
  };

  const handleBackToLogin = () => {
    setView("login");
    setForgotEmail("");
    setForgotOtp("");
    setForgotResetToken("");
    setForgotNewPassword("");
    setForgotConfirmPassword("");
  };

  const viewMeta = {
    "login":        { icon: <GraduationCap className="size-7" />, title: "Hệ thống đăng ký tín chỉ HUST", desc: "Đăng nhập bằng tài khoản sinh viên của bạn" },
    "forgot-email": { icon: <Mail className="size-7" />,          title: "Quên mật khẩu",                  desc: "Nhập email để nhận mã OTP xác thực" },
    "forgot-otp":   { icon: <KeyRound className="size-7" />,      title: "Nhập mã OTP",                    desc: `Mã OTP đã được gửi về ${forgotEmail}` },
    "forgot-reset": { icon: <Lock className="size-7" />,          title: "Đặt mật khẩu mới",               desc: "Nhập mật khẩu mới cho tài khoản của bạn" },
  };
  const meta = viewMeta[view];

  return (
    <div className="min-h-full h-full w-full flex items-center justify-center bg-gradient-to-br from-primary/10 via-background to-primary/5 p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center space-y-3">
          <div className="mx-auto size-14 rounded-xl bg-primary text-primary-foreground flex items-center justify-center">
            {meta.icon}
          </div>
          <CardTitle>{meta.title}</CardTitle>
          <CardDescription>{meta.desc}</CardDescription>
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
                  onClick={() => setView("forgot-email")}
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

          {/* ── BƯỚC 1: Nhập email ── */}
          {view === "forgot-email" && (
            <form onSubmit={handleSendOtp} className="space-y-4">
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
                {forgotLoading ? "Đang gửi..." : "Gửi mã OTP"}
              </Button>
              <Button type="button" variant="ghost" className="w-full" onClick={handleBackToLogin}>
                <ArrowLeft className="size-4 mr-1" /> Quay lại đăng nhập
              </Button>
            </form>
          )}

          {/* ── BƯỚC 2: Nhập OTP ── */}
          {view === "forgot-otp" && (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="forgotOtp">Mã OTP (6 chữ số)</Label>
                <Input
                  id="forgotOtp"
                  placeholder="123456"
                  maxLength={6}
                  value={forgotOtp}
                  onChange={(e) => setForgotOtp(e.target.value.replace(/\D/g, ""))}
                  className="text-center text-2xl tracking-widest font-mono"
                  required
                />
                <p className="text-xs text-muted-foreground text-center">OTP có hiệu lực trong 5 phút.</p>
              </div>
              <Button type="submit" className="w-full" disabled={forgotLoading || forgotOtp.length < 6}>
                {forgotLoading ? "Đang xác thực..." : "Xác nhận OTP"}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="w-full"
                disabled={resendCountdown > 0 || forgotLoading}
                onClick={() => setView("forgot-email")}
              >
                {resendCountdown > 0 ? `Gửi lại sau ${resendCountdown}s` : "Gửi lại mã OTP"}
              </Button>
              <Button type="button" variant="ghost" className="w-full" onClick={handleBackToLogin}>
                <ArrowLeft className="size-4 mr-1" /> Quay lại đăng nhập
              </Button>
            </form>
          )}

          {/* ── BƯỚC 3: Đặt mật khẩu mới ── */}
          {view === "forgot-reset" && (
            <form onSubmit={handleResetPassword} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="forgotNewPassword">Mật khẩu mới</Label>
                <Input
                  id="forgotNewPassword"
                  type="password"
                  placeholder="Nhập mật khẩu mới"
                  value={forgotNewPassword}
                  onChange={(e) => setForgotNewPassword(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="forgotConfirmPassword">Xác nhận mật khẩu</Label>
                <Input
                  id="forgotConfirmPassword"
                  type="password"
                  placeholder="Nhập lại mật khẩu mới"
                  value={forgotConfirmPassword}
                  onChange={(e) => setForgotConfirmPassword(e.target.value)}
                  required
                />
              </div>
              <Button type="submit" className="w-full" disabled={forgotLoading}>
                {forgotLoading ? "Đang đặt lại..." : "Đặt lại mật khẩu"}
              </Button>
              <Button type="button" variant="ghost" className="w-full" onClick={handleBackToLogin}>
                <ArrowLeft className="size-4 mr-1" /> Quay lại đăng nhập
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
