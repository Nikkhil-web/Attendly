import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router";
import { AdminTable } from "./AdminComponents";
import { StudentManagementPage } from "./AdminPages";

const page = (data: unknown[]) => ({
  data,
  pagination: { page: 1, pageSize: 10, total: data.length, pageCount: 1 },
});
const envelope = (data: unknown) => ({
  success: true,
  data,
  meta: { requestId: "admin-frontend-test" },
});

function mockAdminLists() {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(String(input), "http://localhost");
      const pathname = url.pathname.replace("/api/v1", "");
      let responseData: unknown = page([]);
      if (pathname === "/admin/academic-years")
        responseData = page([{ id: "year-1", name: "2026-2027" }]);
      if (pathname === "/admin/classes")
        responseData = page([{ id: "class-1", name: "Grade 7" }]);
      if (pathname === "/admin/sections")
        responseData = page([{ id: "section-1", name: "A" }]);
      return new Response(JSON.stringify(envelope(responseData)), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }),
  );
}

function renderStudentPage() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const result = render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <StudentManagementPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { ...result, client };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("student registration wizard", () => {
  it("validates and advances through personal, guardian, and enrollment steps", async () => {
    mockAdminLists();
    const { client } = renderStudentPage();

    fireEvent.click(
      await screen.findByRole("button", { name: /register student/i }),
    );
    fireEvent.change(screen.getByLabelText("First name"), {
      target: { value: "Asha" },
    });
    fireEvent.change(screen.getByLabelText("Last name"), {
      target: { value: "Kumar" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(await screen.findByText("2. Guardian details")).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(await screen.findByText("3. Class and section")).toBeVisible();
    fireEvent.change(await screen.findByLabelText("Academic year"), {
      target: { value: "year-1" },
    });
    fireEvent.change(screen.getByLabelText("Class"), {
      target: { value: "class-1" },
    });
    await screen.findByRole("option", { name: "A" });
    fireEvent.change(screen.getByLabelText("Section"), {
      target: { value: "section-1" },
    });
    fireEvent.change(screen.getByLabelText("Enrollment start date"), {
      target: { value: "2026-12-14" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(await screen.findByText("4. Review")).toBeVisible();
    expect(screen.getByText(/Asha Kumar will be registered in Grade 7/)).toBeVisible();
    client.clear();
  });
});

describe("admin table selection states", () => {
  it("shows the empty state when there are no rows", () => {
    render(
      <AdminTable
        label="Empty test table"
        rows={[]}
        rowKey={(row: { id: string }) => row.id}
        columns={[]}
        emptyTitle="No matching records"
      />,
    );
    expect(screen.getByText("No matching records")).toBeVisible();
  });

  it("selects visible rows and runs the bulk action on those records", async () => {
    const onBulkAction = vi.fn();
    const rows = [{ id: "row-1", name: "First" }, { id: "row-2", name: "Second" }];
    function TableHarness() {
      const [selectedIds, setSelectedIds] = useState<string[]>([]);
      return (
        <AdminTable
          label="Selectable table"
          rows={rows}
          rowKey={(row) => row.id}
          selectedIds={selectedIds}
          onSelectedIdsChange={setSelectedIds}
          onBulkAction={onBulkAction}
          bulkActionLabel="Deactivate selected"
          columns={[{ key: "name", title: "Name", render: (row) => row.name }]}
        />
      );
    }
    render(<TableHarness />);
    fireEvent.click(screen.getByRole("checkbox", { name: "Select row row-1" }));
    expect(screen.getByText("1 selected")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Deactivate selected" }));
    await waitFor(() => expect(onBulkAction).toHaveBeenCalledWith([rows[0]]));
  });
});
