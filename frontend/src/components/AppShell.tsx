import { NavLink, Outlet } from 'react-router';
import { roleRoutes } from '../app/RolePages';

export function AppShell() {
  return (
    <div className="app-layout">
      <aside className="sidebar">
        <NavLink to="/" className="brand"><span className="brand-mark">a.</span><span>attendly<small>CLASSROOM PLATFORM</small></span></NavLink>
        <div className="nav-heading">WORKSPACE PREVIEW</div>
        <nav aria-label="Role previews" className="side-nav">
          {roleRoutes.map((role) => <NavLink key={role.path} to={role.path} end className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}><span aria-hidden="true">{role.icon}</span>{role.label}</NavLink>)}
        </nav>
        <div className="sidebar-note"><span className="status-dot" /><span>Foundation phase<small>Account access arrives in Phase 2</small></span></div>
      </aside>
      <main className="workspace"><header className="topbar"><span>Attendly / <strong>Workspace</strong></span><span className="environment-pill"><span className="status-dot" /> Preview mode</span></header><div className="page-content"><Outlet /></div></main>
    </div>
  );
}
