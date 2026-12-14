import { expect, test } from "@playwright/test";

const admin = {
  id: "phase3-admin",
  email: "phase3-admin@example.test",
  role: "ADMIN",
  status: "ACTIVE",
};
const envelope = (data: unknown) => ({
  success: true,
  data,
  meta: { requestId: "phase3-e2e" },
});
const pageData = (rows: unknown[]) => ({
  data: rows,
  pagination: { page: 1, pageSize: 10, total: rows.length, pageCount: 1 },
});

test("admin creates a teacher, a student, and links the student to a parent", async ({ page }) => {
  const teachers: Array<Record<string, any>> = [];
  const parents: Array<Record<string, any>> = [];
  const students: Array<Record<string, any>> = [];
  let studentRequest: Record<string, any> | null = null;

  await page.route("**/api/v1/auth/refresh", (route) =>
    route.fulfill({ status: 401, json: { success: false, error: { code: "UNAUTHENTICATED", message: "Sign in required" }, meta: { requestId: "phase3-e2e" } } }),
  );
  await page.route("**/api/v1/auth/login", (route) =>
    route.fulfill({ json: envelope({ user: admin, accessToken: "phase3-e2e-token" }) }),
  );
  await page.route("**/api/v1/auth/me", (route) =>
    route.fulfill({ json: envelope({ user: admin, permissions: ["admin.manage"] }) }),
  );

  await page.route("**/api/v1/admin/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace("/api/v1/admin/", "");
    const method = request.method();

    if (method === "GET") {
      const rows = path.startsWith("teachers")
        ? teachers
        : path.startsWith("parents")
          ? parents
          : path.startsWith("students")
            ? students
            : path.startsWith("academic-years")
              ? [{ id: "year-1", name: "2026-2027", startsOn: "2026-04-01", endsOn: "2027-03-31", isCurrent: true }]
              : path.startsWith("classes")
                ? [{ id: "class-1", name: "Grade 7", level: 7 }]
                : path.startsWith("sections")
                  ? [{ id: "section-1", name: "A", classId: "class-1", academicYearId: "year-1" }]
                  : path.startsWith("departments")
                    ? [{ id: "department-1", name: "Science", code: "SCI" }]
                    : [];
      return route.fulfill({ json: envelope(pageData(rows)) });
    }

    const body = request.postDataJSON() as Record<string, any>;
    if (method === "POST" && path === "teachers") {
      teachers.push({
        id: "teacher-1",
        ...body,
        user: { email: body.email, status: "INVITED" },
        department: null,
      });
      return route.fulfill({ status: 201, json: envelope(teachers[0]) });
    }
    if (method === "POST" && path === "parents") {
      parents.push({
        id: "parent-1",
        firstName: body.firstName,
        lastName: body.lastName,
        user: { email: body.email, status: "INVITED" },
        childLinks: [],
      });
      return route.fulfill({ status: 201, json: envelope(parents[0]) });
    }
    if (method === "POST" && path === "students") {
      studentRequest = body;
      students.push({
        id: "student-profile-1",
        studentId: body.studentId ?? "STU-2026-ABCDEF01",
        firstName: body.firstName,
        lastName: body.lastName,
        enrollmentStatus: "ACTIVE",
        user: { email: body.email ?? "student.stu-2026-abcdef01@attendly.local", status: "INVITED" },
        enrollments: [{
          id: "enrollment-1",
          status: "ACTIVE",
          class: { name: "Grade 7" },
          section: { name: "A" },
          academicYear: { name: "2026-2027" },
        }],
        parentLinks: [{ parent: { firstName: "Priya", lastName: "Parent" } }],
      });
      return route.fulfill({ status: 201, json: envelope(students[0]) });
    }
    return route.fulfill({ status: 200, json: envelope({ id: "ok" }) });
  });

  await page.goto("/login");
  await page.getByLabel("Email address").fill(admin.email);
  await page.getByLabel("Password").fill("StrongPassword123");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await page.getByRole("link", { name: /manage users/i }).click();

  await page.getByRole("button", { name: /add teacher/i }).click();
  await page.getByLabel("Email address").fill("teacher.phase3@example.test");
  await page.getByLabel("First name").fill("Tara");
  await page.getByLabel("Last name").fill("Teacher");
  await page.getByLabel("Staff ID").fill("STAFF-PHASE3");
  await page.getByRole("button", { name: "Create teacher" }).click();
  await expect(page.getByText("Tara Teacher")).toBeVisible();

  await page.getByRole("link", { name: "Parents" }).click();
  await page.getByRole("button", { name: /add parent/i }).click();
  await page.getByLabel("First name").fill("Priya");
  await page.getByLabel("Last name").fill("Parent");
  await page.getByLabel("Email address").fill("parent.phase3@example.test");
  await page.getByRole("button", { name: "Create parent" }).click();
  await expect(page.getByText("Priya Parent")).toBeVisible();

  await page.getByRole("link", { name: "Students" }).click();
  await page.getByRole("button", { name: /register student/i }).click();
  await page.getByLabel("First name").fill("Asha");
  await page.getByLabel("Last name").fill("Student");
  await page.getByLabel("Login email (optional)").fill("asha.phase3@example.test");
  await page.getByRole("button", { name: "Continue" }).click();

  await page.getByLabel("Link an existing parent account").selectOption("parent-1");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Academic year").selectOption("year-1");
  await page.getByLabel("Class").selectOption("class-1");
  await page.getByLabel("Section", { exact: true }).selectOption("section-1");
  await page.getByLabel("Enrollment start date").fill("2026-12-14");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText(/Asha Student will be registered in Grade 7/)).toBeVisible();
  await page.getByRole("button", { name: "Register student", exact: true }).click();

  await expect(page.getByText("Asha Student")).toBeVisible();
  expect(studentRequest).toMatchObject({
    firstName: "Asha",
    lastName: "Student",
    parentLink: {
      parentId: "parent-1",
      relationship: "Parent",
      isPrimaryContact: true,
    },
    classId: "class-1",
    sectionId: "section-1",
    academicYearId: "year-1",
  });
});
