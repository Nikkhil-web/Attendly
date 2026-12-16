import { useEffect, useState, type FormEvent } from "react";
import { Navigate } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "../lib/api";
import { Button, EmptyState, FormField, Input, Toast } from "../components/ui";
import {
  AdminListState,
  AdminListToolbar,
  AdminModalForm,
  AdminPageFrame,
  AdminSectionTabs,
  AdminTable,
  Pagination,
  useAdminFilters,
  useAdminList,
  useAdminMutation,
  useApiOptions,
  useListResponse,
  usePageChange,
} from "./AdminComponents";
import {
  assignTeacher,
  create,
  createOffering,
  deactivate,
  deleteOffering,
  list,
  linkChild,
  registerStudent,
  setAssignmentActive,
  unlinkChild,
  update,
  type AcademicYear,
  type Assignment,
  type ClassRecord,
  type Department,
  type Offering,
  type Parent,
  type Section,
  type Student,
  type Subject,
  type Teacher,
} from "./admin-api";

function StatusBadge({ value }: { value: string }) {
  return (
    <span className={`admin-badge admin-badge-${value.toLowerCase()}`}>
      {value.replaceAll("_", " ")}
    </span>
  );
}
function FieldSelect({
  id,
  name,
  label,
  value,
  onChange,
  options,
  required = true,
  placeholder,
}: {
  id: string;
  name?: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ id: string; label: string }>;
  required?: boolean;
  placeholder: string;
}) {
  const [selectedValue, setSelectedValue] = useState(value);
  useEffect(() => {
    if (value) setSelectedValue(value);
  }, [value]);
  const fieldName = name ?? ({
    "teacher-department": "departmentId",
    "parent-child-student": "studentId",
    "academic-institution": "institutionId",
    "class-department": "departmentId",
    "section-class": "classId",
    "section-year": "academicYearId",
    "offering-class": "classId",
    "offering-section": "sectionId",
    "offering-subject": "subjectId",
    "term-year": "academicYearId",
    "assignment-teacher": "teacherId",
    "assignment-offering": "classSubjectId",
    "assignment-year": "academicYearId",
  } as Record<string, string>)[id];
  return (
    <FormField label={label} htmlFor={id}>
      <select
        className="ui-input"
        id={id}
        name={fieldName}
        value={value || selectedValue}
        required={required}
        onChange={(e) => {
          setSelectedValue(e.target.value);
          onChange(e.target.value);
        }}
      >
        <option value="">{placeholder}</option>
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.label}
          </option>
        ))}
      </select>
    </FormField>
  );
}
function UserTabs() {
  return (
    <AdminSectionTabs
      items={[
        { to: "/admin/users/teachers", label: "Teachers" },
        { to: "/admin/users/students", label: "Students" },
        { to: "/admin/users/parents", label: "Parents" },
      ]}
    />
  );
}

export function AdminUsersLanding() {
  return <Navigate to="/admin/users/teachers" replace />;
}

export function TeacherManagementPage() {
  const filters = useAdminFilters();
  const query = useAdminList<Teacher>("teachers", {
    ...filters.params,
    departmentId: undefined,
  });
  const pageChange = usePageChange();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Teacher | null>(null);
  const [departmentId, setDepartmentId] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const mutation = useAdminMutation();
  const departments = useApiOptions<Department>("departments", "departments");
  const rows = useListResponse(query);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const payload = {
      firstName: String(data.get("firstName")),
      lastName: String(data.get("lastName")),
      staffId: String(data.get("staffId")),
      departmentId: String(data.get("departmentId")) || null,
      phone: String(data.get("phone")) || null,
      ...(editing
        ? {}
        : {
            email: String(data.get("email")),
            ...(data.get("email") ? {} : {}),
          }),
    };
    const ok = await mutation.run(
      () =>
        editing
          ? update("teachers", editing.id, payload)
          : create("teachers", payload),
      editing
        ? "Teacher details updated."
        : "Teacher account created. They can use password reset to set a password.",
    );
    if (ok) {
      setOpen(false);
      setEditing(null);
    }
  }
  async function deactivateTeacher(teacher: Teacher) {
    if (
      !window.confirm(
        `Deactivate ${teacher.firstName} ${teacher.lastName}? Their active sessions will be revoked.`,
      )
    )
      return;
    await mutation.run(
      () => deactivate("teachers", teacher.id),
      "Teacher deactivated.",
    );
  }
  async function bulkDeactivateTeachers(selected: Teacher[]) {
    const eligible = selected.filter((teacher) => teacher.user.status !== "DEACTIVATED");
    if (!eligible.length || !window.confirm(`Deactivate ${eligible.length} selected teacher account(s)?`)) return;
    const ok = await mutation.run(() => Promise.all(eligible.map((teacher) => deactivate("teachers", teacher.id))), `${eligible.length} teacher account(s) deactivated.`);
    if (ok) setSelectedIds([]);
  }
  return (
    <AdminPageFrame
      title="Teachers"
      description="Create and manage staff accounts and departments."
      action={
        <Button
          onClick={() => {
            setEditing(null);
            setOpen(true);
          }}
        >
          + Add teacher
        </Button>
      }
    >
      <UserTabs />
      {mutation.error && <Toast variant="error">{mutation.error}</Toast>}
      {mutation.success && <Toast variant="success">{mutation.success}</Toast>}
      <AdminListToolbar
        search={filters.search}
        setSearch={filters.setSearch}
        accountStatus={filters.accountStatus}
        setAccountStatus={filters.setAccountStatus}
        active={filters.active}
        setActive={filters.setActive}
      />
      <section className="admin-card">
        <AdminListState
          isPending={query.isPending}
          isError={query.isError}
          error={query.error}
          onRetry={() => void query.refetch()}
        />
        {query.data && (
          <>
            <AdminTable
              label="Teacher accounts"
              rows={rows}
              rowKey={(row) => row.id}
              selectedIds={selectedIds}
              onSelectedIdsChange={setSelectedIds}
              onBulkAction={bulkDeactivateTeachers}
              bulkActionLabel="Deactivate selected"
              emptyTitle="No teachers yet"
              columns={[
                {
                  key: "name",
                  title: "Teacher",
                  render: (row) => (
                    <>
                      <strong>
                        {row.firstName} {row.lastName}
                      </strong>
                      <small className="admin-cell-sub">{row.user.email}</small>
                    </>
                  ),
                },
                {
                  key: "staff",
                  title: "Staff ID",
                  render: (row) => row.staffId,
                },
                {
                  key: "department",
                  title: "Department",
                  render: (row) => row.department?.name ?? "—",
                },
                {
                  key: "status",
                  title: "Account status",
                  render: (row) => <StatusBadge value={row.user.status} />,
                },
                {
                  key: "actions",
                  title: "Actions",
                  render: (row) => (
                    <div className="admin-row-actions">
                      <button
                        onClick={() => {
                          setEditing(row);
                          setOpen(true);
                        }}
                      >
                        Edit
                      </button>
                      {row.user.status !== "DEACTIVATED" && (
                        <button
                          className="admin-danger-link"
                          onClick={() => void deactivateTeacher(row)}
                        >
                          Deactivate
                        </button>
                      )}
                    </div>
                  ),
                },
              ]}
            />
            <Pagination
              page={query.data.pagination.page}
              pageCount={query.data.pagination.pageCount}
              total={query.data.pagination.total}
              onPage={pageChange}
            />
          </>
        )}
      </section>
      {open && (
        <AdminModalForm
          title={editing ? "Edit teacher" : "Create teacher"}
          onClose={() => setOpen(false)}
        >
          <form onSubmit={submit}>
            {!editing && (
              <FormField
                label="Email address"
                htmlFor="teacher-email"
                hint="The admin provisions this address before creating the account."
              >
                <Input id="teacher-email" name="email" type="email" required />
              </FormField>
            )}
            <div className="admin-form-grid">
              <FormField label="First name" htmlFor="teacher-first">
                <Input
                  id="teacher-first"
                  name="firstName"
                  defaultValue={editing?.firstName}
                  required
                />
              </FormField>
              <FormField label="Last name" htmlFor="teacher-last">
                <Input
                  id="teacher-last"
                  name="lastName"
                  defaultValue={editing?.lastName}
                  required
                />
              </FormField>
            </div>
            <div className="admin-form-grid">
              <FormField label="Staff ID" htmlFor="teacher-staff">
                <Input
                  id="teacher-staff"
                  name="staffId"
                  defaultValue={editing?.staffId}
                  required
                />
              </FormField>
              <FieldSelect
                id="teacher-department"
                label="Department"
                value={departmentId || editing?.department?.id || ""}
                onChange={setDepartmentId}
                options={(departments.data ?? []).map((row) => ({
                  id: row.id,
                  label: row.name,
                }))}
                required={false}
                placeholder="No department"
              />
            </div>
            <FormField label="Phone" htmlFor="teacher-phone">
              <Input
                id="teacher-phone"
                name="phone"
                type="tel"
                defaultValue={editing?.phone ?? ""}
              />
            </FormField>
            <p className="admin-form-note">
              New accounts are invited. The user sets their own password through
              the password reset flow.
            </p>
            {mutation.error && <Toast variant="error">{mutation.error}</Toast>}
            <div className="admin-form-actions">
              <Button
                variant="secondary"
                type="button"
                onClick={() => setOpen(false)}
              >
                Cancel
              </Button>
              <Button disabled={mutation.busy}>
                {mutation.busy
                  ? "Saving…"
                  : editing
                    ? "Save changes"
                    : "Create teacher"}
              </Button>
            </div>
          </form>
        </AdminModalForm>
      )}
    </AdminPageFrame>
  );
}

