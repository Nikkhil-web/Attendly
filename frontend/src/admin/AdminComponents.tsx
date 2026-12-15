import { useEffect, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError } from "../lib/api";
import { apiRequest } from "../lib/api";
import {
  Button,
  EmptyState,
  ErrorState,
  LoadingState,
  Modal,
  Toast,
} from "../components/ui";
import { list, type ListParams, type Page } from "./admin-api";

export function AdminNav() {
  return (
    <nav className="admin-nav" aria-label="Admin management">
      <NavLink to="/admin/users/teachers">Users</NavLink>
      <NavLink to="/admin/academics">Academics</NavLink>
      <NavLink to="/admin/assignments">Teacher assignments</NavLink>
      <NavLink to="/admin/face-prototype">Face prototype</NavLink>
      <NavLink to="/admin/face-enrollments">Face enrollments</NavLink>
      <NavLink to="/admin/attendance">Attendance</NavLink>
    </nav>
  );
}

export function AdminPageFrame({
  title,
  description,
  action,
  children,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <>
      <AdminNav />
      <div className="admin-page-heading">
        <div>
          <p className="eyebrow">ADMIN WORKSPACE</p>
          <h1>{title}</h1>
          <p>{description}</p>
        </div>
        {action}
      </div>
      {children}
    </>
  );
}

export function useAdminList<T>(path: string, params: ListParams) {
  return useQuery({
    queryKey: ["admin", path, params],
    queryFn: () => list<T>(path, params),
    retry: false,
  });
}

