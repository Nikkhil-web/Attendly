import { Link, Link as RouterLink } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "../lib/api";

export const roleRoutes = [
  { label: "Admin", path: "/admin", description: "Institution overview", icon: "⌂" },
  { label: "Teacher", path: "/teacher", description: "Assigned classes", icon: "▤" },
  { label: "Student", path: "/student", description: "My class", icon: "◎" },
  { label: "Parent", path: "/parent", description: "Linked children", icon: "♧" },
] as const;

export function AdminPage() {
  const health = useQuery({ queryKey: ["api-health"], queryFn: () => apiRequest<{ status: string }>("/health"), retry: false });
  return <>
    <div className="page-heading"><div><p className="eyebrow">ADMIN WORKSPACE</p><h1>Institution overview</h1><p>Manage users and academic structure for your institution.</p></div></div>
    {health.isPending ? <div className="inline-state" role="status">Connecting to the Attendly API…</div> : health.isError ? <div className="inline-state error-state" role="alert"><strong>Workspace service unavailable</strong><span>{health.error.message}</span></div> : <div className="inline-state success-state" role="status"><span className="status-dot" /> API connected</div>}
    <div className="admin-launch-grid">
      <RouterLink className="admin-launch-card" to="/admin/users/teachers"><span>01</span><div><strong>Manage users</strong><small>Create teachers, students and parent links</small></div><b>→</b></RouterLink>
      <RouterLink className="admin-launch-card" to="/admin/academics"><span>02</span><div><strong>Academic structure</strong><small>Departments, years, classes, sections and subjects</small></div><b>→</b></RouterLink>
      <RouterLink className="admin-launch-card" to="/admin/assignments"><span>03</span><div><strong>Teacher assignments</strong><small>Link active teachers to subject offerings</small></div><b>→</b></RouterLink>
    </div>
  </>;
}

type Schedule = { dayOfWeek: number; startsAt: string; endsAt: string; room: string | null; classSubject: { subject: { name: string } } };
function ScheduleList({ rows }: { rows: Schedule[] }) {
  return rows.length ? <ul className="workspace-record-list">{rows.map((row, index) => <li key={`${row.dayOfWeek}-${row.startsAt}-${index}`}><strong>{["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][row.dayOfWeek]}</strong><span>{row.startsAt}–{row.endsAt} · {row.classSubject.subject.name}{row.room ? ` · ${row.room}` : ""}</span></li>)}</ul> : <p>No class periods scheduled.</p>;
}

export function DashboardPage({ role }: { role: "Teacher" | "Student" | "Parent" }) {
  const endpoint = role === "Teacher" ? "/admin/workspace/teacher" : role === "Student" ? "/admin/workspace/student" : "/admin/workspace/parent";
  const query = useQuery({ queryKey: ["workspace", role], queryFn: () => apiRequest<Record<string, any>>(endpoint), retry: false });
  return <>
    <div className="page-heading"><div><p className="eyebrow">{role.toUpperCase()} WORKSPACE</p><h1>{role === "Teacher" ? "Your assigned classes" : role === "Student" ? "Your class" : "Your linked children"}</h1><p>Records are limited to your account and current academic year.</p></div></div>
    {query.isPending ? <div className="inline-state" role="status">Loading your records…</div> : query.isError ? <div className="inline-state error-state" role="alert">{query.error.message}</div> : role === "Teacher" ? <div className="admin-launch-grid">{(query.data?.assignments ?? []).map((a: any) => <section className="admin-card" key={a.id}><h2>{a.class.name} · {a.section.name}</h2><p>{a.subject.name} · {a.academicYear.name}</p></section>)}{!query.data?.assignments?.length && <section className="admin-card"><p>No active assignments for the current year.</p></section>}</div> : role === "Student" ? <section className="admin-card">{query.data?.student ? <><h2>{query.data.student.firstName} {query.data.student.lastName} · {query.data.student.studentId}</h2>{query.data.student.enrollment ? <p>{query.data.student.enrollment.class.name} · Section {query.data.student.enrollment.section.name} · {query.data.student.enrollment.academicYear.name}</p> : <p>No current enrollment.</p>}<h3>Class schedule</h3><ScheduleList rows={query.data.schedule ?? []} /><h3>Guardians</h3>{query.data.student.guardians.length ? <ul>{query.data.student.guardians.map((g: any) => <li key={g.email}>{g.firstName} {g.lastName} · {g.relationship} · {g.email}</li>)}</ul> : <p>No linked guardians.</p>}</> : <p>No student profile is linked to this account.</p>}</section> : <div className="admin-launch-grid">{(query.data?.children ?? []).map((child: any) => <section className="admin-card" key={child.studentId}><h2>{child.firstName} {child.lastName}</h2><p>{child.studentId} · {child.relationship}{child.isPrimaryContact ? " · Primary contact" : ""}</p>{child.enrollment ? <p>{child.enrollment.class.name} · Section {child.enrollment.section.name} · {child.enrollment.academicYear.name}</p> : <p>No current enrollment.</p>}<h3>Class schedule</h3><ScheduleList rows={child.schedule ?? []} /></section>)}{!query.data?.children?.length && <section className="admin-card"><p>No children are linked to this account yet.</p></section>}</div>}
  </>;
}

export function PlaceholderPage() {
  return <section className="panel"><div className="empty-state"><span className="empty-icon">↗</span><strong>This area is planned</strong><p>More features will arrive in a later phase.</p><Link to="/" className="text-link">Back to role previews</Link></div></section>;
}
