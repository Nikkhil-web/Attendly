import { Link, Navigate, Route, Routes } from 'react-router';
import { AdminPage, DashboardPage, PlaceholderPage, roleRoutes } from './app/RolePages';
import { AppShell } from './components/AppShell';

function HomePage() {
  return (
    <main className="welcome">
      <p className="eyebrow">ATTENDLY · FOUNDATION</p>
      <h1>A clearer view<br />of every class.</h1>
      <p className="welcome-copy">Your attendance workspace is taking shape. Choose a role preview to explore the app shell.</p>
      <div className="role-grid">
        {roleRoutes.map(({ label, path, description, icon }) => (
          <Link className="role-card" key={path} to={path}>
            <span className="role-icon" aria-hidden="true">{icon}</span>
            <span><strong>{label}</strong><small>{description}</small></span>
            <span className="role-arrow" aria-hidden="true">↗</span>
          </Link>
        ))}
      </div>
      <p className="footnote"><span className="status-dot" /> Workspace foundation · Phase 1</p>
    </main>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route element={<AppShell />}>
        <Route path="/admin" element={<AdminPage />} />
        <Route path="/teacher" element={<DashboardPage role="Teacher" />} />
        <Route path="/student" element={<DashboardPage role="Student" />} />
        <Route path="/parent" element={<DashboardPage role="Parent" />} />
        <Route path="/admin/*" element={<PlaceholderPage />} />
        <Route path="/teacher/*" element={<PlaceholderPage />} />
        <Route path="/student/*" element={<PlaceholderPage />} />
        <Route path="/parent/*" element={<PlaceholderPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
