import { Link, Link as RouterLink } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "../lib/api";

export const roleRoutes = [
  {
    label: "Admin",
    path: "/admin",
    description: "Institution overview",
    icon: "⌂",
  },
  {
    label: "Teacher",
    path: "/teacher",
    description: "Classes & sessions",
    icon: "▤",
  },
  {
    label: "Student",
    path: "/student",
    description: "My attendance",
    icon: "◎",
  },
  {
    label: "Parent",
    path: "/parent",
    description: "Linked children",
    icon: "♧",
  },
] as const;

export function AdminPage() {
  const health = useQuery({
    queryKey: ["api-health"],
    queryFn: () => apiRequest<{ status: string }>("/health"),
    retry: false,
  });
  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">ADMIN WORKSPACE</p>
          <h1>Institution overview</h1>
          <p>Manage users and academic structure for your institution.</p>
        </div>
      </div>
      {health.isPending ? (
        <div className="inline-state" role="status">
          Connecting to the Attendly API�
        </div>
      ) : health.isError ? (
        <div className="inline-state error-state" role="alert">
          <strong>Workspace service unavailable</strong>
          <span>{health.error.message}</span>
        </div>
      ) : (
        <div className="inline-state success-state" role="status">
          <span className="status-dot" /> API connected
        </div>
      )}
      <div className="admin-launch-grid">
        <RouterLink className="admin-launch-card" to="/admin/users/teachers">
          <span>01</span>
          <div>
            <strong>Manage users</strong>
            <small>Create teachers, students and parent links</small>
          </div>
          <b>?</b>
        </RouterLink>
        <RouterLink className="admin-launch-card" to="/admin/academics">
          <span>02</span>
          <div>
            <strong>Academic structure</strong>
            <small>Departments, years, classes, sections and subjects</small>
          </div>
          <b>?</b>
        </RouterLink>
        <RouterLink className="admin-launch-card" to="/admin/assignments">
          <span>03</span>
          <div>
            <strong>Teacher assignments</strong>
            <small>Link active teachers to subject offerings</small>
          </div>
          <b>?</b>
        </RouterLink>
      </div>
      <div className="callout">
        <span className="callout-icon">?</span>
        <span>
          <strong>Attendance setup comes later.</strong>
          <small>
            This phase covers academic records and admin user management.
          </small>
        </span>
      </div>
    </>
  );
}
export function DashboardPage({
  role,
}: {
  role: "Teacher" | "Student" | "Parent";
}) {
  const copy = {
    Teacher: {
      title: "Your classroom, at a glance.",
      text: "Your classes and attendance sessions will appear here when your institution is set up.",
    },
    Student: {
      title: "Your progress, all in one place.",
      text: "Your personal attendance summary and class updates will be available here.",
    },
    Parent: {
      title: "Stay connected to their day.",
      text: "Once linked by your institution, your children’s attendance updates will appear here.",
    },
  }[role];
  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">{role.toUpperCase()} WORKSPACE</p>
          <h1>{copy.title}</h1>
          <p>Welcome to your Attendly workspace.</p>
        </div>
      </div>
      <div className="callout">
        <span className="callout-icon">✳</span>
        <span>
          <strong>{role} workspace preview</strong>
          <small>
            This is the starting point for your role. Features will arrive in
            later phases.
          </small>
        </span>
      </div>
      <section className="panel">
        <div className="empty-state">
          <span className="empty-icon">⌁</span>
          <strong>Nothing to show just yet</strong>
          <p>{copy.text}</p>
        </div>
      </section>
    </>
  );
}

export function PlaceholderPage() {
  return (
    <section className="panel">
      <div className="empty-state">
        <span className="empty-icon">↗</span>
        <strong>This area is planned</strong>
        <p>
          Role navigation is in place. This page will arrive in a later phase.
        </p>
        <Link to="/" className="text-link">
          Back to role previews
        </Link>
      </div>
    </section>
  );
}