export function StudentManagementPage() {
  const filters = useAdminFilters();
  const query = useAdminList<Student>("students", {
    ...filters.params,
    departmentId: undefined,
  });
  const pageChange = usePageChange();
  const [wizard, setWizard] = useState(false);
  const [selected, setSelected] = useState<Student | null>(null);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const mutation = useAdminMutation();
  async function deactivateStudent(student: Student) {
    if (
      !window.confirm(
        `Deactivate ${student.firstName} ${student.lastName}? This withdraws the student and revokes active sessions.`,
      )
    )
      return;
    await mutation.run(
      () => deactivate("students", student.id),
      "Student deactivated.",
    );
  }
  async function bulkDeactivateStudents(selectedRows: Student[]) {
    const eligible = selectedRows.filter((student) => student.user.status !== "DEACTIVATED");
    if (!eligible.length || !window.confirm(`Deactivate ${eligible.length} selected student account(s)?`)) return;
    const ok = await mutation.run(() => Promise.all(eligible.map((student) => deactivate("students", student.id))), `${eligible.length} student account(s) deactivated.`);
    if (ok) setSelectedIds([]);
  }
  return (
    <AdminPageFrame
      title="Students"
      description="Register students, review their enrollment history and guardian links."
      action={
        <Button onClick={() => setWizard(true)}>+ Register student</Button>
      }
    >
      <UserTabs />
      {mutation.error && <Toast variant="error">{mutation.error}</Toast>}
      {mutation.success && <Toast variant="success">{mutation.success}</Toast>}
      <AdminListToolbar
        search={filters.search}
        setSearch={filters.setSearch}
        accountStatus={filters.accountStatus}
        setAccountStatus={filters.setAccountStatus}
      />
      <section className="admin-card">
        <AdminListState
          isPending={query.isPending}
          isError={query.isError}
          error={query.error}
          onRetry={() => void query.refetch()}
        />
        {query.data && (
          <>
            <AdminTable
              label="Student records"
              rows={query.data.data}
              rowKey={(row) => row.id}
              selectedIds={selectedIds}
              onSelectedIdsChange={setSelectedIds}
              onBulkAction={bulkDeactivateStudents}
              bulkActionLabel="Deactivate selected"
              emptyTitle="No students registered"
              columns={[
                {
                  key: "student",
                  title: "Student",
                  render: (row) => (
                    <button
                      className="admin-name-button"
                      onClick={() => setSelected(row)}
                    >
                      <strong>
                        {row.firstName} {row.lastName}
                      </strong>
                      <small className="admin-cell-sub">
                        {row.studentId} · {row.user.email}
                      </small>
                    </button>
                  ),
                },
                {
                  key: "class",
                  title: "Current enrollment",
                  render: (row) => {
                    const enrollment = row.enrollments.find(
                      (item) => item.status === "ACTIVE",
                    );
                    return enrollment
                      ? `${enrollment.class.name} · ${enrollment.section.name} · ${enrollment.academicYear.name}`
                      : "Not enrolled";
                  },
                },
                {
                  key: "dateOfBirth",
                  title: "Date of birth",
                  render: (row) => formatStudentDate(row.dateOfBirth),
                },
                {
                  key: "guardian",
                  title: "Guardians",
                  render: (row) =>
                    row.parentLinks.length
                      ? row.parentLinks
                          .map(
                            (link) =>
                              `${link.parent.firstName} ${link.parent.lastName}`,
                          )
                          .join(", ")
                      : "No linked guardian",
                },
                {
                  key: "status",
                  title: "Status",
                  render: (row) => <StatusBadge value={row.user.status} />,
                },
                {
                  key: "edit",
                  title: "Edit details",
                  render: (row) => <button onClick={() => setEditingStudent(row)}>Edit</button>,
                },
                {
                  key: "action",
                  title: "Actions",
                  render: (row) =>
                    row.user.status !== "DEACTIVATED" ? (
                      <button
                        className="admin-danger-link"
                        onClick={() => void deactivateStudent(row)}
                      >
                        Deactivate
                      </button>
                    ) : (
                      "—"
                    ),
                },
              ]}
            />
            <Pagination
              page={query.data.pagination.page}
              pageCount={query.data.pagination.pageCount}
              total={query.data.pagination.total}
              onPage={pageChange}
            />
          </>
        )}
      </section>
      {wizard && (
        <StudentRegistrationWizard
          onClose={() => setWizard(false)}
          onRegistered={() => {
            setWizard(false);
            void query.refetch();
          }}
        />
      )}
      {selected && (
        <StudentProfileDrawer
          student={selected}
          onClose={() => setSelected(null)}
          onEdit={() => { setEditingStudent(selected); setSelected(null); }}
        />
      )}
      {editingStudent && <StudentEditModal student={editingStudent} onClose={() => setEditingStudent(null)} onSaved={() => setEditingStudent(null)} />}
    </AdminPageFrame>
  );
}

