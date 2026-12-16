import {
  Link,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
} from "react-router";
import type { ReactNode } from "react";
import { useAuth, roleHome, type AppRole } from "./auth/AuthProvider";
import {
  ChangePasswordPage,
  ForgotPasswordPage,
  LoginPage,
  ResetPasswordPage,
} from "./auth/AuthPages";
import { AdminPage, DashboardPage, PlaceholderPage } from "./app/RolePages";
import { AppShell } from "./components/AppShell";
import { ErrorState, LoadingState } from "./components/ui";
import {
  AcademicManagementPage,
  AdminUsersLanding,
  ParentManagementPage,
  StudentManagementPage,
  TeacherAssignmentsPage,
  TeacherManagementPage,
} from "./admin/AdminPages";
import { FaceCapturePrototype } from "./admin/FaceCapturePrototype";
import { BiometricEnrollmentsPage } from "./admin/BiometricEnrollmentsPage";
import { AttendanceSettingsPage, ProjectorPage, StudentScanPage, TeacherManualReviewsPage, TeacherSessionDetailPage, TeacherSessionsPage } from "./app/AttendancePages";

function RequireAuth() {
  const { user, isLoading } = useAuth();
  const location = useLocation();
  if (isLoading) return <LoadingState label="Restoring your session…" />;
  if (!user)
    return (
      <Navigate
        to="/login"
        replace
        state={{
          from: { pathname: location.pathname, search: location.search },
        }}
      />
    );
  return <Outlet />;
}

function RequireRole({
  role,
  children,
}: {
  role: AppRole;
  children: ReactNode;
}) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== role) return <Navigate to={roleHome(user.role)} replace />;
  return children;
}

function HomeRedirect() {
  const { user, isLoading } = useAuth();
  if (isLoading) return <LoadingState label="Restoring your session…" />;
  return <Navigate to={user ? roleHome(user.role) : "/login"} replace />;
}

function UnknownPage() {
  const { user } = useAuth();
  if (user) return <Navigate to={roleHome(user.role)} replace />;
  return (
    <ErrorState title="Page not found">
      The page may have moved. <Link to="/login">Return to sign in</Link>.
    </ErrorState>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomeRedirect />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route element={<RequireAuth />}>
        <Route element={<AppShell />}>
          <Route
            path="/admin"
            element={
              <RequireRole role="ADMIN">
                <AdminPage />
              </RequireRole>
            }
          />
          <Route
            path="/admin/users"
            element={
              <RequireRole role="ADMIN">
                <AdminUsersLanding />
              </RequireRole>
            }
          />
          <Route
            path="/admin/users/teachers"
            element={
              <RequireRole role="ADMIN">
                <TeacherManagementPage />
              </RequireRole>
            }
          />
          <Route
            path="/admin/users/students"
            element={
              <RequireRole role="ADMIN">
                <StudentManagementPage />
              </RequireRole>
            }
          />
          <Route
            path="/admin/users/parents"
            element={
              <RequireRole role="ADMIN">
                <ParentManagementPage />
              </RequireRole>
            }
          />
          <Route
            path="/admin/academics"
            element={
              <RequireRole role="ADMIN">
                <AcademicManagementPage />
              </RequireRole>
            }
          />
          <Route
            path="/admin/assignments"
            element={
              <RequireRole role="ADMIN">
                <TeacherAssignmentsPage />
              </RequireRole>
            }
          />
          <Route
            path="/admin/face-enrollments"
            element={
              <RequireRole role="ADMIN">
                <BiometricEnrollmentsPage />
              </RequireRole>
            }
          />
          <Route
            path="/admin/face-prototype"
            element={
              <RequireRole role="ADMIN">
                <FaceCapturePrototype />
              </RequireRole>
            }
          />
          <Route
            path="/admin/attendance"
            element={
              <RequireRole role="ADMIN">
                <AttendanceSettingsPage />
              </RequireRole>
            }
          />
          <Route
            path="/admin/*"
            element={
              <RequireRole role="ADMIN">
                <PlaceholderPage />
              </RequireRole>
            }
          />
          <Route
            path="/teacher"
            element={
              <RequireRole role="TEACHER">
                <DashboardPage role="Teacher" />
              </RequireRole>
            }
          />
          <Route path="/teacher/sessions" element={<RequireRole role="TEACHER"><TeacherSessionsPage /></RequireRole>} />
          <Route path="/teacher/manual-reviews" element={<RequireRole role="TEACHER"><TeacherManualReviewsPage /></RequireRole>} />
          <Route path="/teacher/sessions/:id" element={<RequireRole role="TEACHER"><TeacherSessionDetailPage /></RequireRole>} />
          <Route path="/teacher/sessions/:id/projector" element={<RequireRole role="TEACHER"><ProjectorPage /></RequireRole>} />
          <Route path="/student/scan" element={<RequireRole role="STUDENT"><StudentScanPage /></RequireRole>} />
          <Route
            path="/teacher/*"
            element={
              <RequireRole role="TEACHER">
                <PlaceholderPage />
              </RequireRole>
            }
          />
          <Route
            path="/student"
            element={
              <RequireRole role="STUDENT">
                <DashboardPage role="Student" />
              </RequireRole>
            }
          />
          <Route
            path="/student/*"
            element={
              <RequireRole role="STUDENT">
                <PlaceholderPage />
              </RequireRole>
            }
          />
          <Route
            path="/parent"
            element={
              <RequireRole role="PARENT">
                <DashboardPage role="Parent" />
              </RequireRole>
            }
          />
          <Route
            path="/parent/*"
            element={
              <RequireRole role="PARENT">
                <PlaceholderPage />
              </RequireRole>
            }
          />
          <Route path="/change-password" element={<ChangePasswordPage />} />
        </Route>
      </Route>
      <Route path="*" element={<UnknownPage />} />
    </Routes>
  );
}