export function AdminTable<T>({
  label,
  columns,
  rows,
  rowKey,
  emptyTitle = "No records found",
  emptyText = "Try changing your search or add a new record.",
  selectedIds = [],
  onSelectedIdsChange,
  onBulkAction,
  bulkActionLabel = "Apply to selected",
}: {
  label: string;
  columns: Array<{
    key: string;
    title: string;
    render: (row: T) => ReactNode;
    sortable?: boolean;
  }>;
  rows: T[];
  rowKey: (row: T) => string;
  emptyTitle?: string;
  emptyText?: string;
  selectedIds?: string[];
  onSelectedIdsChange?: (ids: string[]) => void;
  onBulkAction?: (rows: T[]) => void;
  bulkActionLabel?: string;
}) {
  if (!rows.length)
    return <EmptyState title={emptyTitle}>{emptyText}</EmptyState>;
  return (
    <>
    {onBulkAction && selectedIds.length > 0 && (
      <div className="admin-bulk-actions">
        <span>{selectedIds.length} selected</span>
        <Button variant="secondary" onClick={() => onBulkAction(rows.filter((row) => selectedIds.includes(rowKey(row))))}>
          {bulkActionLabel}
        </Button>
      </div>
    )}
    <div className="ui-table-wrap">
      <table aria-label={label}>
        <thead>
          <tr>
            {onSelectedIdsChange && <th><input aria-label="Select all rows on this page" type="checkbox" checked={rows.length > 0 && rows.every((row) => selectedIds.includes(rowKey(row)))} onChange={(event) => onSelectedIdsChange(event.target.checked ? [...new Set([...selectedIds, ...rows.map(rowKey)])] : selectedIds.filter((id) => !rows.some((row) => rowKey(row) === id)))} /></th>}
            {columns.map((column) => (
              <th key={column.key}>{column.title}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)}>
              {onSelectedIdsChange && <td><input aria-label={`Select row ${rowKey(row)}`} type="checkbox" checked={selectedIds.includes(rowKey(row))} onChange={(event) => onSelectedIdsChange(event.target.checked ? [...selectedIds, rowKey(row)] : selectedIds.filter((id) => id !== rowKey(row)))} /></td>}
              {columns.map((column) => (
                <td key={column.key}>{column.render(row)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    </>
  );
}

export function AdminListToolbar({
  search,
  setSearch,
  accountStatus,
  setAccountStatus,
  active,
  setActive,
}: {
  search: string;
  setSearch: (value: string) => void;
  accountStatus?: string;
  setAccountStatus?: (value: string) => void;
  active?: string;
  setActive?: (value: string) => void;
}) {
  return (
    <div className="admin-toolbar">
      <label className="admin-search">
        <span className="sr-only">Search records</span>
        <input
          className="ui-input"
          type="search"
          placeholder="Search by name, ID or email"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </label>
      {setAccountStatus && (
        <label className="admin-filter">
          <span className="sr-only">Account status</span>
          <select
            className="ui-input"
            value={accountStatus ?? ""}
            onChange={(e) => setAccountStatus(e.target.value)}
          >
            <option value="">All account statuses</option>
            <option value="INVITED">Invited</option>
            <option value="ACTIVE">Active</option>
            <option value="SUSPENDED">Suspended</option>
            <option value="DEACTIVATED">Deactivated</option>
          </select>
        </label>
      )}
      {setActive && (
        <label className="admin-filter">
          <span className="sr-only">Record status</span>
          <select
            className="ui-input"
            value={active ?? ""}
            onChange={(e) => setActive(e.target.value)}
          >
            <option value="">All records</option>
            <option value="true">Active only</option>
            <option value="false">Inactive only</option>
          </select>
        </label>
      )}
    </div>
  );
}

export function Pagination({
  page,
  pageCount,
  total,
  onPage,
}: {
  page: number;
  pageCount: number;
  total: number;
  onPage: (page: number) => void;
}) {
  return (
    <div className="admin-pagination">
      <span>
        {total} records · Page {page} of {Math.max(pageCount, 1)}
      </span>
      <div>
        <Button
          variant="secondary"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
        >
          Previous
        </Button>
        <Button
          variant="secondary"
          disabled={page >= pageCount}
          onClick={() => onPage(page + 1)}
        >
          Next
        </Button>
      </div>
    </div>
  );
}

export function AdminListState({
  isPending,
  isError,
  error,
  onRetry,
}: {
  isPending: boolean;
  isError: boolean;
  error: Error | null;
  onRetry: () => void;
}) {
  if (isPending) return <LoadingState label="Loading records…" />;
  if (isError)
    return (
      <div className="admin-state-stack">
        <ErrorState
          title={
            error instanceof ApiError && error.status === 403
              ? "You don’t have access to this list"
              : "Could not load records"
          }
        >
          {error?.message ?? "The request failed."}
        </ErrorState>
        <Button variant="secondary" onClick={onRetry}>
          Try again
        </Button>
      </div>
    );
  return null;
}

export function useAdminFilters() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [active, setActive] = useState("");
  const [accountStatus, setAccountStatus] = useState("");
  useEffect(() => {
    setPage(1);
  }, [search, active, accountStatus]);
  return {
    search,
    setSearch,
    page,
    setPage,
    active,
    setActive,
    accountStatus,
    setAccountStatus,
    params: {
      search: search || undefined,
      page,
      pageSize: 10,
      active: active === "" ? undefined : active === "true",
      accountStatus: accountStatus
        ? (accountStatus as ListParams["accountStatus"])
        : undefined,
    },
  };
}

export function AdminMutation({
  children,
  onSuccess,
  className = "",
}: {
  children: ReactNode;
  onSuccess: string;
  className?: string;
}) {
  const client = useQueryClient();
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function run(operation: () => Promise<unknown>) {
    setError("");
    setMessage("");
    setBusy(true);
    try {
      await operation();
      await client.invalidateQueries({ queryKey: ["admin"] });
      setMessage(onSuccess);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "The request failed. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className={className} data-busy={busy || undefined}>
      {error && <Toast variant="error">{error}</Toast>}
      {message && <Toast variant="success">{message}</Toast>}
      {typeof children === "function"
        ? (
            children as (
              execute: (operation: () => Promise<unknown>) => Promise<void>,
              isBusy: boolean,
            ) => ReactNode
          )(run, busy)
        : children}
    </div>
  );
}

export function AdminModalForm({
  title,
  children,
  onClose,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
}) {
  return (
    <Modal title={title} onClose={onClose}>
      <div className="admin-modal-body">{children}</div>
    </Modal>
  );
}

export function FormError({ error }: { error: string }) {
  return error ? (
    <p className="ui-field-error" role="alert">
      {error}
    </p>
  ) : null;
}

export function useAdminMutation() {
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  async function run(operation: () => Promise<unknown>, message: string) {
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      await operation();
      await queryClient.invalidateQueries({ queryKey: ["admin"] });
      setSuccess(message);
      return true;
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "The request failed. Please try again.",
      );
      return false;
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, success, run, setError, setSuccess };
}

export function usePagedParams(
  search: string,
  page: number,
  extra: ListParams = {},
) {
  return { page, pageSize: 10, search: search || undefined, ...extra };
}

export function useApiOptions<T extends { id: string }>(
  path: string,
  queryKey: string,
) {
  return useQuery({
    queryKey: ["admin", "options", queryKey],
    queryFn: async () =>
      (await list<T>(path, { pageSize: 100, active: true })).data,
    retry: false,
  });
}

export function useParentStudentLink(
  parentId: string,
  studentId: string,
  value: unknown,
) {
  return apiRequest(`/admin/parents/${encodeURIComponent(parentId)}/children`, {
    method: "POST",
    body: JSON.stringify(value ?? { studentId }),
  });
}

export function usePageChange() {
  const location = useLocation();
  const navigate = useNavigate();
  return (page: number) => {
    const params = new URLSearchParams(location.search);
    params.set("page", String(page));
    navigate(`${location.pathname}?${params}`);
  };
}

export function parsePage(search: string) {
  return Math.max(1, Number(new URLSearchParams(search).get("page")) || 1);
}

export function AdminSectionTabs({
  items,
}: {
  items: Array<{ to: string; label: string }>;
}) {
  return (
    <nav className="admin-tabs" aria-label="User management sections">
      {items.map((item) => (
        <NavLink key={item.to} to={item.to}>
          {item.label}
        </NavLink>
      ))}
    </nav>
  );
}

export function AdminBackLink({
  to,
  children,
}: {
  to: string;
  children: ReactNode;
}) {
  return (
    <Link className="text-link admin-back-link" to={to}>
      {children}
    </Link>
  );
}

export function useListResponse<T>(query: { data?: Page<T> }) {
  return query.data?.data ?? [];
}