function StudentRegistrationWizard({
  onClose,
  onRegistered,
}: {
  onClose: () => void;
  onRegistered: () => void;
}) {
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const mutation = useAdminMutation();
  const years = useApiOptions<AcademicYear>("academic-years", "academic-years");
  const classes = useApiOptions<ClassRecord>("classes", "classes");
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [yearId, setYearId] = useState("");
  const [parentId, setParentId] = useState("");
  const [relationship, setRelationship] = useState("Parent");
  const [primary, setPrimary] = useState(true);
  const [stepValues, setStepValues] = useState<Record<string, string>>({});
  const [registeredStudentId, setRegisteredStudentId] = useState("");
  const sections = useQuery({
    queryKey: ["admin", "options", "sections", classId, yearId],
    queryFn: async () =>
      (
        await list<Section>("sections", {
          classId,
          academicYearId: yearId,
          pageSize: 100,
          active: true,
        })
      ).data,
    enabled: Boolean(classId && yearId),
    retry: false,
  });
  const parents = useApiOptions<Parent>("parents", "parents");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const form = new FormData(event.currentTarget);
    const payload = {
      firstName: String(form.get("firstName")),
      lastName: String(form.get("lastName")),
      email: String(form.get("email")) || undefined,
      studentId: String(form.get("studentId")) || undefined,
      dateOfBirth: String(form.get("dateOfBirth")) || undefined,
      phone: String(form.get("phone")) || undefined,
      guardianContacts: String(form.get("guardianName"))
        ? [
            {
              name: String(form.get("guardianName")),
              relationship: String(form.get("guardianRelationship")),
              phone: String(form.get("guardianPhone")),
              ...(String(form.get("guardianEmail"))
                ? { email: String(form.get("guardianEmail")) }
                : {}),
            },
          ]
        : [],
      classId,
      sectionId,
      academicYearId: yearId,
      startsOn: new Date(
        `${String(form.get("startsOn"))}T00:00:00.000Z`,
      ).toISOString(),
      ...(parentId
        ? {
            parentLink: {
              parentId,
              relationship,
              isPrimaryContact: primary,
            },
          }
        : {}),
    };
    try {
      const student = await registerStudent(payload);
      setRegisteredStudentId(student.id);
      onRegistered();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Student registration failed.",
      );
    }
  }
  const headings = [
    "Personal information",
    "Guardian details",
    "Class and section",
    "Review",
  ];
  return (
    <AdminModalForm
      title={`Register student · ${step + 1} of 4`}
      onClose={onClose}
    >
      <div
        className="admin-wizard-progress"
        aria-label={`Step ${step + 1} of 4`}
      >
        {headings.map((heading, index) => (
          <span key={heading} className={index <= step ? "current" : ""}>
            {index + 1}. {heading}
          </span>
        ))}
      </div>
      <form
        noValidate
        onChange={(event) => {
          const target = event.target;
          if (target instanceof HTMLInputElement || target instanceof HTMLSelectElement)
            setStepValues((current) => ({ ...current, [target.name || target.id]: target.type === "checkbox" ? String((target as HTMLInputElement).checked) : target.value }));
        }}
        onSubmit={(event) => {
          if (step < 3) {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            const activeFields = event.currentTarget.querySelector(
              ".admin-step-fields:not([hidden])",
            );
            const invalidField = activeFields?.querySelector<
              HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
            >("input:invalid, select:invalid, textarea:invalid");
            if (invalidField) {
              invalidField.reportValidity();
              return;
            }
            if (
              step === 1 &&
              String(form.get("guardianName") ?? "").trim() &&
              !String(form.get("guardianPhone") ?? "").trim()
            ) {
              setError("Enter a phone number for the guardian or clear the guardian name.");
              return;
            }
            setError("");
            setStep(step + 1);
            return;
          }
          void submit(event);
        }}
      >
        <div className="admin-step-fields" hidden={step !== 0}>
          <div className="admin-form-grid">
            <FormField label="First name" htmlFor="student-first">
              <Input id="student-first" name="firstName" value={stepValues.firstName ?? ""} onChange={(event) => setStepValues((current) => ({ ...current, firstName: event.target.value }))} required />
            </FormField>
            <FormField label="Last name" htmlFor="student-last">
              <Input id="student-last" name="lastName" value={stepValues.lastName ?? ""} onChange={(event) => setStepValues((current) => ({ ...current, lastName: event.target.value }))} required />
            </FormField>
          </div>
          <div className="admin-form-grid">
            <FormField
              label="Student ID (optional)"
              htmlFor="student-id"
              hint="Defaults to STU-<year>-<random ID>."
            >
              <Input id="student-id" name="studentId" value={stepValues.studentId ?? ""} onChange={(event) => setStepValues((current) => ({ ...current, studentId: event.target.value }))} />
            </FormField>
            <FormField label="Date of birth" htmlFor="student-dob">
              <Input id="student-dob" name="dateOfBirth" type="date" value={stepValues.dateOfBirth ?? ""} onChange={(event) => setStepValues((current) => ({ ...current, dateOfBirth: event.target.value }))} />
            </FormField>
          </div>
          <FormField
            label="Login email (optional)"
            htmlFor="student-email"
            hint="When omitted, Attendly uses a non-deliverable @attendly.local login alias."
          >
            <Input id="student-email" name="email" type="email" value={stepValues.email ?? ""} onChange={(event) => setStepValues((current) => ({ ...current, email: event.target.value }))} />
          </FormField>
          <FormField label="Student phone" htmlFor="student-phone">
            <Input id="student-phone" name="phone" type="tel" value={stepValues.phone ?? ""} onChange={(event) => setStepValues((current) => ({ ...current, phone: event.target.value }))} />
          </FormField>
        </div>
        <div className="admin-step-fields" hidden={step !== 1}>
          <div className="admin-form-grid">
            <FormField label="Guardian name" htmlFor="guardian-name">
              <Input id="guardian-name" name="guardianName" value={stepValues.guardianName ?? ""} onChange={(event) => setStepValues((current) => ({ ...current, guardianName: event.target.value }))} />
            </FormField>
            <FormField label="Relationship" htmlFor="guardian-relationship">
              <Input
                id="guardian-relationship"
                name="guardianRelationship"
                value={stepValues.guardianRelationship ?? "Parent"}
                onChange={(event) => setStepValues((current) => ({ ...current, guardianRelationship: event.target.value }))}
              />
            </FormField>
          </div>
          <div className="admin-form-grid">
            <FormField label="Guardian phone" htmlFor="guardian-phone">
              <Input id="guardian-phone" name="guardianPhone" type="tel" value={stepValues.guardianPhone ?? ""} onChange={(event) => setStepValues((current) => ({ ...current, guardianPhone: event.target.value }))} />
            </FormField>
            <FormField label="Guardian email" htmlFor="guardian-email">
              <Input id="guardian-email" name="guardianEmail" type="email" value={stepValues.guardianEmail ?? ""} onChange={(event) => setStepValues((current) => ({ ...current, guardianEmail: event.target.value }))} />
            </FormField>
          </div>
          <FieldSelect
            id="linked-parent"
            name="parentId"
            label="Link an existing parent account"
            value={parentId}
            onChange={(value) => { setParentId(value); setStepValues((current) => ({ ...current, parentId: value })); }}
            required={false}
            placeholder="Do not link now"
            options={(parents.data ?? []).map((parent) => ({
              id: parent.id,
              label: `${parent.firstName} ${parent.lastName} · ${parent.user.email}`,
            }))}
          />
          <div className="admin-form-grid">
            <FormField label="Link relationship" htmlFor="link-relationship">
              <Input
                id="link-relationship"
                name="linkRelationship"
                value={relationship}
                onChange={(event) => setRelationship(event.target.value)}
              />
            </FormField>
            <label className="admin-checkbox">
              <input
                type="checkbox"
                checked={primary}
                onChange={(event) => setPrimary(event.target.checked)}
              />{" "}
              Primary contact
            </label>
          </div>
        </div>
        <div className="admin-step-fields" hidden={step !== 2}>
          <FieldSelect
            id="student-year"
            name="academicYearId"
            label="Academic year"
            value={yearId}
            onChange={(value) => { setYearId(value); setStepValues((current) => ({ ...current, academicYearId: value })); }}
            options={(years.data ?? []).map((year) => ({
              id: year.id,
              label: year.name,
            }))}
            placeholder="Select academic year"
          />
          <FieldSelect
            id="student-class"
            name="classId"
            label="Class"
            value={classId}
            onChange={(value) => {
              setClassId(value);
              setSectionId("");
              setStepValues((current) => ({ ...current, classId: value, sectionId: "" }));
            }}
            options={(classes.data ?? []).map((record) => ({
              id: record.id,
              label: record.name,
            }))}
            placeholder="Select class"
          />
          <FieldSelect
            id="student-section"
            name="sectionId"
            label="Section"
            value={sectionId}
            onChange={(value) => { setSectionId(value); setStepValues((current) => ({ ...current, sectionId: value })); }}
            options={(sections.data ?? []).map((section) => ({
              id: section.id,
              label: section.name,
            }))}
            placeholder={
              sections.isLoading ? "Loading sections…" : "Select section"
            }
          />
          <FormField label="Enrollment start date" htmlFor="enrollment-start">
            <Input id="enrollment-start" name="startsOn" type="date" value={stepValues.startsOn ?? ""} onChange={(event) => setStepValues((current) => ({ ...current, startsOn: event.target.value }))} required />
          </FormField>
        </div>
        <div className="admin-step-fields" hidden={step !== 3}>
          <div className="admin-review-card">
            <strong>Review registration details</strong>
            <p>
                {stepValues.firstName || "Student"} {stepValues.lastName || ""} will be registered in {classes.data?.find((item) => item.id === classId)?.name ?? "the selected class"}, section {sections.data?.find((item) => item.id === sectionId)?.name ?? "—"} for {years.data?.find((item) => item.id === yearId)?.name ?? "the selected year"}.
              </p>
              <p>
                Personal details, guardian contacts, selected class and section,
              academic year, and enrollment start date will be submitted
              together.
            </p>
            <p>
              {registeredStudentId ? `Student ${registeredStudentId} was created; ` : "The student will receive an invited login account. "}Password setup
              follows the reset flow.
            </p>
          </div>
        </div>
        {error && <Toast variant="error">{error}</Toast>}
        <div className="admin-form-actions">
          <Button
            type="button"
            variant="secondary"
            onClick={step ? () => setStep(step - 1) : onClose}
          >
            {step ? "Back" : "Cancel"}
          </Button>
          <Button
            type="submit"
            disabled={
              mutation.busy ||
              (step === 2 && (!classId || !sectionId || !yearId))
            }
          >
            {step < 3
              ? "Continue"
              : mutation.busy
                ? "Registering…"
                : "Register student"}
          </Button>
        </div>
      </form>
    </AdminModalForm>
  );
}

