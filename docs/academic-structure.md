# Academic structure and account provisioning

Phase 3 provides the institution's academic hierarchy and admin-managed user records. All `/api/v1/admin` endpoints require an authenticated active admin; the API remains the authority for validation and access control.

## Academic model

- `Institution` stores the institution timezone (`Asia/Kolkata`) and ISO working days (`1` to `7`; the default is Monday through Friday).
- `Department` belongs to the institution. Names and codes are unique within that institution.
- `AcademicYear` belongs to the institution and has inclusive start/end calendar dates. Only one year is marked current by the admin workflow. `Term` belongs to a year; term names are unique within a year.
- `Holiday` belongs to the institution and is unique by institution and date.
- `Class` belongs to a department; its name is unique within that department.
- `Section` belongs to a class and academic year; its name is unique within that class/year pair.
- `Subject` has a unique name and code. `ClassSubject` represents a subject offered to a class, optionally for one section. A class-wide offering has a null section. Database constraints prevent duplicate offerings, including duplicates whose section is null.
- `TeacherAssignment` connects a teacher to a section-specific class-subject offering and academic year. The offering, class, section, subject, and year references must agree. A teacher cannot receive the same offering twice in a year.

## Student registration and enrollment

Student registration creates the account, profile, initial enrollment, audit event, and optional parent link in one database transaction. If any part fails, the transaction leaves none of those records behind.

Student IDs are generated as `STU-<start year>-<8 uppercase hexadecimal characters>`, for example `STU-2026-A1B2C3D4`. An admin may provide an ID instead; it is trimmed, limited to 40 characters, and unique. Enrollment uses the submitted start date's year for the generated ID.

An enrollment records a student, class, section, academic year, start/end dates, and status. The database allows only one `ACTIVE` enrollment per student and academic year. Reassignment marks the previous enrollment `TRANSFERRED` with an end date and creates the new enrollment transactionally, preserving history.

## Email, account status, and contact validation

Email is the login identifier and must be unique after trimming and lowercase normalization. Admins may supply an email during registration. When omitted in development, the API generates `student.<student-id>@attendly.local`. That alias is not a mailbox and cannot receive reset links or notifications; production provisioning is tracked in Phase 15. Student, teacher, and parent accounts start as `INVITED` with a random, unrevealed credential. The user sets a password through the existing reset flow once email delivery is configured.

Phone numbers use the API's international-number validation: optional leading `+`, a nonzero first digit, and 8 to 15 digits total. If guardian contact details are entered during registration, the guardian phone is required. Email and phone values are validated on the server even when the frontend also checks them.

## Parent links

`ParentStudentLink` records a relationship and optional primary-contact flag. A parent may link to multiple children and a student may have multiple parent links. An invited account may be linked; suspended or deactivated accounts may not. Creating a new student with a selected parent writes the link as part of the registration transaction.
