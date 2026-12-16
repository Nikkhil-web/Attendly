import { apiRequest } from "../lib/api";

export interface Page<T> {
  data: T[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    pageCount: number;
  };
}
export interface BiometricEnrollment {
  id: string;
  studentId: string;
  firstName: string;
  lastName: string;
  status: "NOT_ENROLLED" | "ACTIVE" | "FAILED" | "REVOKED";
  templateVersion: number | null;
  enrolledAt: string | null;
  attempts: Array<{
    id: string;
    outcome: "SUCCEEDED" | "FAILED";
    attemptedAt: string;
    completedAt: string | null;
    failureMessage: string | null;
  }>;
}
export interface RecordBase {
  id: string;
  isActive?: boolean;
  createdAt?: string;
}
export interface Department extends RecordBase {
  institutionId: string;
  name: string;
  code: string;
}
export interface AcademicYear extends RecordBase {
  institutionId: string;
  name: string;
  startsOn: string;
  endsOn: string;
  isCurrent: boolean;
}
export interface Term extends RecordBase {
  academicYearId: string;
  name: string;
  startsOn: string;
  endsOn: string;
}
export interface ClassRecord extends RecordBase {
  departmentId: string;
  name: string;
  level: number | null;
}
export interface Section extends RecordBase {
  classId: string;
  academicYearId: string;
  name: string;
  capacity: number | null;
}
export interface Subject extends RecordBase {
  code: string;
  name: string;
}
export interface Account {
  id: string;
  email: string;
  status: "INVITED" | "ACTIVE" | "SUSPENDED" | "DEACTIVATED";
}
export interface Teacher extends RecordBase {
  staffId: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  user: Account;
  department?: Department | null;
}
export interface Student extends RecordBase {
  studentId: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string | null;
  phone: string | null;
  departmentId?: string | null;
  department?: Department | null;
  enrollmentStatus: string;
  user: Account;
  enrollments: Array<{
    id: string;
    status: string;
    startsOn: string;
    endsOn: string | null;
    class: ClassRecord;
    section: Section;
    academicYear: AcademicYear;
  }>;
  parentLinks: Array<{
    relationship: string;
    isPrimaryContact: boolean;
    parent: { id: string; firstName: string; lastName: string; user: { email: string } };
  }>;
}
export interface Parent extends RecordBase {
  firstName: string;
  lastName: string;
  phone: string | null;
  user: Account;
  childLinks: Array<{
    id: string;
    studentId: string;
    relationship: string;
    isPrimaryContact: boolean;
    student: Student;
  }>;
}
export interface Offering extends RecordBase {
  id: string;
  classId: string;
  sectionId: string | null;
  subjectId: string;
  class: ClassRecord;
  section: Section | null;
  subject: Subject;
}
export interface Assignment extends RecordBase {
  id: string;
  isActive: boolean;
  academicYear: AcademicYear;
  teacher: {
    staffId: string;
    firstName: string;
    lastName: string;
    user: Account;
  };
  class: ClassRecord;
  section: Section;
  subject: Subject;
}
export interface ListParams {
  page?: number;
  pageSize?: number;
  search?: string;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
  active?: boolean;
  accountStatus?: Account["status"];
  status?: string;
  departmentId?: string;
  classId?: string;
  sectionId?: string;
  academicYearId?: string;
}

export async function list<T>(
  path: string,
  params: ListParams = {},
): Promise<Page<T>> {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params))
    if (value !== undefined && value !== "") query.set(key, String(value));
  const result = await apiRequest<Page<T>>(
    `/admin/${path}${query.size ? `?${query}` : ""}`,
  );
  return result;
}
export async function create<T>(path: string, value: unknown) {
  return apiRequest<T>(`/admin/${path}`, {
    method: "POST",
    body: JSON.stringify(value),
  });
}
export async function update<T>(path: string, id: string, value: unknown) {
  return apiRequest<T>(`/admin/${path}/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(value),
  });
}
export async function deactivate(path: string, id: string) {
  return apiRequest<{ id: string; status?: string; isActive?: boolean }>(
    `/admin/${path}/${encodeURIComponent(id)}`,
    { method: "DELETE" },
  );
}
export async function linkChild(parentId: string, value: unknown) {
  return create(`/parents/${encodeURIComponent(parentId)}/children`, value);
}
export async function unlinkChild(parentId: string, studentId: string) {
  return apiRequest(
    `/admin/parents/${encodeURIComponent(parentId)}/children/${encodeURIComponent(studentId)}`,
    { method: "DELETE" },
  );
}
export async function createOffering(value: unknown) {
  return create<Offering>("class-subjects", value);
}
export async function deleteOffering(id: string) {
  return apiRequest(`/admin/class-subjects/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}
export async function assignTeacher(value: unknown) {
  return create<Assignment>("teacher-assignments", value);
}
export async function setAssignmentActive(id: string, isActive: boolean) {
  return update<Assignment>("teacher-assignments", id, { isActive });
}
export async function registerStudent(value: unknown) {
  return create<Student>("students", value);
}