function formatStudentDate(value: string | null) {
  if (!value) return "Not provided";
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  if (!year || !month || !day) return "Not provided";
  return new Date(year, month - 1, day).toLocaleDateString();
}

function StudentEditModal({ student, onClose, onSaved }: { student: Student; onClose: () => void; onSaved: () => void }) {
  const departments = useApiOptions<Department>("departments", "departments");
  const mutation = useAdminMutation();
  const [firstName, setFirstName] = useState(student.firstName);
  const [lastName, setLastName] = useState(student.lastName);
  const [dateOfBirth, setDateOfBirth] = useState(student.dateOfBirth?.slice(0, 10) ?? "");
  const [phone, setPhone] = useState(student.phone ?? "");
  const [departmentId, setDepartmentId] = useState(student.departmentId ?? "");
  const [enrollmentStatus, setEnrollmentStatus] = useState(student.enrollmentStatus);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const saved = await mutation.run(() => update("students", student.id, {
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      dateOfBirth: dateOfBirth ? new Date(`${dateOfBirth}T00:00:00.000Z`).toISOString() : null,
      phone: phone.trim() || null,
      departmentId: departmentId || null,
      enrollmentStatus,
    }), "Student details updated.");
    if (saved) onSaved();
  }

  return (
    <AdminModalForm title={`Edit ${student.firstName} ${student.lastName}`} onClose={onClose}>
      <form onSubmit={(event) => void submit(event)}>
        <div className="admin-form-grid">
          <FormField label="First name" htmlFor="student-edit-first-name"><Input id="student-edit-first-name" value={firstName} onChange={(event) => setFirstName(event.target.value)} required /></FormField>
          <FormField label="Last name" htmlFor="student-edit-last-name"><Input id="student-edit-last-name" value={lastName} onChange={(event) => setLastName(event.target.value)} required /></FormField>
        </div>
        <FormField label="Date of birth" htmlFor="student-edit-dob"><Input id="student-edit-dob" type="date" value={dateOfBirth} onChange={(event) => setDateOfBirth(event.target.value)} /></FormField>
        <FormField label="Phone" htmlFor="student-edit-phone"><Input id="student-edit-phone" type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} /></FormField>
        <FormField label="Department" htmlFor="student-edit-department">
          <select id="student-edit-department" className="ui-input" value={departmentId} onChange={(event) => setDepartmentId(event.target.value)}>
            <option value="">No department</option>
            {(departments.data ?? []).map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}
          </select>
        </FormField>
        <FormField label="Student enrollment status" htmlFor="student-edit-status">
          <select id="student-edit-status" className="ui-input" value={enrollmentStatus} onChange={(event) => setEnrollmentStatus(event.target.value)}>
            <option value="ACTIVE">Active</option>
            <option value="COMPLETED">Completed</option>
            <option value="WITHDRAWN">Withdrawn</option>
            <option value="TRANSFERRED">Transferred</option>
          </select>
        </FormField>
        <p className="admin-form-note">Student ID and login email are managed separately and aren’t changed here.</p>
        {mutation.error && <Toast variant="error">{mutation.error}</Toast>}
        <div className="admin-form-actions">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button disabled={mutation.busy}>{mutation.busy ? "Saving…" : "Save student details"}</Button>
        </div>
      </form>
    </AdminModalForm>
  );
}

