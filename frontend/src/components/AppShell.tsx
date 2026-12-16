import { NavLink, Outlet, useNavigate } from "react-router";
import { roleRoutes } from "../app/RolePages";
import { useAuth } from "../auth/AuthProvider";

export function AppShell() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const role = roleRoutes.find(
    (item) => item.label.toUpperCase() === user?.role,
  );

  async function signOut() {
    try {
      await logout();
    } catch {
      /* The local session is cleared even if the server cannot be reached. */
    }
    navigate("/login", { replace: true });
  }

  return (
    <div className="app-layout">
      <aside className="sidebar">
        <NavLink to={role?.path ?? "/"} className="brand">
          <span className="brand-mark">a.</span>
          <span>
            attendly<small>CLASSROOM PLATFORM</small>
          </span>
        </NavLink>
        <div className="nav-heading">YOUR WORKSPACE</div>
        <nav aria-label="Your workspace" className="side-nav">
          {role && (
            <NavLink
              to={role.path}
              end
              className={({ isActive }) =>
                `nav-link${isActive ? " active" : ""}`
              }
            >
              <span aria-hidden="true">{role.icon}</span>
              {role.label} home
            </NavLink>
          )}
          {user?.role === "ADMIN" && (
            <>
              <NavLink
                to="/admin/users/teachers"
                className={({ isActive }) =>
                  `nav-link${isActive ? " active" : ""}`
                }
              >
                <span aria-hidden="true">♙</span>Users
              </NavLink>
              <NavLink
                to="/admin/academics"
                className={({ isActive }) =>
                  `nav-link${isActive ? " active" : ""}`
                }
              >
                <span aria-hidden="true">▦</span>Academics
              </NavLink>
              <NavLink
                to="/admin/assignments"
                className={({ isActive }) =>
                  `nav-link${isActive ? " active" : ""}`
                }
              >
                <span aria-hidden="true">↔</span>Assignments
              </NavLink>
              <NavLink to="/admin/attendance" className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}><span aria-hidden="true">◷</span>Attendance settings</NavLink>
            </>
          )}
          {user?.role === "TEACHER" && <NavLink to="/teacher/sessions" className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}><span aria-hidden="true">◷</span>Sessions</NavLink>}
          {user?.role === "TEACHER" && <NavLink to="/teacher/manual-reviews" className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}><span aria-hidden="true">✎</span>Manual reviews</NavLink>}
          {user?.role === "STUDENT" && <NavLink to="/student/scan" className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}><span aria-hidden="true">▦</span>Scan attendance</NavLink>}
          {user?.role === "ADMIN" && (
            <NavLink
              to="/admin/face-prototype"
              className={({ isActive }) =>
                `nav-link${isActive ? " active" : ""}`
              }
            >
              <span aria-hidden="true">◉</span>Face prototype
            </NavLink>
          )}
          <NavLink
            to="/change-password"
            className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}
          >
            <span aria-hidden="true">⌑</span>Change password
          </NavLink>
        </nav>
        <div className="sidebar-note">
          <span className="status-dot" />
          <span>
            Signed in as<small>{user?.email}</small>
          </span>
        </div>
      </aside>
      <main className="workspace">
        <header className="topbar">
          <span>
            Attendly / <strong>{role?.label ?? "Workspace"}</strong>
          </span>
          <div className="topbar-account">
            <span className="environment-pill">
              <span className="status-dot" /> Signed in
            </span>
            <button
              type="button"
              className="sign-out-button"
              onClick={() => void signOut()}
            >
              Sign out
            </button>
          </div>
        </header>
        <div className="page-content">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
