import { useState } from "react";
import { Link } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "../lib/api";
import { Toast } from "../components/ui";
import { AdminPageFrame, AdminTable, Pagination, useAdminList } from "./AdminComponents";
import type { BiometricEnrollment, Page } from "./admin-api";

function statusLabel(status: BiometricEnrollment["status"]) {
  return status.replaceAll("_", " ").toLowerCase().replace(/^./, (letter) => letter.toUpperCase());
}

export function BiometricEnrollmentsPage() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [busyId, setBusyId] = useState("");
  const queryClient = useQueryClient();
  const query = useAdminList<BiometricEnrollment>("biometric-enrollments", {
    page,
    pageSize: 10,
    search: search || undefined,
  });

  async function revoke(row: BiometricEnrollment) {
    if (!window.confirm(`Revoke face enrollment for ${row.firstName} ${row.lastName}? This removes the active template and withdraws its recorded consent.`)) return;
    setBusyId(row.id);
    setError("");
    setSuccess("");
    try {
      await apiRequest(`/students/${encodeURIComponent(row.id)}/face-enrollment/consent`, {
        method: "DELETE",
        body: JSON.stringify({ reasonCode: "ADMIN_REVOKED" }),
      });
      await queryClient.invalidateQueries({ queryKey: ["admin"] });
      setSuccess(`Face enrollment revoked for ${row.firstName} ${row.lastName}.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not revoke face enrollment. Try again.");
    } finally {
      setBusyId("");
    }
  }

  const data = query.data as Page<BiometricEnrollment> | undefined;
  return (
    <AdminPageFrame title="Face enrollments" description="Review student enrollment status and attempt history. Face templates are never shown here.">
      <div className="admin-toolbar">
        <label className="admin-search">
          <span className="sr-only">Search face enrollments</span>
          <input className="ui-input" type="search" placeholder="Search by student name or ID" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} />
        </label>
      </div>
      {error && <Toast variant="error">{error}</Toast>}
      {success && <Toast variant="success">{success}</Toast>}
      <section className="admin-card">
        {query.isPending && <p role="status">Loading enrollment records…</p>}
        {query.isError && <Toast variant="error">Enrollment records could not be loaded. Refresh and try again.</Toast>}
        {data && (
          <>
            <AdminTable
              label="Student face enrollment records"
              rows={data.data}
              rowKey={(row) => row.id}
              emptyTitle="No students found"
              emptyText="Try a different name or student ID."
              columns={[
                { key: "student", title: "Student", render: (row) => <><strong>{row.firstName} {row.lastName}</strong><small className="admin-cell-sub">{row.studentId}</small></> },
                { key: "status", title: "Enrollment status", render: (row) => <span className={`admin-badge admin-badge-${row.status.toLowerCase()}`}>{statusLabel(row.status)}</span> },
                { key: "version", title: "Template version", render: (row) => row.status === "ACTIVE" ? `v${row.templateVersion}` : "—" },
                { key: "attempts", title: "Recent attempts", render: (row) => row.attempts.length ? <ul className="biometric-attempt-list">{row.attempts.map((attempt) => <li key={attempt.id}><strong>{attempt.outcome === "SUCCEEDED" ? "Completed" : "Failed"}</strong><time dateTime={attempt.attemptedAt}>{new Date(attempt.attemptedAt).toLocaleString()}</time>{attempt.failureMessage && <span>{attempt.failureMessage}</span>}</li>)}</ul> : <span>No attempts recorded</span> },
                { key: "actions", title: "Actions", render: (row) => <div className="admin-row-actions"><Link to={`/admin/face-prototype?studentId=${encodeURIComponent(row.id)}`}>{row.status === "ACTIVE" ? "Re-enroll" : "Enroll"}</Link>{row.status === "ACTIVE" && <button disabled={busyId === row.id} onClick={() => void revoke(row)}>{busyId === row.id ? "Revoking…" : "Revoke"}</button>}</div> },
              ]}
            />
            <Pagination page={data.pagination.page} pageCount={data.pagination.pageCount} total={data.pagination.total} onPage={setPage} />
          </>
        )}
      </section>
    </AdminPageFrame>
  );
}