function StudentProfileDrawer({
  student,
  onClose,
  onEdit,
}: {
  student: Student;
  onClose: () => void;
  onEdit: () => void;
}) {
  return (
    <div
      className="admin-drawer-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <aside
        className="admin-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="student-profile-heading"
      >
        <header>
          <div>
            <p className="eyebrow">STUDENT PROFILE</p>
            <h2 id="student-profile-heading">
              {student.firstName} {student.lastName}
            </h2>
          </div>
          <div className="admin-row-actions"><Button variant="secondary" onClick={onEdit}>Edit details</Button><Button variant="secondary" onClick={onClose}>Close</Button></div>
        </header>
        <p>
          {student.studentId} · {student.user.email}
        </p>
        <section>
          <h3>Student details</h3>
          <p><strong>Date of birth:</strong> {formatStudentDate(student.dateOfBirth)}</p>
          <p><strong>Phone:</strong> {student.phone || "Not provided"}</p>
          <p><strong>Department:</strong> {student.department?.name ?? "Not assigned"}</p>
        </section>
        <section>
          <h3>Enrollment history</h3>
          {student.enrollments.length ? (
            <ul>
              {student.enrollments.map((enrollment) => (
                <li key={enrollment.id}>
                  <strong>
                    {enrollment.class.name} · {enrollment.section.name}
                  </strong>
                  <span>
                    {enrollment.academicYear.name} · {enrollment.status}
                  </span>
                  <small>
                    {enrollment.startsOn.slice(0, 10)}
                    {enrollment.endsOn
                      ? ` – ${enrollment.endsOn.slice(0, 10)}`
                      : ""}
                  </small>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="No enrollment history" />
          )}
        </section>
        <section>
          <h3>Linked guardians</h3>
          {student.parentLinks.length ? (
            student.parentLinks.map((link, index) => (
              <p key={`${link.parent.user.email}-${index}`}>
                {link.parent.firstName} {link.parent.lastName} ·{" "}
                {link.parent.user.email}
                {link.isPrimaryContact ? " · Primary contact" : ""}
              </p>
            ))
          ) : (
            <EmptyState title="No linked guardians" />
          )}
        </section>
        <section>
          <h3>Enrollment status</h3>
          <p><StatusBadge value={student.enrollmentStatus} /></p>
          <h3>Face enrollment</h3>
          <p>
            <StatusBadge value="DEFERRED" />{" "}
            <span className="admin-muted">Capture guidance is in evaluation; enrollment and template storage are disabled.</span>
          </p>
        </section>
      </aside>
    </div>
  );
}

export function ParentManagementPage() {
  const filters = useAdminFilters();
  const query = useAdminList<Parent>("parents", {
    ...filters.params,
    active: undefined,
  });
  const pageChange = usePageChange();
  const [open, setOpen] = useState(false);
  const [linkParent, setLinkParent] = useState<Parent | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const mutation = useAdminMutation();
  const students = useApiOptions<Student>("students", "students");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const payload = {
      firstName: String(form.get("firstName")),
      lastName: String(form.get("lastName")),
      email: String(form.get("email")),
      phone: String(form.get("phone")) || undefined,
    };
    const ok = await mutation.run(
      () => create("parents", payload),
      "Parent account created. They can use password reset to set a password.",
    );
    if (ok) setOpen(false);
  }
  async function addLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!linkParent) return;
    const form = new FormData(event.currentTarget);
    const ok = await mutation.run(
      () =>
        linkChild(linkParent.id, {
          studentId: String(form.get("studentId")),
          relationship: String(form.get("relationship")),
          isPrimaryContact: form.get("primary") === "on",
        }),
      "Parent linked to student.",
    );
    if (ok) setLinkParent(null);
  }
  async function removeLink(parent: Parent, studentId: string) {
    if (!window.confirm("Remove this parent-student link?")) return;
    await mutation.run(
      () => unlinkChild(parent.id, studentId),
      "Parent link removed.",
    );
  }
  async function deactivateParent(parent: Parent) {
    if (!window.confirm(`Deactivate ${parent.firstName} ${parent.lastName}?`))
      return;
    await mutation.run(
      () => deactivate("parents", parent.id),
      "Parent deactivated.",
    );
  }
  async function bulkDeactivateParents(selectedRows: Parent[]) {
    const eligible = selectedRows.filter((parent) => parent.user.status !== "DEACTIVATED");
    if (!eligible.length || !window.confirm(`Deactivate ${eligible.length} selected parent account(s)?`)) return;
    const ok = await mutation.run(() => Promise.all(eligible.map((parent) => deactivate("parents", parent.id))), `${eligible.length} parent account(s) deactivated.`);
    if (ok) setSelectedIds([]);
  }
  return (
    <AdminPageFrame
      title="Parents"
      description="Manage guardian accounts and link them to student records."
      action={<Button onClick={() => setOpen(true)}>+ Add parent</Button>}
    >
      <UserTabs />
      {mutation.error && <Toast variant="error">{mutation.error}</Toast>}
      {mutation.success && <Toast variant="success">{mutation.success}</Toast>}
      <AdminListToolbar
        search={filters.search}
        setSearch={filters.setSearch}
        accountStatus={filters.accountStatus}
        setAccountStatus={filters.setAccountStatus}
      />
      <section className="admin-card">
        <AdminListState
          isPending={query.isPending}
          isError={query.isError}
          error={query.error}
          onRetry={() => void query.refetch()}
        />
        {query.data && (
          <>
            <AdminTable
              label="Parent accounts"
              rows={query.data.data}
              rowKey={(parent) => parent.id}
              selectedIds={selectedIds}
              onSelectedIdsChange={setSelectedIds}
              onBulkAction={bulkDeactivateParents}
              bulkActionLabel="Deactivate selected"
              emptyTitle="No parents yet"
              columns={[
                {
                  key: "parent",
                  title: "Parent",
                  render: (parent) => (
                    <>
                      <strong>
                        {parent.firstName} {parent.lastName}
                      </strong>
                      <small className="admin-cell-sub">
                        {parent.user.email}
                      </small>
                    </>
                  ),
                },
                {
                  key: "children",
                  title: "Linked children",
                  render: (parent) =>
                    parent.childLinks.length
                      ? parent.childLinks.map((link) => (
                          <div className="admin-linked-child" key={link.id}>
                            <span>
                              {link.student.firstName} {link.student.lastName} ·{" "}
                              {link.relationship}
                              {link.isPrimaryContact ? " · Primary" : ""}
                            </span>
                            <button
                              className="admin-danger-link"
                              onClick={() =>
                                void removeLink(parent, link.studentId)
                              }
                            >
                              Unlink
                            </button>
                          </div>
                        ))
                      : "No linked children",
                },
                {
                  key: "status",
                  title: "Status",
                  render: (parent) => (
                    <StatusBadge value={parent.user.status} />
                  ),
                },
                {
                  key: "actions",
                  title: "Actions",
                  render: (parent) => (
                    <div className="admin-row-actions">
                      <button onClick={() => setLinkParent(parent)}>
                        Link child
                      </button>
                      {parent.user.status !== "DEACTIVATED" && (
                        <button
                          className="admin-danger-link"
                          onClick={() => void deactivateParent(parent)}
                        >
                          Deactivate
                        </button>
                      )}
                    </div>
                  ),
                },
              ]}
            />
            <Pagination
              page={query.data.pagination.page}
              pageCount={query.data.pagination.pageCount}
              total={query.data.pagination.total}
              onPage={pageChange}
            />
          </>
        )}
      </section>
      {open && (
        <AdminModalForm
          title="Create parent account"
          onClose={() => setOpen(false)}
        >
          <form onSubmit={submit}>
            <div className="admin-form-grid">
              <FormField label="First name" htmlFor="parent-first">
                <Input id="parent-first" name="firstName" required />
              </FormField>
              <FormField label="Last name" htmlFor="parent-last">
                <Input id="parent-last" name="lastName" required />
              </FormField>
            </div>
            <FormField label="Email address" htmlFor="parent-email">
              <Input id="parent-email" name="email" type="email" required />
            </FormField>
            <FormField label="Phone" htmlFor="parent-phone">
              <Input id="parent-phone" name="phone" type="tel" />
            </FormField>
            {mutation.error && <Toast variant="error">{mutation.error}</Toast>}
            <div className="admin-form-actions">
              <Button
                variant="secondary"
                type="button"
                onClick={() => setOpen(false)}
              >
                Cancel
              </Button>
              <Button disabled={mutation.busy}>Create parent</Button>
            </div>
          </form>
        </AdminModalForm>
      )}
      {linkParent && (
        <AdminModalForm
          title={`Link a child to ${linkParent.firstName}`}
          onClose={() => setLinkParent(null)}
        >
          <form onSubmit={addLink}>
            <FieldSelect
              id="parent-child-student"
              label="Student"
              value=""
              onChange={(value) => {
                const select = document.getElementById(
                  "parent-child-student",
                ) as HTMLSelectElement | null;
                if (select) select.value = value;
              }}
              options={(students.data ?? [])
                .filter(
                  (student) =>
                    !linkParent.childLinks.some(
                      (link) => link.studentId === student.id,
                    ),
                )
                .map((student) => ({
                  id: student.id,
                  label: `${student.firstName} ${student.lastName} · ${student.studentId}`,
                }))}
              placeholder="Select a student"
            />
            <FormField label="Relationship" htmlFor="parent-child-relationship">
              <Input
                id="parent-child-relationship"
                name="relationship"
                defaultValue="Parent"
                required
              />
            </FormField>
            <label className="admin-checkbox">
              <input type="checkbox" name="primary" /> Primary contact
            </label>
            {mutation.error && <Toast variant="error">{mutation.error}</Toast>}
            <div className="admin-form-actions">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setLinkParent(null)}
              >
                Cancel
              </Button>
              <Button>Link child</Button>
            </div>
          </form>
        </AdminModalForm>
      )}
    </AdminPageFrame>
  );
}

