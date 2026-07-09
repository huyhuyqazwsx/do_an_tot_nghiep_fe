import { BrowserRouter, Routes, Route, Navigate } from "react-router";
import { Toaster } from "./components/ui/sonner";
import { AuthProvider, useAuth } from "./lib/auth";
import { RegistrationProvider } from "./lib/registrationStore";
import { SemesterProvider } from "./lib/semesterStore";
import { UserShell } from "./components/UserShell";
import { AdminShell } from "./components/AdminShell";
import { LoginPage } from "./pages/Login";
import { DashboardPage } from "./pages/Dashboard";
import { RegisterPage } from "./pages/Register";
import { BatchResultPage } from "./pages/BatchResult";
import { MySchedulePage } from "./pages/MySchedule";
import { SearchClassPage } from "./pages/SearchClass";
import { SearchCoursePage } from "./pages/SearchCourse";
import { AdminLoginPage } from "./pages/admin/AdminLogin";
import { AdminDashboardPage } from "./pages/admin/AdminDashboard";
import { AdminCoursesPage } from "./pages/admin/AdminCourses";
import { AdminClassSectionsPage } from "./pages/admin/AdminClassSections";
import { AdminStudentsPage } from "./pages/admin/AdminStudents";
import { AdminGradesPage } from "./pages/admin/AdminGrades";
import { AdminSettingsPage } from "./pages/admin/AdminSettings";
import { AdminRegistrationSlotsPage } from "./pages/admin/AdminRegistrationSlots";
import { AdminProfilePage } from "./pages/admin/AdminProfile";
import { ProfilePage } from "./pages/Profile";
import { GradesPage } from "./pages/Grades";

function StudentRoute({ children }: { children: React.ReactNode }) {
  const { studentUser } = useAuth();
  if (!studentUser) return <Navigate to="/login" replace />;
  return <UserShell>{children}</UserShell>;
}

function AdminRoute({ children }: { children: React.ReactNode }) {
  const { adminUser } = useAuth();
  if (!adminUser) return <Navigate to="/admin/login" replace />;
  return <AdminShell>{children}</AdminShell>;
}

function StudentLoginGuard({ children }: { children: React.ReactNode }) {
  const { studentUser } = useAuth();
  if (studentUser) return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}

function AdminLoginGuard({ children }: { children: React.ReactNode }) {
  const { adminUser } = useAuth();
  if (adminUser) return <Navigate to="/admin" replace />;
  return <>{children}</>;
}

function RootRedirect() {
  const { studentUser, adminUser } = useAuth();
  if (studentUser) return <Navigate to="/dashboard" replace />;
  if (adminUser) return <Navigate to="/admin" replace />;
  return <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <div className="size-full">
      <AuthProvider>
        <SemesterProvider>
          <RegistrationProvider>
            <BrowserRouter>
            <Routes>
              <Route path="/" element={<RootRedirect />} />

              <Route path="/login" element={<StudentLoginGuard><LoginPage /></StudentLoginGuard>} />
              <Route path="/dashboard" element={<StudentRoute><DashboardPage /></StudentRoute>} />
              <Route path="/register" element={<StudentRoute><RegisterPage /></StudentRoute>} />
              <Route path="/batch/:batchId" element={<StudentRoute><BatchResultPage /></StudentRoute>} />
              <Route path="/schedule" element={<StudentRoute><MySchedulePage /></StudentRoute>} />
              <Route path="/search/class" element={<StudentRoute><SearchClassPage /></StudentRoute>} />
              <Route path="/search/course" element={<StudentRoute><SearchCoursePage /></StudentRoute>} />
              <Route path="/profile" element={<StudentRoute><ProfilePage /></StudentRoute>} />
              <Route path="/grades" element={<StudentRoute><GradesPage /></StudentRoute>} />

              <Route path="/admin/login" element={<AdminLoginGuard><AdminLoginPage /></AdminLoginGuard>} />
              <Route path="/admin" element={<AdminRoute><AdminDashboardPage /></AdminRoute>} />
              <Route path="/admin/courses" element={<AdminRoute><AdminCoursesPage /></AdminRoute>} />
              <Route path="/admin/class-sections" element={<AdminRoute><AdminClassSectionsPage /></AdminRoute>} />
              <Route path="/admin/registration-slots" element={<AdminRoute><AdminRegistrationSlotsPage /></AdminRoute>} />
              <Route path="/admin/students" element={<AdminRoute><AdminStudentsPage /></AdminRoute>} />
              <Route path="/admin/grades" element={<AdminRoute><AdminGradesPage /></AdminRoute>} />
              <Route path="/admin/settings" element={<AdminRoute><AdminSettingsPage /></AdminRoute>} />
              <Route path="/admin/profile" element={<AdminRoute><AdminProfilePage /></AdminRoute>} />

              <Route path="*" element={<RootRedirect />} />
            </Routes>
            </BrowserRouter>
            <Toaster position="top-right" richColors />
          </RegistrationProvider>
        </SemesterProvider>
      </AuthProvider>
    </div>
  );
}
