import { ReactNode } from "react";
import { NavLink, useNavigate } from "react-router";
import { LayoutDashboard, FilePlus, CalendarDays, Search, BookOpen, LogOut, GraduationCap, ClipboardList } from "lucide-react";
import { useAuth } from "../lib/auth";
import { Avatar, AvatarFallback } from "./ui/avatar";
import { Button } from "./ui/button";
import { Separator } from "./ui/separator";

const navItems = [
  { to: "/dashboard", label: "Tổng quan", icon: LayoutDashboard },
  { to: "/register", label: "Đăng ký tín chỉ", icon: FilePlus },
  { to: "/schedule", label: "Lịch học của tôi", icon: CalendarDays },
  { to: "/grades", label: "Bảng điểm", icon: ClipboardList },
  { to: "/search/class", label: "Tra cứu mã lớp", icon: Search },
  { to: "/search/course", label: "Tra cứu môn học", icon: BookOpen },
];

export function UserShell({ children }: { children: ReactNode }) {
  const { studentUser: user, logoutStudent: logout } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="flex h-full w-full bg-muted/30">
      <aside className="w-64 shrink-0 border-r bg-background flex flex-col">
        <div className="px-5 py-5 flex items-center gap-2">
          <div className="size-9 rounded-lg bg-primary text-primary-foreground flex items-center justify-center">
            <GraduationCap className="size-5" />
          </div>
          <div>
            <div className="leading-tight">HUST Credit</div>
            <div className="text-xs text-muted-foreground">Đăng ký tín chỉ</div>
          </div>
        </div>
        <Separator />
        <nav className="flex-1 p-3 space-y-1">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2 rounded-md transition-colors ${
                  isActive ? "bg-primary/10 text-primary" : "text-foreground/70 hover:bg-muted"
                }`
              }
            >
              <item.icon className="size-4" />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>
        <Separator />
        <div
          className="p-3 flex items-center gap-3 rounded-md cursor-pointer hover:bg-muted transition-colors mx-1 mb-1"
          onClick={() => navigate("/profile")}
          title="Xem hồ sơ cá nhân"
        >
          <Avatar>
            <AvatarFallback>{user?.name.split(" ").slice(-1)[0]?.[0] ?? "U"}</AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <div className="truncate text-sm font-medium">{user?.name}</div>
            <div className="text-xs text-muted-foreground truncate">{user?.studentCode}</div>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={(e) => {
              e.stopPropagation();
              logout();
              navigate("/login");
            }}
            title="Đăng xuất"
          >
            <LogOut className="size-4" />
          </Button>
        </div>
      </aside>
      <main className="flex-1 overflow-auto">
        <div className="max-w-6xl mx-auto p-6">{children}</div>
      </main>
    </div>
  );
}
