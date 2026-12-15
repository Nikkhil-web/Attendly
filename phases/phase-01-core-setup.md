# Phase 1 â€” Core Setup

**Goal:** Run the app and prepare a small demo college with four role accounts.

**Status:** The platform, authentication, and much of the admin area already exist.

## Checklist

- [x] **1.1** Frontend, API, PostgreSQL, and Prisma setup.
  - **1.1.1** Frontend runs with Vite; backend runs as the Express API.
  - **1.1.2** Local PostgreSQL and Prisma migrations are configured.
- [x] **1.2** Admin login and role-based areas for admin, teacher, student, and parent.
  - **1.2.1** Shared login establishes the signed-in user and role.
  - **1.2.2** Navigation sends each role to its own workspace.
- [x] **1.3** Admin can create users, classes, sections, and assignments.
  - **1.3.1** Admin screens support the core user and class setup actions.
  - **1.3.2** Teacher assignment links teachers to the classes/subjects they handle.
- [x] **1.4** Finish the academic setup screens for departments, academic years/terms, subjects, holidays, and class/section schedules.
  - **1.4.1** Create/select the institution department and academic year.
  - **1.4.2** Add terms, subjects, holidays, classes, and sections.
  - **1.4.3** Set the class schedule and connect subjects to the class.
- [x] **1.5** Finish student and parent management: student enrollment, parent accounts, guardian-child links, search/details, and activate/deactivate actions.
  - **1.5.1** Register a student with student ID, contact details, and class placement.
  - **1.5.2** Create a parent account and link one or more students to it.
  - **1.5.3** Add list search, detail view, and account activate/deactivate controls.
- [x] **1.6** Support login, logout, password change/reset, role-specific navigation, and basic failed-login feedback for all four roles.
  - **1.6.1** Make login and sign-out work for each seeded role.
  - **1.6.2** Add change-password and reset-password screens to the demo flow.
  - **1.6.3** Show simple messages for invalid login, locked account, or expired session.
- [x] **1.7** Add a small permission matrix so admins, assigned teachers, students, and linked parents see the appropriate records.
  - **1.7.1** Admin can access institution setup and all demo records.
  - **1.7.2** Teacher sees assigned classes; student sees their own records; parent sees linked children.
  - **1.7.3** Check role access on the key pages and API routes.
- [x] **1.8** Add a simple seed/reset path for one demo college, class, teacher, and students.
  - **1.8.1** Seed one department, year, subject, class, and section.
  - **1.8.2** Create demo accounts for all four roles and link sample students/parents.
  - **1.8.3** Document a repeatable database reset command.
- [x] **1.9** Write the shortest setup steps needed to launch frontend and backend locally.
  - **1.9.1** List prerequisites and environment files.
  - **1.9.2** Document install, migrate, seed, and run commands.
  - **1.9.3** Include demo account credentials in a local-only document.

## Demo done when

The presenter can sign in as each role and the admin can prepare the class used in the walkthrough.

## Acceptance criteria

- A clean local setup can apply migrations and run the documented seed repeatedly without duplicate demo records.
- Each of the four documented demo accounts can sign in, reach only its role workspace, change its password, and sign out; invalid credentials and expired sessions produce a clear user-facing message.
- An admin can create and search a department, academic year, term, subject, holiday, class, section, subject offering, and schedule; overlapping schedule periods are rejected.
- An admin can enroll a student, create a parent, link multiple students to one parent, inspect student details, and deactivate/reactivate applicable accounts.
- Teacher, student, and parent workspace APIs return only assigned classes, the signed-in student's own records, and explicitly linked children respectively; another role or identity cannot broaden that scope by editing request parameters.
- The README gives prerequisites, environment setup, migration, seed, run, reset, and demo login steps that work from a fresh checkout.

## Keep it simple

Use local services and demo accounts. Email delivery, multi-college support, and production deployment are outside this phase.
