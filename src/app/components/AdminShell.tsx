import { ReactNode } from "react";
import { NavLink, useNavigate } from "react-router";
import {
  LayoutDashboard,
  BookOpen,
  Layers,
  Users,
  GraduationCap,
  Settings,
  LogOut,
  ShieldCheck,
  CalendarClock,
} from "lucide-react";
import { useAuth } from "../lib/auth";
import { Avatar, AvatarFallback } from "./ui/avatar";
import { Button } from "./ui/button";
import { Separator } from "./ui/separator";
import { Badge } from "./ui/badge";

const navItems = [
  { to: "/admin", label: "Tổng quan", icon: LayoutDashboard, end: true },
  { to: "/admin/courses", label: "Môn học", icon: BookOpen },
  { to: "/admin/class-sections", label: "Lớp học phần", icon: Layers },
  { to: "/admin/registration-slots", label: "Khung đăng ký", icon: CalendarClock },
  { to: "/admin/students", label: "Sinh viên", icon: Users },
  { to: "/admin/grades", label: "Điểm", icon: GraduationCap },
  { to: "/admin/settings", label: "Cài đặt", icon: Settings },
];

export function AdminShell({ children }: { children: ReactNode }) {
  const { adminUser: user, logoutAdmin: logout } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="flex h-full w-full bg-muted/30">
      <aside className="w-64 shrink-0 border-r bg-background flex flex-col">
        <div className="px-5 py-5 flex items-center gap-2">
          <div className="size-9 rounded-lg bg-foreground text-background flex items-center justify-center">
            <ShieldCheck className="size-5" />
          </div>
          <div>
            <div className="leading-tight">HUST Credit</div>
            <div className="text-xs text-muted-foreground">Bảng điều khiển Admin</div>
          </div>
        </div>
        <Separator />
        <nav className="flex-1 p-3 space-y-1 overflow-auto">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2 rounded-md transition-colors ${
                  isActive ? "bg-foreground/10 text-foreground" : "text-foreground/70 hover:bg-muted"
                }`
              }
            >
              <item.icon className="size-4" />
              <span className="flex-1">{item.label}</span>
            </NavLink>
          ))}
        </nav>
        <Separator />
        <div
          className="p-3 flex items-center gap-3 rounded-md cursor-pointer hover:bg-muted transition-colors m-2"
          onClick={() => navigate("/admin/profile")}
          title="Xem hồ sơ cá nhân"
        >
          <Avatar>
            <AvatarFallback>{user?.name?.split(" ").slice(-1)[0]?.[0] ?? "A"}</AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0 text-left">
            <div className="truncate flex items-center gap-1.5 font-medium">
              {user?.name}
              <Badge variant="secondary" className="px-1.5 py-0 font-normal">Admin</Badge>
            </div>
            <div className="text-xs text-muted-foreground truncate">{user?.role}</div>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={(e) => {
              e.stopPropagation();
              logout();
              navigate("/admin/login");
            }}
            title="Đăng xuất"
          >
            <LogOut className="size-4" />
          </Button>
        </div>
      </aside>
      <main className="flex-1 overflow-auto">
        <div className="max-w-7xl mx-auto p-6">{children}</div>
      </main>
    </div>
  );
}