export function AcademicManagementPage() {
  const [tab, setTab] = useState("classes");
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [active, setActive] = useState("");
  const mutation = useAdminMutation();
  const tabs = [
    { key: "classes", label: "Classes", path: "classes" },
    { key: "sections", label: "Sections", path: "sections" },
    { key: "subjects", label: "Subjects", path: "subjects" },
    { key: "offerings", label: "Class subjects", path: "class-subjects" },
    { key: "departments", label: "Departments", path: "departments" },
    { key: "years", label: "Academic years", path: "academic-years" },
    { key: "terms", label: "Terms", path: "terms" },
    { key: "schedules", label: "Schedules", path: "class-schedules" },
  ];
  const current = tabs.find((item) => item.key === tab)!;
  const query = useQuery({
    queryKey: ["admin", current.path, { search, page, active }],
    queryFn: () =>
      list<Record<string, any>>(current.path, {
        search: search || undefined,
        page,
        pageSize: 10,
        active: active === "" ? undefined : active === "true",
      }),
    retry: false,
  });
  const departments = useApiOptions<Department>("departments", "departments");
  const years = useApiOptions<AcademicYear>("academic-years", "academic-years");
  const classes = useApiOptions<ClassRecord>("classes", "classes");
  const sections = useApiOptions<Section>("sections", "sections");
  const subjects = useApiOptions<Subject>("subjects", "subjects");
  const offeringsQuery = useQuery({
    queryKey: ["admin", "schedule-offerings"],
    queryFn: () => list<Offering>("class-subjects", { pageSize: 100 }),
    retry: false,
  });
  const [scheduleSectionId, setScheduleSectionId] = useState("");
  const scheduleQuery = useQuery({
    queryKey: ["admin", "class-schedules", scheduleSectionId],
    queryFn: () => list<Record<string, any>>("class-schedules", { pageSize: 100, sectionId: scheduleSectionId || undefined }),
    retry: false,
  });
  const locationPage = usePageChange();
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = Object.fromEntries(form.entries());
    let operation: () => Promise<unknown>;
    if (tab === "classes")
      operation = () =>
        create("classes", {
          departmentId: value.departmentId,
          name: value.name,
          level: value.level ? Number(value.level) : null,
        });
    else if (tab === "sections")
      operation = () =>
        create("sections", {
          classId: value.classId,
          academicYearId: value.academicYearId,
          name: value.name,
          capacity: value.capacity ? Number(value.capacity) : null,
        });
    else if (tab === "subjects")
      operation = () =>
        create("subjects", { code: value.code, name: value.name });
    else if (tab === "offerings")
      operation = () =>
        createOffering({
          classId: value.classId,
          sectionId: value.sectionId || null,
          subjectId: value.subjectId,
        });
    else if (tab === "departments")
      operation = () =>
        create("departments", {
          institutionId: value.institutionId,
          name: value.name,
          code: value.code,
        });
    else if (tab === "years")
      operation = () =>
        create("academic-years", {
          institutionId: value.institutionId,
          name: value.name,
          startsOn: new Date(String(value.startsOn)).toISOString(),
          endsOn: new Date(String(value.endsOn)).toISOString(),
          isCurrent: value.isCurrent === "on",
        });
    else if (tab === "terms")
      operation = () =>
        create("terms", {
          academicYearId: value.academicYearId,
          name: value.name,
          startsOn: new Date(String(value.startsOn)).toISOString(),
          endsOn: new Date(String(value.endsOn)).toISOString(),
        });
    else
      operation = () => create("class-schedules", {
        institutionId: value.institutionId,
        classId: value.classId,
        sectionId: value.sectionId,
        classSubjectId: value.classSubjectId,
        dayOfWeek: Number(value.dayOfWeek),
        startsAt: value.startsAt,
        endsAt: value.endsAt,
        room: value.room || null,
      });
    const ok = await mutation.run(
      operation,
      `${current.label.slice(0, -1) || current.label} created.`,
    );
    if (ok) setOpen(false);
  }
  async function toggle(row: Record<string, any>) {
    await mutation.run(
      () => update(current.path, row.id, { isActive: !row.isActive }),
      row.isActive ? "Record deactivated." : "Record activated.",
    );
  }
  async function removeOffering(row: Record<string, any>) {
    if (!window.confirm("Delete this class-subject offering?")) return;
    await mutation.run(() => deleteOffering(row.id), "Offering deleted.");
  }
  return (
    <AdminPageFrame
      title="Academic structure"
      description="Set up departments, academic years, classes, sections and subjects."
      action={
        <Button onClick={() => setOpen(true)}>
          + Add {current.label.replace(/s$/, "").toLowerCase()}
        </Button>
      }
    >
      <div
        className="admin-tabs admin-academic-tabs"
        role="tablist"
        aria-label="Academic records"
      >
        {tabs.map((item) => (
          <button
            role="tab"
            aria-selected={tab === item.key}
            className={tab === item.key ? "selected" : ""}
            key={item.key}
            onClick={() => {
              setTab(item.key);
              setPage(1);
            }}
          >
            {item.label}
          </button>
        ))}
      </div>
      {tab === "schedules" && (
        <label className="admin-filter">
          <span>Filter by section</span>
          <select className="ui-input" value={scheduleSectionId} onChange={(event) => setScheduleSectionId(event.target.value)}>
            <option value="">All sections</option>
            {(sections.data ?? []).map((section) => <option key={section.id} value={section.id}>{classes.data?.find((item) => item.id === section.classId)?.name ?? "Class"} · {section.name}</option>)}
          </select>
        </label>
      )}
      {mutation.error && <Toast variant="error">{mutation.error}</Toast>}
      {mutation.success && <Toast variant="success">{mutation.success}</Toast>}
      <AdminListToolbar
        search={search}
        setSearch={(value) => {
          setSearch(value);
          setPage(1);
        }}
        active={tab === "offerings" ? undefined : active}
        setActive={
          tab === "offerings"
            ? undefined
            : (value) => {
                setActive(value);
                setPage(1);
              }
        }
      />
      <section className="admin-card">
        <AdminListState
          isPending={query.isPending}
          isError={query.isError}
          error={query.error}
          onRetry={() => void query.refetch()}
        />
        {tab === "schedules" && scheduleQuery.data ? (
          <AdminTable label="Class schedules" rows={scheduleQuery.data.data} rowKey={(row) => row.id} emptyTitle="No class periods scheduled" columns={[
            { key: "day", title: "Day", render: (row) => ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][row.dayOfWeek] },
            { key: "time", title: "Time", render: (row) => `${row.startsAt}–${row.endsAt}` },
            { key: "class", title: "Class / section", render: (row) => `${row.class.name} · ${row.section.name}` },
            { key: "subject", title: "Subject", render: (row) => row.classSubject.subject.name },
            { key: "room", title: "Room", render: (row) => row.room ?? "—" },
            { key: "actions", title: "Actions", render: (row) => <button className="admin-danger-link" onClick={() => void mutation.run(() => apiRequest(`/admin/class-schedules/${encodeURIComponent(row.id)}`, { method: "DELETE" }), "Schedule removed.")}>Remove</button> },
          ]} />
        ) : tab !== "schedules" && query.data && (
          <>
            <AdminTable
              label={current.label}
              rows={query.data.data}
              rowKey={(row) => String(row.id)}
              emptyTitle={`No ${current.label.toLowerCase()} yet`}
              columns={[
                {
                  key: "name",
                  title: "Name",
                  render: (row) => (
                    <>
                      <strong>
                        {row.name ?? row.subject?.name ?? row.code}
                      </strong>
                      <small className="admin-cell-sub">
                        {row.code ?? row.class?.name ?? ""}
                      </small>
                    </>
                  ),
                },
                {
                  key: "detail",
                  title: "Details",
                  render: (row) =>
                    row.section
                      ? `${row.class?.name ?? "Class"} · ${row.section.name} · ${row.subject?.name}`
                      : row.academicYear
                        ? `${row.startsOn?.slice(0, 10)} – ${row.endsOn?.slice(0, 10)}${row.isCurrent ? " · Current" : ""}`
                        : (row.department?.name ??
                          row.class?.name ??
                          row.level ??
                          "—"),
                },
                {
                  key: "status",
                  title: "Status",
                  render: (row) => (
                    <StatusBadge
                      value={
                        row.isCurrent
                          ? "CURRENT"
                          : row.isActive === false
                            ? "INACTIVE"
                            : "ACTIVE"
                      }
                    />
                  ),
                },
                {
                  key: "actions",
                  title: "Actions",
                  render: (row) =>
                    tab === "offerings" ? (
                      <button
                        className="admin-danger-link"
                        onClick={() => void removeOffering(row)}
                      >
                        Delete
                      </button>
                    ) : (
                      <button onClick={() => void toggle(row)}>
                        {row.isActive === false ? "Activate" : "Deactivate"}
                      </button>
                    ),
                },
              ]}
            />
            <Pagination
              page={query.data.pagination.page}
              pageCount={query.data.pagination.pageCount}
              total={query.data.pagination.total}
              onPage={locationPage}
            />
          </>
        )}
      </section>
      {open && (
        <AdminModalForm
          title={`Add ${current.label.replace(/s$/, "").toLowerCase()}`}
          onClose={() => setOpen(false)}
        >
          <form onSubmit={save}>
            {(tab === "classes" || tab === "schedules" ||
              tab === "departments" ||
              tab === "years") && (
              <FieldSelect
                id="academic-institution"
                label="Institution"
                value={"demo-attendly-institution"}
                onChange={() => undefined}
                options={[
                  {
                    id: "demo-attendly-institution",
                    label: "Attendly Demo Institution",
                  },
                ]}
                placeholder="Select institution"
              />
            )}
            {tab === "classes" && (
              <>
                <FieldSelect
                  id="class-department"
                  label="Department"
                  value=""
                  onChange={(value) => {
                    const select = document.getElementById(
                      "class-department",
                    ) as HTMLSelectElement | null;
                    if (select) select.value = value;
                  }}
                  options={(departments.data ?? []).map((record) => ({
                    id: record.id,
                    label: record.name,
                  }))}
                  placeholder="Select department"
                />
                <FormField label="Class name" htmlFor="class-name">
                  <Input id="class-name" name="name" required />
                </FormField>
                <FormField label="Grade / level" htmlFor="class-level">
                  <Input
                    id="class-level"
                    name="level"
                    type="number"
                    min="0"
                    max="20"
                  />
                </FormField>
              </>
            )}
            {tab === "sections" && (
              <>
                <FieldSelect
                  id="section-class"
                  label="Class"
                  value=""
                  onChange={(value) => {
                    const select = document.getElementById(
                      "section-class",
                    ) as HTMLSelectElement | null;
                    if (select) select.value = value;
                  }}
                  options={(classes.data ?? []).map((record) => ({
                    id: record.id,
                    label: record.name,
                  }))}
                  placeholder="Select class"
                />
                <FieldSelect
                  id="section-year"
                  label="Academic year"
                  value=""
                  onChange={(value) => {
                    const select = document.getElementById(
                      "section-year",
                    ) as HTMLSelectElement | null;
                    if (select) select.value = value;
                  }}
                  options={(years.data ?? []).map((record) => ({
                    id: record.id,
                    label: record.name,
                  }))}
                  placeholder="Select year"
                />
                <FormField label="Section name" htmlFor="section-name">
                  <Input id="section-name" name="name" required />
                </FormField>
                <FormField label="Capacity" htmlFor="section-capacity">
                  <Input
                    id="section-capacity"
                    name="capacity"
                    type="number"
                    min="1"
                  />
                </FormField>
              </>
            )}
            {tab === "subjects" && (
              <>
                <FormField label="Subject code" htmlFor="subject-code">
                  <Input id="subject-code" name="code" required />
                </FormField>
                <FormField label="Subject name" htmlFor="subject-name">
                  <Input id="subject-name" name="name" required />
                </FormField>
              </>
            )}
            {tab === "offerings" && (
              <>
                <FieldSelect
                  id="offering-class"
                  label="Class"
                  value=""
                  onChange={(value) => {
                    const select = document.getElementById(
                      "offering-class",
                    ) as HTMLSelectElement | null;
                    if (select) select.value = value;
                  }}
                  options={(classes.data ?? []).map((record) => ({
                    id: record.id,
                    label: record.name,
                  }))}
                  placeholder="Select class"
                />
                <FieldSelect
                  id="offering-section"
                  label="Section (optional)"
                  value=""
                  onChange={(value) => {
                    const select = document.getElementById(
                      "offering-section",
                    ) as HTMLSelectElement | null;
                    if (select) select.value = value;
                  }}
                  required={false}
                  options={(sections.data ?? []).map((record) => ({
                    id: record.id,
                    label: record.name,
                  }))}
                  placeholder="Class-wide offering"
                />
                <FieldSelect
                  id="offering-subject"
                  label="Subject"
                  value=""
                  onChange={(value) => {
                    const select = document.getElementById(
                      "offering-subject",
                    ) as HTMLSelectElement | null;
                    if (select) select.value = value;
                  }}
                  options={(subjects.data ?? []).map((record) => ({
                    id: record.id,
                    label: `${record.name} (${record.code})`,
                  }))}
                  placeholder="Select subject"
                />
              </>
            )}
            {tab === "departments" && (
              <>
                <FormField label="Department name" htmlFor="department-name">
                  <Input id="department-name" name="name" required />
                </FormField>
                <FormField label="Department code" htmlFor="department-code">
                  <Input id="department-code" name="code" required />
                </FormField>
              </>
            )}
            {tab === "years" && (
              <>
                <FormField label="Academic year name" htmlFor="year-name">
                  <Input
                    id="year-name"
                    name="name"
                    placeholder="2027-2028"
                    required
                  />
                </FormField>
                <div className="admin-form-grid">
                  <FormField label="Starts on" htmlFor="year-start">
                    <Input
                      id="year-start"
                      name="startsOn"
                      type="date"
                      required
                    />
                  </FormField>
                  <FormField label="Ends on" htmlFor="year-end">
                    <Input id="year-end" name="endsOn" type="date" required />
                  </FormField>
                </div>
                <label className="admin-checkbox">
                  <input type="checkbox" name="isCurrent" /> Set as current
                  academic year
                </label>
              </>
            )}
            {tab === "terms" && (
              <>
                <FieldSelect
                  id="term-year"
                  label="Academic year"
                  value=""
                  onChange={(value) => {
                    const select = document.getElementById(
                      "term-year",
                    ) as HTMLSelectElement | null;
                    if (select) select.value = value;
                  }}
                  options={(years.data ?? []).map((record) => ({
                    id: record.id,
                    label: record.name,
                  }))}
                  placeholder="Select year"
                />
                <FormField label="Term name" htmlFor="term-name">
                  <Input id="term-name" name="name" required />
                </FormField>
                <div className="admin-form-grid">
                  <FormField label="Starts on" htmlFor="term-start">
                    <Input
                      id="term-start"
                      name="startsOn"
                      type="date"
                      required
                    />
                  </FormField>
                  <FormField label="Ends on" htmlFor="term-end">
                    <Input id="term-end" name="endsOn" type="date" required />
                  </FormField>
                </div>
              </>
            )}
            {tab === "schedules" && (
              <>
                <input type="hidden" name="institutionId" value="demo-attendly-institution" />
                <FieldSelect id="schedule-class" name="classId" label="Class" value="" onChange={() => undefined} options={(classes.data ?? []).map((record) => ({ id: record.id, label: record.name }))} placeholder="Select class" />
                <FieldSelect id="schedule-section" name="sectionId" label="Section" value="" onChange={() => undefined} options={(sections.data ?? []).map((record) => ({ id: record.id, label: `${classes.data?.find((item) => item.id === record.classId)?.name ?? "Class"} · ${record.name}` }))} placeholder="Select section" />
                <FieldSelect id="schedule-offering" name="classSubjectId" label="Subject offering" value="" onChange={() => undefined} options={(offeringsQuery.data?.data ?? []).filter((item) => item.sectionId).map((record) => ({ id: record.id, label: `${record.class.name} · ${record.section?.name} · ${record.subject.name}` }))} placeholder="Select class subject" />
                <FieldSelect id="schedule-day" name="dayOfWeek" label="Day" value="" onChange={() => undefined} options={["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"].map((label, index) => ({ id: String(index), label }))} placeholder="Select day" />
                <div className="admin-form-grid"><FormField label="Starts at" htmlFor="schedule-start"><Input id="schedule-start" name="startsAt" type="time" required /></FormField><FormField label="Ends at" htmlFor="schedule-end"><Input id="schedule-end" name="endsAt" type="time" required /></FormField></div>
                <FormField label="Room (optional)" htmlFor="schedule-room"><Input id="schedule-room" name="room" /></FormField>
              </>
            )}
            {mutation.error && <Toast variant="error">{mutation.error}</Toast>}
            <div className="admin-form-actions">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setOpen(false)}
              >
                Cancel
              </Button>
              <Button disabled={mutation.busy}>
                {mutation.busy ? "Saving…" : "Save"}
              </Button>
            </div>
          </form>
        </AdminModalForm>
      )}
    </AdminPageFrame>
  );
}

