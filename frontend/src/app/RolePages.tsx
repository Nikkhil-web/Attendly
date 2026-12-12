import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '../lib/api';

export const roleRoutes = [
  { label: 'Admin', path: '/admin', description: 'Institution overview', icon: '⌂' },
  { label: 'Teacher', path: '/teacher', description: 'Classes & sessions', icon: '▤' },
  { label: 'Student', path: '/student', description: 'My attendance', icon: '◎' },
  { label: 'Parent', path: '/parent', description: 'Linked children', icon: '♧' },
] as const;

export function AdminPage() {
  const health = useQuery({ queryKey: ['api-health'], queryFn: () => apiRequest<{ status: string }>('/health'), retry: false });
  return <><div className="page-heading"><div><p className="eyebrow">ADMIN WORKSPACE</p><h1>Good morning, Admin</h1><p>Here’s what’s happening across your institution.</p></div><button className="button button-primary" disabled title="Administration actions arrive in Phase 3">+ Add user <span>Phase 3</span></button></div>{health.isPending ? <div className="inline-state" role="status">Connecting to the Attendly API…</div> : health.isError ? <div className="inline-state error-state" role="alert"><strong>Workspace service unavailable</strong><span>{health.error.message}</span></div> : <div className="inline-state success-state" role="status"><span className="status-dot" /> API connected</div>}<div className="callout"><span className="callout-icon">✳</span><span><strong>Your workspace is ready to take shape.</strong><small>Once connected, your institution’s attendance overview will appear here.</small></span></div><div className="metric-grid"><Metric icon="▤" label="Classes" value="—" note="Classes will appear here" /><Metric icon="◎" label="Students" value="—" note="Your student count" /><Metric icon="◷" label="Attendance today" value="—" note="Today’s attendance rate" /></div><section className="panel"><div className="panel-heading"><div><h2>Recent activity</h2><p>A record of what’s happening in your workspace</p></div><span className="subtle-label">UPDATES</span></div><div className="empty-state"><span className="empty-icon">⌁</span><strong>No activity yet</strong><p>When your institution starts using Attendly, updates will show here.</p></div></section></>;
}

function Metric({ icon, label, value, note }: { icon: string; label: string; value: string; note: string }) {
  return <article className="metric-card"><div className="metric-top"><span className="metric-icon">{icon}</span><span className="metric-caption">{label}</span></div><strong className="metric-value">{value}</strong><span className="metric-note">{note}</span></article>;
}

export function DashboardPage({ role }: { role: 'Teacher' | 'Student' | 'Parent' }) {
  const copy = {
    Teacher: { title: 'Your classroom, at a glance.', text: 'Your classes and attendance sessions will appear here when your institution is set up.' },
    Student: { title: 'Your progress, all in one place.', text: 'Your personal attendance summary and class updates will be available here.' },
    Parent: { title: 'Stay connected to their day.', text: 'Once linked by your institution, your children’s attendance updates will appear here.' },
  }[role];
  return <><div className="page-heading"><div><p className="eyebrow">{role.toUpperCase()} WORKSPACE</p><h1>{copy.title}</h1><p>Welcome to your Attendly workspace.</p></div></div><div className="callout"><span className="callout-icon">✳</span><span><strong>{role} workspace preview</strong><small>This is the starting point for your role. Features will arrive in later phases.</small></span></div><section className="panel"><div className="empty-state"><span className="empty-icon">⌁</span><strong>Nothing to show just yet</strong><p>{copy.text}</p></div></section></>;
}

export function PlaceholderPage() {
  return <section className="panel"><div className="empty-state"><span className="empty-icon">↗</span><strong>This area is planned</strong><p>Role navigation is in place. This page will arrive in a later phase.</p><Link to="/" className="text-link">Back to role previews</Link></div></section>;
}