export function TeacherAssignmentsPage() {
  const filters = useAdminFilters();
  const [yearFilter, setYearFilter] = useState("");
  const [teacherId, setTeacherId] = useState("");
  const [offeringId, setOfferingId] = useState("");
  const [assignmentYearId, setYearId] = useState("");
  const query = useAdminList<Assignment>("teacher-assignments", {
    page: filters.page,
    pageSize: 10,
    academicYearId: yearFilter || undefined,
    active: filters.active === "" ? undefined : filters.active === "true",
    accountStatus: undefined,
  });
  const pageChange = usePageChange();
  const teachers = useApiOptions<Teacher>("teachers", "teachers");
  const offeringsQuery = useQuery({
    queryKey: ["admin", "class-subjects"],
    queryFn: () => list<Offering>("class-subjects", { pageSize: 100 }),
    retry: false,
  });
  const years = useApiOptions<AcademicYear>("academic-years", "academic-years");
  const mutation = useAdminMutation();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await mutation.run(
      () =>
        assignTeacher({
          teacherId,
          classSubjectId: offeringId,
          academicYearId: assignmentYearId,
        }),
      "Teacher assignment created.",
    );
    (event.currentTarget as HTMLFormElement).reset();
  }
  async function toggle(row: Assignment) {
    await mutation.run(
      () => setAssignmentActive(row.id, !row.isActive),
      row.isActive ? "Assignment deactivated." : "Assignment activated.",
    );
  }
  return (
    <AdminPageFrame
      title="Teacher assignments"
      description="Assign active teachers to a class, section and subject offering for an academic year."
    >
      <div className="admin-toolbar">
        <label className="admin-filter">
          <span>Academic year</span>
          <select
            className="ui-input"
            value={yearFilter}
            onChange={(event) => {
              /* update local filter below */ setYearFilter(event.target.value);
            }}
          >
            <option value="">All academic years</option>
            {(years.data ?? []).map((year) => (
              <option key={year.id} value={year.id}>
                {year.name}
              </option>
            ))}
          </select>
        </label>
        <label className="admin-filter">
          <span>Active status</span>
          <select
            className="ui-input"
            value={filters.active}
            onChange={(event) => filters.setActive(event.target.value)}
          >
            <option value="">All</option>
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </select>
        </label>
      </div>
      {mutation.error && <Toast variant="error">{mutation.error}</Toast>}
      {mutation.success && <Toast variant="success">{mutation.success}</Toast>}
      <section className="admin-card admin-assignment-form">
        <h2>Assign a teacher</h2>
        <form onSubmit={submit} className="admin-assignment-grid">
          <FieldSelect
            id="assignment-teacher"
            label="Teacher"
            value={teacherId}
            onChange={(value) => setTeacherId(value)}
            options={(teachers.data ?? [])
              .filter(
                (teacher) =>
                  teacher.isActive !== false &&
                  teacher.user.status === "ACTIVE",
              )
              .map((teacher) => ({
                id: teacher.id,
                label: `${teacher.firstName} ${teacher.lastName} · ${teacher.staffId}`,
              }))}
            placeholder="Select active teacher"
          />
          <FieldSelect
            id="assignment-offering"
            label="Class / section / subject"
            value={offeringId}
            onChange={(value) => setOfferingId(value)}
            options={(offeringsQuery.data?.data ?? [])
              .filter((offering) => offering.section)
              .map((offering) => ({
                id: offering.id,
                label: `${offering.class.name} · ${offering.section?.name} · ${offering.subject.name}`,
              }))}
            placeholder="Select offering"
          />
          <FieldSelect
            id="assignment-year"
            label="Academic year"
            value={assignmentYearId}
            onChange={(value) => setYearId(value)}
            options={(years.data ?? []).map((year) => ({
              id: year.id,
              label: year.name,
            }))}
            placeholder="Select year"
          />
          <Button disabled={mutation.busy}>Assign teacher</Button>
        </form>
        <p className="admin-form-note">
          The API checks teacher, section, year and offering consistency and
          rejects duplicate assignments.
        </p>
      </section>
      <section className="admin-card">
        <AdminListState
          isPending={query.isPending}
          isError={query.isError}
          error={query.error}
          onRetry={() => void query.refetch()}
        />
        {query.data && (
          <>
            <AdminTable
              label="Teacher assignments"
              rows={query.data.data}
              rowKey={(row) => row.id}
              emptyTitle="No assignments yet"
              columns={[
                {
                  key: "teacher",
                  title: "Teacher",
                  render: (row) => (
                    <>
                      {row.teacher.firstName} {row.teacher.lastName}
                      <small className="admin-cell-sub">
                        {row.teacher.user.email}
                      </small>
                    </>
                  ),
                },
                {
                  key: "class",
                  title: "Class / section",
                  render: (row) => `${row.class.name} · ${row.section.name}`,
                },
                {
                  key: "subject",
                  title: "Subject",
                  render: (row) => row.subject.name,
                },
                {
                  key: "year",
                  title: "Year",
                  render: (row) => row.academicYear.name,
                },
                {
                  key: "status",
                  title: "Status",
                  render: (row) => (
                    <StatusBadge value={row.isActive ? "ACTIVE" : "INACTIVE"} />
                  ),
                },
                {
                  key: "actions",
                  title: "Actions",
                  render: (row) => (
                    <button onClick={() => void toggle(row)}>
                      {row.isActive ? "Deactivate" : "Activate"}
                    </button>
                  ),
                },
              ]}
            />
            <Pagination
              page={query.data.pagination.page}
              pageCount={query.data.pagination.pageCount}
              total={query.data.pagination.total}
              onPage={pageChange}
            />
          </>
        )}
      </section>
    </AdminPageFrame>
  );
}
