import { randomBytes } from "node:crypto";
import argon2 from "argon2";
import {
  Router,
  type Request,
  type Response,
  type RequestHandler,
} from "express";
import { Prisma, type PrismaClient } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../lib/errors.js";
import {
  authenticate,
  authorize,
  requireTrustedOrigin,
} from "../../middleware/auth.js";

export const adminRouter = Router();
const adminOnly = [authenticate, authorize("ADMIN")] as const;
const idParam = z.object({ id: z.string().min(1).max(100) });
const emailSchema = z.string().trim().email().max(320);
const phoneSchema = z
  .string()
  .trim()
  .regex(/^\+?[1-9]\d{7,14}$/)
  .nullable()
  .optional();
const dateSchema = z.coerce.date();
const pageQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  sortBy: z.string().max(40).default("createdAt"),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
  search: z.string().trim().max(100).optional(),
  active: z.enum(["true", "false"]).optional(),
  academicYearId: z.string().optional(),
  departmentId: z.string().optional(),
  classId: z.string().optional(),
  accountStatus: z
    .enum(["INVITED", "ACTIVE", "SUSPENDED", "DEACTIVATED"])
    .optional(),
  status: z
    .enum(["ACTIVE", "COMPLETED", "WITHDRAWN", "TRANSFERRED"])
    .optional(),
});

type Db = PrismaClient | Prisma.TransactionClient;
type AuditPayload = { before?: unknown; after?: unknown; details?: unknown };

function fail(message: string, status = 400, code = "VALIDATION_ERROR"): never {
  throw new AppError(message, status, code);
}
function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}
function requestAudit(req: Request) {
  return {
    ipAddress: req.ip ?? null,
    userAgent: req.get("user-agent")?.slice(0, 500) ?? null,
  };
}
async function audit(
  tx: Db,
  req: Request,
  action: string,
  entity: string,
  entityId: string,
  payload: AuditPayload = {},
) {
  await tx.authAuditEvent.create({
    data: {
      action: "ADMIN_MUTATION",
      userId: req.auth!.id,
      ...requestAudit(req),
      details: {
        action,
        entity,
        entityId,
        ...payload,
      } as Prisma.InputJsonValue,
    },
  });
}
function handle(
  handler: (req: Request, res: Response) => Promise<unknown>,
): RequestHandler {
  return (req, res, next) => {
    void handler(req, res).catch(next);
  };
}
function body<T extends z.ZodTypeAny>(schema: T, req: Request): z.infer<T> {
  return schema.parse(req.body);
}
function params(req: Request) {
  return idParam.parse(req.params);
}
function whereActive(query: z.infer<typeof pageQuery>) {
  return query.active ? { isActive: query.active === "true" } : {};
}
function listResponse<T>(
  data: T[],
  total: number,
  page: number,
  pageSize: number,
) {
  return {
    success: true,
    data: {
      data,
      pagination: {
        page,
        pageSize,
        total,
        pageCount: Math.ceil(total / pageSize),
      },
    },
  };
}
function pageWindow(query: z.infer<typeof pageQuery>) {
  return { skip: (query.page - 1) * query.pageSize, take: query.pageSize };
}
function sort(query: z.infer<typeof pageQuery>, allowed: string[]) {
  return {
    [allowed.includes(query.sortBy) ? query.sortBy : "createdAt"]:
      query.sortOrder,
  };
}
function emailConflict(error: unknown): never {
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  )
    fail(
      "A record with that email, ID, code, or name already exists",
      409,
      "DUPLICATE_RECORD",
    );
  throw error;
}
async function deactivate(
  tx: Db,
  req: Request,
  userId: string,
  profileModel: "teacherProfile" | "studentProfile" | "parentProfile",
  profileId: string,
  entity: string,
) {
  const before = await tx.user.findUnique({ where: { id: userId } });
  if (!before) fail("Record not found", 404, "NOT_FOUND");
  const updated = await tx.user.update({
    where: { id: userId },
    data: { status: "DEACTIVATED" },
  });
  if (profileModel === "teacherProfile")
    await tx.teacherProfile.update({
      where: { id: profileId },
      data: { isActive: false },
    });
  if (profileModel === "studentProfile")
    await tx.studentProfile.update({
      where: { id: profileId },
      data: { enrollmentStatus: "WITHDRAWN" },
    });
  await tx.refreshSession.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date(), revokeReason: "account_deactivated" },
  });
  await audit(tx, req, "deactivate", entity, profileId, {
    before,
    after: updated,
  });
  return updated;
}

adminRouter.use((req, res, next) => {
  // Role workspaces share the admin route prefix but have their own strict role checks below.
  if (["/workspace/teacher", "/workspace/student", "/workspace/parent"].includes(req.path)) return adminOnly[0](req, res, next);
  return adminOnly[0](req, res, (error?: unknown) => error ? next(error) : adminOnly[1](req, res, next));
});

const departmentInput = z.object({
  institutionId: z.string().min(1),
  name: z.string().trim().min(1).max(120),
  code: z.string().trim().min(1).max(24).toUpperCase(),
  isActive: z.boolean().optional(),
});
const yearInput = z
  .object({
    institutionId: z.string().min(1),
    name: z.string().trim().min(1).max(50),
    startsOn: dateSchema,
    endsOn: dateSchema,
    isCurrent: z.boolean().optional(),
  })
  .refine(
    (v) => v.startsOn <= v.endsOn,
    "Academic year end must be on or after its start",
  );
const yearPatchInput = z.object({
  name: z.string().trim().min(1).max(50).optional(),
  startsOn: dateSchema.optional(),
  endsOn: dateSchema.optional(),
  isCurrent: z.boolean().optional(),
});
const termInput = z
  .object({
    academicYearId: z.string().min(1),
    name: z.string().trim().min(1).max(80),
    startsOn: dateSchema,
    endsOn: dateSchema,
  })
  .refine(
    (v) => v.startsOn <= v.endsOn,
    "Term end must be on or after its start",
  );
const termPatchInput = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  startsOn: dateSchema.optional(),
  endsOn: dateSchema.optional(),
});
const classInput = z.object({
  departmentId: z.string().min(1),
  name: z.string().trim().min(1).max(100),
  level: z.number().int().min(0).max(20).nullable().optional(),
  isActive: z.boolean().optional(),
});
const sectionInput = z.object({
  classId: z.string().min(1),
  academicYearId: z.string().min(1),
  name: z.string().trim().min(1).max(30),
  capacity: z.number().int().positive().max(1000).nullable().optional(),
  isActive: z.boolean().optional(),
});
const subjectInput = z.object({
  code: z.string().trim().min(1).max(24).toUpperCase(),
  name: z.string().trim().min(1).max(120),
  isActive: z.boolean().optional(),
});
const teacherInput = z.object({
  email: emailSchema,
  staffId: z.string().trim().min(1).max(40),
  departmentId: z.string().min(1).nullable().optional(),
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().min(1).max(80),
  phone: phoneSchema,
});
const parentInput = z.object({
  email: emailSchema,
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().min(1).max(80),
  phone: phoneSchema,
});
const studentInput = z.object({
  email: emailSchema.optional(),
  studentId: z.string().trim().min(1).max(40).optional(),
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().min(1).max(80),
  dateOfBirth: dateSchema.nullable().optional(),
  phone: phoneSchema,
  guardianContacts: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(120),
        relationship: z.string().trim().min(1).max(40),
        phone: z
          .string()
          .trim()
          .regex(/^\+?[1-9]\d{7,14}$/),
        email: emailSchema.optional(),
      }),
    )
    .max(8)
    .optional(),
  departmentId: z.string().min(1).optional(),
  parentLink: z
    .object({
      parentId: z.string().min(1),
      relationship: z.string().trim().min(1).max(40),
      isPrimaryContact: z.boolean().optional(),
    })
    .optional(),
  classId: z.string().min(1),
  sectionId: z.string().min(1),
  academicYearId: z.string().min(1),
  startsOn: dateSchema,
});
const parentLinkInput = z.object({
  studentId: z.string().min(1),
  relationship: z.string().trim().min(1).max(40),
  isPrimaryContact: z.boolean().optional(),
});
const offeringInput = z.object({
  classId: z.string().min(1),
  sectionId: z.string().min(1).nullable().optional(),
  subjectId: z.string().min(1),
});
const scheduleInput = z.object({
  institutionId: z.string().min(1),
  classId: z.string().min(1),
  sectionId: z.string().min(1),
  classSubjectId: z.string().min(1),
  dayOfWeek: z.number().int().min(0).max(6),
  startsAt: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  endsAt: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  room: z.string().trim().max(80).nullable().optional(),
}).refine((value) => value.startsAt < value.endsAt, "End time must be after start time");
const assignmentInput = z.object({
  teacherId: z.string().min(1),
  classSubjectId: z.string().min(1),
  academicYearId: z.string().min(1),
});
const enrollmentInput = z.object({
  classId: z.string().min(1),
  sectionId: z.string().min(1),
  academicYearId: z.string().min(1),
  startsOn: dateSchema,
});

function mountCrud<T extends z.ZodTypeAny>(config: {
  path: string;
  model: string;
  schema: T;
  patchSchema?: z.ZodObject<z.ZodRawShape>;
  fields: string[];
  searchFields: string[];
  supportsActive?: boolean;
  include?: object;
  buildWhere?: (query: z.infer<typeof pageQuery>) => object;
  auditEntity?: string;
}) {
  const modelName = config.model as string;
  const entity = config.auditEntity ?? config.model;
  adminRouter.get(
    `/${config.path}`,
    handle(async (req, res) => {
      const query = pageQuery.parse(req.query);
      const where = {
        ...(config.supportsActive === false ? {} : whereActive(query)),
        ...(config.buildWhere?.(query) ?? {}),
        ...(query.search
          ? {
              OR: config.searchFields.map((field) => ({
                [field]: { contains: query.search, mode: "insensitive" },
              })),
            }
          : {}),
      };
      const delegate = (
        prisma as unknown as Record<
          string,
          {
            findMany(args: object): Promise<unknown[]>;
            count(args: object): Promise<number>;
          }
        >
      )[modelName]!;
      const [data, total] = await Promise.all([
        delegate.findMany({
          where,
          ...pageWindow(query),
          orderBy: sort(query, config.fields),
          ...(config.include ? { include: config.include } : {}),
        }),
        delegate.count({ where }),
      ]);
      return res.json(listResponse(data, total, query.page, query.pageSize));
    }),
  );
  adminRouter.post(
    `/${config.path}`,
    requireTrustedOrigin,
    handle(async (req, res) => {
      const input = body(config.schema, req);

      const created = await prisma.$transaction(async (tx) => {
        const result = await (
          tx as unknown as Record<
            string,
            { create(args: object): Promise<{ id: string }> }
          >
        )[modelName]!.create({ data: input });
        await audit(tx, req, "create", entity, result.id, { after: input });
        return result;
      });
      return res.status(201).json({ success: true, data: created });
    }),
  );
  adminRouter.patch(
    `/${config.path}/:id`,
    requireTrustedOrigin,
    handle(async (req, res) => {
      const { id } = params(req);
      const input = body(
        (
          config.patchSchema ??
          (config.schema as unknown as z.ZodObject<z.ZodRawShape>)
        ).partial(),
        req,
      );
      try {
        const updated = await prisma.$transaction(async (tx) => {
          const model = (tx as unknown as Record<string, unknown>)[
            modelName
          ] as unknown as {
            findUnique(args: object): Promise<unknown>;
            update(args: object): Promise<unknown>;
          };
          const before = await model.findUnique({ where: { id } });
          if (!before) fail("Record not found", 404, "NOT_FOUND");
          const after = await model.update({ where: { id }, data: input });
          await audit(tx, req, "update", entity, id, { before, after });
          return after;
        });
        return res.json({ success: true, data: updated });
      } catch (error) {
        return emailConflict(error);
      }
    }),
  );
  adminRouter.delete(
    `/${config.path}/:id`,
    requireTrustedOrigin,
    handle(async (req, res) => {
      const { id } = params(req);
      await prisma.$transaction(async (tx) => {
        const model = (tx as unknown as Record<string, unknown>)[
          modelName
        ] as unknown as {
          findUnique(args: object): Promise<unknown>;
          update(args: object): Promise<unknown>;
        };
        const before = await model.findUnique({ where: { id } });
        if (!before) fail("Record not found", 404, "NOT_FOUND");
        if (!("isActive" in (before as object)))
          fail(
            "This record cannot be deactivated; dependent records are protected",
            409,
            "DEPENDENT_RECORDS",
          );
        const after = await model.update({
          where: { id },
          data: { isActive: false },
        });
        await audit(tx, req, "deactivate", entity, id, { before, after });
      });
      return res.json({ success: true, data: { id, isActive: false } });
    }),
  );
}

mountCrud({
  path: "departments",
  model: "department",
  schema: departmentInput,
  patchSchema: departmentInput.omit({ institutionId: true }),
  fields: ["name", "code", "createdAt"],
  searchFields: ["name", "code"],
});
adminRouter.get(
  "/departments",
  handle(async (req, res) => {
    const query = pageQuery.parse(req.query);
    const where = {
      ...whereActive(query),
      ...(query.search ? { OR: [
        { name: { contains: query.search, mode: "insensitive" as const } },
        { code: { contains: query.search, mode: "insensitive" as const } },
      ] } : {}),
    };
    const [data, total] = await Promise.all([
      prisma.department.findMany({ where, ...pageWindow(query), orderBy: { name: query.sortOrder } }),
      prisma.department.count({ where }),
    ]);
    return res.json(listResponse(data, total, query.page, query.pageSize));
  }),
);
mountCrud({
  path: "academic-years",
  model: "academicYear",
  schema: yearInput,
  patchSchema: yearPatchInput,
  fields: ["name", "startsOn", "endsOn", "createdAt"],
  searchFields: ["name"],
  supportsActive: false,
});
adminRouter.get(
  "/academic-years",
  handle(async (req, res) => {
    const query = pageQuery.parse(req.query);
    const where = query.search ? { name: { contains: query.search, mode: "insensitive" as const } } : {};
    const [data, total] = await Promise.all([
      prisma.academicYear.findMany({ where, ...pageWindow(query), orderBy: { startsOn: query.sortOrder } }),
      prisma.academicYear.count({ where }),
    ]);
    return res.json(listResponse(data, total, query.page, query.pageSize));
  }),
);
adminRouter.post(
  "/academic-years/:id/make-current",
  requireTrustedOrigin,
  handle(async (req, res) => {
    const { id } = params(req);
    const after = await prisma.$transaction(async (tx) => {
      const target = await tx.academicYear.findUnique({ where: { id } });
      if (!target) fail("Academic year not found", 404, "NOT_FOUND");
      const before = await tx.academicYear.findMany({
        where: { institutionId: target.institutionId, isCurrent: true },
      });
      await tx.academicYear.updateMany({
        where: { institutionId: target.institutionId, isCurrent: true },
        data: { isCurrent: false },
      });
      const current = await tx.academicYear.update({
        where: { id },
        data: { isCurrent: true },
      });
      await audit(tx, req, "make_current", "AcademicYear", id, {
        before,
        after: current,
      });
      return current;
    });
    return res.json({ success: true, data: after });
  }),
);
mountCrud({
  path: "terms",
  model: "term",
  schema: termInput,
  patchSchema: termPatchInput,
  fields: ["name", "startsOn", "endsOn", "createdAt"],
  searchFields: ["name"],
  buildWhere: (q) =>
    q.academicYearId ? { academicYearId: q.academicYearId } : {},
});
adminRouter.get(
  "/terms",
  handle(async (req, res) => {
    const query = pageQuery.parse(req.query);
    const where = { ...(query.academicYearId ? { academicYearId: query.academicYearId } : {}), ...(query.search ? { name: { contains: query.search, mode: "insensitive" as const } } : {}) };
    const [data, total] = await Promise.all([
      prisma.term.findMany({ where, ...pageWindow(query), orderBy: { startsOn: query.sortOrder } }),
      prisma.term.count({ where }),
    ]);
    return res.json(listResponse(data, total, query.page, query.pageSize));
  }),
);
mountCrud({
  path: "classes",
  model: "class",
  schema: classInput,
  patchSchema: classInput.omit({ departmentId: true }),
  fields: ["name", "level", "createdAt"],
  searchFields: ["name"],
  buildWhere: (q) => (q.departmentId ? { departmentId: q.departmentId } : {}),
});
mountCrud({
  path: "sections",
  model: "section",
  schema: sectionInput,
  patchSchema: sectionInput.omit({ classId: true, academicYearId: true }),
  fields: ["name", "createdAt"],
  searchFields: ["name"],
  buildWhere: (q) => ({
    ...(q.classId ? { classId: q.classId } : {}),
    ...(q.academicYearId ? { academicYearId: q.academicYearId } : {}),
  }),
});
mountCrud({
  path: "subjects",
  model: "subject",
  schema: subjectInput,
  fields: ["name", "code", "createdAt"],
  searchFields: ["name", "code"],
});

adminRouter.get(
  "/holidays",
  handle(async (req, res) => {
    const query = pageQuery.parse(req.query);
    const where: Prisma.HolidayWhereInput = {
      ...(query.search
        ? { name: { contains: query.search, mode: "insensitive" as const } }
        : {}),
    };
    const [data, total] = await Promise.all([
      prisma.holiday.findMany({
        where,
        ...pageWindow(query),
        orderBy: {
          [query.sortBy === "name" || query.sortBy === "date"
            ? query.sortBy
            : "createdAt"]: query.sortOrder,
        },
      }),
      prisma.holiday.count({ where }),
    ]);
    return res.json(listResponse(data, total, query.page, query.pageSize));
  }),
);
const holidayInput = z.object({
  institutionId: z.string().min(1),
  name: z.string().trim().min(1).max(120),
  date: dateSchema,
});
adminRouter.post(
  "/holidays",
  requireTrustedOrigin,
  handle(async (req, res) => {
    const input = body(holidayInput, req);
    const result = await prisma.$transaction(async (tx) => {
      const after = await tx.holiday.create({ data: input });
      await audit(tx, req, "create", "Holiday", after.id, { after });
      return after;
    });
    return res.status(201).json({ success: true, data: result });
  }),
);
adminRouter.patch(
  "/holidays/:id",
  requireTrustedOrigin,
  handle(async (req, res) => {
    const { id } = params(req);
    const input = holidayInput
      .partial()
      .parse(req.body) as Prisma.HolidayUncheckedUpdateInput;
    const result = await prisma.$transaction(async (tx) => {
      const before = await tx.holiday.findUnique({ where: { id } });
      if (!before) fail("Record not found", 404, "NOT_FOUND");
      const after = await tx.holiday.update({ where: { id }, data: input });
      await audit(tx, req, "update", "Holiday", id, { before, after });
      return after;
    });
    return res.json({ success: true, data: result });
  }),
);
adminRouter.delete(
  "/holidays/:id",
  requireTrustedOrigin,
  handle(async (req, res) => {
    const { id } = params(req);
    await prisma.$transaction(async (tx) => {
      const before = await tx.holiday.findUnique({ where: { id } });
      if (!before) fail("Record not found", 404, "NOT_FOUND");
      await tx.holiday.delete({ where: { id } });
      await audit(tx, req, "delete", "Holiday", id, { before });
    });
    return res.json({ success: true, data: { id, deleted: true } });
  }),
);

adminRouter.get(
  "/class-subjects",
  handle(async (req, res) => {
    const query = pageQuery.parse(req.query);
    const where = { ...(query.classId ? { classId: query.classId } : {}) };
    const [data, total] = await Promise.all([
      prisma.classSubject.findMany({
        where,
        ...pageWindow(query),
        orderBy: { createdAt: query.sortOrder },
        include: { class: true, section: true, subject: true },
      }),
      prisma.classSubject.count({ where }),
    ]);
    return res.json(listResponse(data, total, query.page, query.pageSize));
  }),
);
adminRouter.post(
  "/class-subjects",
  requireTrustedOrigin,
  handle(async (req, res) => {
    const input = body(offeringInput, req);
    const offeringData = { ...input, sectionId: input.sectionId ?? null };
    const [classRecord, subject, section] = await Promise.all([
      prisma.class.findUnique({ where: { id: input.classId } }),
      prisma.subject.findUnique({ where: { id: input.subjectId } }),
      input.sectionId
        ? prisma.section.findUnique({ where: { id: input.sectionId } })
        : Promise.resolve(null),
    ]);
    if (
      !classRecord?.isActive ||
      !subject?.isActive ||
      (input.sectionId &&
        (!section?.isActive || section.classId !== input.classId))
    )
      fail(
        "Class, section, and subject must exist and be active; section must belong to the class",
      );
    try {
      const after = await prisma.$transaction(async (tx) => {
        const item = await tx.classSubject.create({ data: offeringData });
        await audit(tx, req, "create", "ClassSubject", item.id, {
          after: item,
        });
        return item;
      });
      return res.status(201).json({ success: true, data: after });
    } catch (error) {
      return emailConflict(error);
    }
  }),
);
adminRouter.delete(
  "/class-subjects/:id",
  requireTrustedOrigin,
  handle(async (req, res) => {
    const { id } = params(req);
    await prisma.$transaction(async (tx) => {
      const before = await tx.classSubject.findUnique({
        where: { id },
        include: { assignments: true },
      });
      if (!before) fail("Record not found", 404, "NOT_FOUND");
      if (before.assignments.length)
        fail(
          "Offering has teacher assignments; deactivate those first",
          409,
          "DEPENDENT_RECORDS",
        );
      await tx.classSubject.delete({ where: { id } });
      await audit(tx, req, "delete", "ClassSubject", id, { before });
    });
    return res.json({ success: true, data: { id, deleted: true } });
  }),
);

adminRouter.get("/class-schedules", handle(async (req, res) => {
  const query = pageQuery.parse(req.query);
  const where: Prisma.ClassScheduleWhereInput = {
    ...(query.classId ? { classId: query.classId } : {}),
    ...(typeof req.query.sectionId === "string" ? { sectionId: req.query.sectionId } : {}),
  };
  const [data, total] = await Promise.all([
    prisma.classSchedule.findMany({ where, ...pageWindow(query), orderBy: [{ dayOfWeek: "asc" }, { startsAt: "asc" }], include: { class: true, section: true, classSubject: { include: { subject: true } } } }),
    prisma.classSchedule.count({ where }),
  ]);
  return res.json(listResponse(data, total, query.page, query.pageSize));
}));
adminRouter.post("/class-schedules", requireTrustedOrigin, handle(async (req, res) => {
  const input = body(scheduleInput, req);
  const [section, offering] = await Promise.all([
    prisma.section.findUnique({ where: { id: input.sectionId } }),
    prisma.classSubject.findUnique({ where: { id: input.classSubjectId } }),
  ]);
  if (!section || section.classId !== input.classId || !offering || offering.classId !== input.classId || (offering.sectionId && offering.sectionId !== input.sectionId)) fail("Schedule must match an existing class section and subject offering");
  const conflict = await prisma.classSchedule.findFirst({ where: { sectionId: input.sectionId, dayOfWeek: input.dayOfWeek, startsAt: { lt: input.endsAt }, endsAt: { gt: input.startsAt } } });
  if (conflict) fail("This schedule overlaps another class period", 409, "SCHEDULE_CONFLICT");
  const result = await prisma.$transaction(async (tx) => {
    const after = await tx.classSchedule.create({ data: { ...input, room: input.room ?? null }, include: { class: true, section: true, classSubject: { include: { subject: true } } } });
    await audit(tx, req, "create", "ClassSchedule", after.id, { after });
    return after;
  });
  return res.status(201).json({ success: true, data: result });
}));
adminRouter.delete("/class-schedules/:id", requireTrustedOrigin, handle(async (req, res) => {
  const { id } = params(req);
  await prisma.$transaction(async (tx) => {
    const before = await tx.classSchedule.findUnique({ where: { id } });
    if (!before) fail("Record not found", 404, "NOT_FOUND");
    await tx.classSchedule.delete({ where: { id } });
    await audit(tx, req, "delete", "ClassSchedule", id, { before });
  });
  return res.json({ success: true, data: { id, deleted: true } });
}));

// Read only role workspaces. Every identity filter comes from the authenticated user.
adminRouter.get("/workspace/teacher", authorize("TEACHER"), handle(async (req, res) => {
  const profile = await prisma.teacherProfile.findUnique({ where: { userId: req.auth!.id } });
  const assignments = profile ? await prisma.teacherAssignment.findMany({
    where: { teacherId: profile.id, isActive: true, academicYear: { isCurrent: true } },
    orderBy: [{ class: { level: "asc" } }, { section: { name: "asc" } }],
    include: { class: true, section: true, subject: true, academicYear: true },
  }) : [];
  return res.json({ success: true, data: { assignments } });
}));
adminRouter.get("/workspace/student", authorize("STUDENT"), handle(async (req, res) => {
  const profile = await prisma.studentProfile.findUnique({ where: { userId: req.auth!.id }, include: {
    enrollments: { where: { status: "ACTIVE", academicYear: { isCurrent: true } }, include: { class: true, section: true, academicYear: true } },
    parentLinks: { include: { parent: { include: { user: { select: { email: true, status: true } } } } } },
  } });
  if (!profile) return res.json({ success: true, data: { student: null } });
  const enrollment = profile.enrollments[0];
  const schedule = enrollment ? await prisma.classSchedule.findMany({ where: { sectionId: enrollment.sectionId }, orderBy: [{ dayOfWeek: "asc" }, { startsAt: "asc" }], include: { classSubject: { include: { subject: true } } } }) : [];
  return res.json({ success: true, data: { student: { studentId: profile.studentId, firstName: profile.firstName, lastName: profile.lastName, enrollment, guardians: profile.parentLinks.map(({ relationship, isPrimaryContact, parent }) => ({ relationship, isPrimaryContact, firstName: parent.firstName, lastName: parent.lastName, email: parent.user.email })) }, schedule } });
}));
adminRouter.get("/workspace/parent", authorize("PARENT"), handle(async (req, res) => {
  const profile = await prisma.parentProfile.findUnique({ where: { userId: req.auth!.id }, include: { childLinks: { include: { student: { include: { user: { select: { status: true } }, enrollments: { where: { status: "ACTIVE", academicYear: { isCurrent: true } }, include: { class: true, section: true, academicYear: true } } } } } } } });
  const children = await Promise.all((profile?.childLinks ?? []).map(async ({ relationship, isPrimaryContact, student }) => {
    const enrollment = student.enrollments[0];
    const schedule = enrollment ? await prisma.classSchedule.findMany({ where: { sectionId: enrollment.sectionId }, orderBy: [{ dayOfWeek: "asc" }, { startsAt: "asc" }], include: { classSubject: { include: { subject: true } } } }) : [];
    return { studentId: student.studentId, firstName: student.firstName, lastName: student.lastName, accountStatus: student.user.status, relationship, isPrimaryContact, enrollment, schedule };
  }));
  return res.json({ success: true, data: { children } });
}));

adminRouter.get(
  "/teacher-assignments",
  handle(async (req, res) => {
    const query = pageQuery.parse(req.query);
    const where = {
      ...(query.academicYearId ? { academicYearId: query.academicYearId } : {}),
      ...(query.classId ? { classId: query.classId } : {}),
      ...(query.active ? { isActive: query.active === "true" } : {}),
    };
    const [data, total] = await Promise.all([
      prisma.teacherAssignment.findMany({
        where,
        ...pageWindow(query),
        orderBy: { createdAt: query.sortOrder },
        include: {
          teacher: {
            include: { user: { select: { email: true, status: true } } },
          },
          class: true,
          section: true,
          subject: true,
          academicYear: true,
        },
      }),
      prisma.teacherAssignment.count({ where }),
    ]);
    return res.json(listResponse(data, total, query.page, query.pageSize));
  }),
);
adminRouter.post(
  "/teacher-assignments",
  requireTrustedOrigin,
  handle(async (req, res) => {
    const input = body(assignmentInput, req);
    try {
      const after = await prisma.$transaction(async (tx) => {
        const [teacher, offering, year] = await Promise.all([
          tx.teacherProfile.findUnique({
            where: { id: input.teacherId },
            include: { user: true },
          }),
          tx.classSubject.findUnique({
            where: { id: input.classSubjectId },
            include: { section: true, class: true, subject: true },
          }),
          tx.academicYear.findUnique({
            where: { id: input.academicYearId },
          }),
        ]);
        if (!teacher?.isActive || teacher.user.status !== "ACTIVE")
          fail(
            "Deactivated teachers cannot receive assignments",
            409,
            "INACTIVE_USER",
          );
        if (
          !offering ||
          !offering.class.isActive ||
          !offering.subject.isActive ||
          !offering.section?.isActive ||
          offering.section.academicYearId !== input.academicYearId ||
          !year
        )
          fail(
            "Assignment must reference an active section-specific subject offering in the selected academic year",
          );
        const data = {
          teacherId: input.teacherId,
          classSubjectId: offering.id,
          classId: offering.classId,
          sectionId: offering.sectionId!,
          subjectId: offering.subjectId,
          academicYearId: input.academicYearId,
        };
        const item = await tx.teacherAssignment.create({ data });
        await audit(tx, req, "create", "TeacherAssignment", item.id, {
          after: item,
        });
        return item;
      });
      return res.status(201).json({ success: true, data: after });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      )
        fail(
          "This teacher is already assigned to this subject offering for the selected academic year",
          409,
          "DUPLICATE_ASSIGNMENT",
        );
      return emailConflict(error);
    }
  }),
);
adminRouter.patch(
  "/teacher-assignments/:id",
  requireTrustedOrigin,
  handle(async (req, res) => {
    const { id } = params(req);
    const input = z.object({ isActive: z.boolean() }).parse(req.body);
    const result = await prisma.$transaction(async (tx) => {
      const before = await tx.teacherAssignment.findUnique({ where: { id } });
      if (!before) fail("Record not found", 404, "NOT_FOUND");
      const after = await tx.teacherAssignment.update({
        where: { id },
        data: input,
      });
      await audit(tx, req, "update", "TeacherAssignment", id, {
        before,
        after,
      });
      return after;
    });
    return res.json({ success: true, data: result });
  }),
);

function generatedStudentId(year: number) {
  return `STU-${year}-${randomBytes(4).toString("hex").toUpperCase()}`;
}
const invitePasswordHash = (input: string) =>
  argon2.hash(input, { type: argon2.argon2id });
const studentEmailFor = (studentId: string) =>
  `student.${studentId.toLowerCase()}@attendly.local`;
async function createUser(
  tx: Db,
  input: { email: string; role: "TEACHER" | "STUDENT" | "PARENT" },
) {
  const emailNormalized = normalizeEmail(input.email);
  const existing = await tx.user.findUnique({ where: { emailNormalized } });
  if (existing) fail("Email is already in use", 409, "DUPLICATE_EMAIL");
  return tx.user.create({
    data: {
      email: input.email.trim(),
      emailNormalized,
      passwordHash: await invitePasswordHash(
        randomBytes(32).toString("base64url"),
      ),
      role: input.role,
      status: "INVITED",
    },
  });
}

adminRouter.get(
  "/teachers",
  handle(async (req, res) => {
    const query = pageQuery.parse(req.query);
    const where = {
      ...whereActive(query),
      ...(query.departmentId ? { departmentId: query.departmentId } : {}),
      ...(query.accountStatus ? { user: { status: query.accountStatus } } : {}),
      ...(query.search
        ? {
            OR: [
              {
                firstName: {
                  contains: query.search,
                  mode: "insensitive" as const,
                },
              },
              {
                lastName: {
                  contains: query.search,
                  mode: "insensitive" as const,
                },
              },
              {
                staffId: {
                  contains: query.search,
                  mode: "insensitive" as const,
                },
              },
              {
                user: {
                  email: {
                    contains: query.search,
                    mode: "insensitive" as const,
                  },
                },
              },
            ],
          }
        : {}),
    };
    const [data, total] = await Promise.all([
      prisma.teacherProfile.findMany({
        where,
        ...pageWindow(query),
        orderBy: {
          [query.sortBy === "staffId"
            ? "staffId"
            : query.sortBy === "firstName"
              ? "firstName"
              : "createdAt"]: query.sortOrder,
        },
        include: {
          user: { select: { id: true, email: true, status: true } },
          department: true,
        },
      }),
      prisma.teacherProfile.count({ where }),
    ]);
    return res.json(listResponse(data, total, query.page, query.pageSize));
  }),
);
adminRouter.post(
  "/teachers",
  requireTrustedOrigin,
  handle(async (req, res) => {
    const input = body(teacherInput, req);
    try {
      const result = await prisma.$transaction(async (tx) => {
        const user = await createUser(tx, {
          email: input.email,
          role: "TEACHER",
        });
        const profile = await tx.teacherProfile.create({
          data: {
            userId: user.id,
            staffId: input.staffId,
            departmentId: input.departmentId ?? null,
            firstName: input.firstName,
            lastName: input.lastName,
            phone: input.phone ?? null,
          },
          include: {
            user: { select: { id: true, email: true, status: true } },
          },
        });
        await audit(tx, req, "create", "TeacherProfile", profile.id, {
          after: { profile, invited: true },
        });
        return profile;
      });
      return res.status(201).json({ success: true, data: result });
    } catch (error) {
      return emailConflict(error);
    }
  }),
);
adminRouter.patch(
  "/teachers/:id",
  requireTrustedOrigin,
  handle(async (req, res) => {
    const { id } = params(req);
    const input = z
      .object({
        staffId: z.string().trim().min(1).max(40).optional(),
        departmentId: z.string().min(1).nullable().optional(),
        firstName: z.string().trim().min(1).max(80).optional(),
        lastName: z.string().trim().min(1).max(80).optional(),
        phone: phoneSchema,
      })
      .parse(req.body);
    try {
      const result = await prisma.$transaction(async (tx) => {
        const before = await tx.teacherProfile.findUnique({ where: { id } });
        if (!before) fail("Record not found", 404, "NOT_FOUND");
        const after = await tx.teacherProfile.update({
          where: { id },
          data: input as Prisma.TeacherProfileUncheckedUpdateInput,
        });
        await audit(tx, req, "update", "TeacherProfile", id, { before, after });
        return after;
      });
      return res.json({ success: true, data: result });
    } catch (error) {
      return emailConflict(error);
    }
  }),
);
adminRouter.delete(
  "/teachers/:id",
  requireTrustedOrigin,
  handle(async (req, res) => {
    const { id } = params(req);
    const result = await prisma.$transaction(async (tx) => {
      const profile = await tx.teacherProfile.findUnique({ where: { id } });
      if (!profile) fail("Record not found", 404, "NOT_FOUND");
      return deactivate(
        tx,
        req,
        profile.userId,
        "teacherProfile",
        id,
        "TeacherProfile",
      );
    });
    return res.json({ success: true, data: { id, status: result.status } });
  }),
);

adminRouter.get(
  "/parents",
  handle(async (req, res) => {
    const query = pageQuery.parse(req.query);
    const where = {
      ...(query.search
        ? {
            OR: [
              {
                firstName: {
                  contains: query.search,
                  mode: "insensitive" as const,
                },
              },
              {
                lastName: {
                  contains: query.search,
                  mode: "insensitive" as const,
                },
              },
              {
                user: {
                  email: {
                    contains: query.search,
                    mode: "insensitive" as const,
                  },
                },
              },
            ],
          }
        : {}),
    };
    const [data, total] = await Promise.all([
      prisma.parentProfile.findMany({
        where,
        ...pageWindow(query),
        orderBy: { createdAt: query.sortOrder },
        include: {
          user: { select: { id: true, email: true, status: true } },
          childLinks: { include: { student: true } },
        },
      }),
      prisma.parentProfile.count({ where }),
    ]);
    return res.json(listResponse(data, total, query.page, query.pageSize));
  }),
);
adminRouter.post(
  "/parents",
  requireTrustedOrigin,
  handle(async (req, res) => {
    const input = body(parentInput, req);
    try {
      const result = await prisma.$transaction(async (tx) => {
        const user = await createUser(tx, {
          email: input.email,
          role: "PARENT",
        });
        const profile = await tx.parentProfile.create({
          data: {
            userId: user.id,
            firstName: input.firstName,
            lastName: input.lastName,
            phone: input.phone ?? null,
          },
        });
        await audit(tx, req, "create", "ParentProfile", profile.id, {
          after: { profile, invited: true },
        });
        return profile;
      });
      return res.status(201).json({ success: true, data: result });
    } catch (error) {
      return emailConflict(error);
    }
  }),
);
adminRouter.patch(
  "/parents/:id",
  requireTrustedOrigin,
  handle(async (req, res) => {
    const { id } = params(req);
    const input = z
      .object({
        firstName: z.string().trim().min(1).max(80).optional(),
        lastName: z.string().trim().min(1).max(80).optional(),
        phone: phoneSchema,
      })
      .parse(req.body);
    const result = await prisma.$transaction(async (tx) => {
      const before = await tx.parentProfile.findUnique({ where: { id } });
      if (!before) fail("Record not found", 404, "NOT_FOUND");
      const after = await tx.parentProfile.update({
        where: { id },
        data: input as Prisma.ParentProfileUncheckedUpdateInput,
      });
      await audit(tx, req, "update", "ParentProfile", id, { before, after });
      return after;
    });
    return res.json({ success: true, data: result });
  }),
);
adminRouter.delete(
  "/parents/:id",
  requireTrustedOrigin,
  handle(async (req, res) => {
    const { id } = params(req);
    const result = await prisma.$transaction(async (tx) => {
      const profile = await tx.parentProfile.findUnique({ where: { id } });
      if (!profile) fail("Record not found", 404, "NOT_FOUND");
      return deactivate(
        tx,
        req,
        profile.userId,
        "parentProfile",
        id,
        "ParentProfile",
      );
    });
    return res.json({ success: true, data: { id, status: result.status } });
  }),
);
adminRouter.post(
  "/parents/:id/children",
  requireTrustedOrigin,
  handle(async (req, res) => {
    const { id: parentId } = params(req);
    const input = body(parentLinkInput, req);
    const [parent, student] = await Promise.all([
      prisma.parentProfile.findUnique({
        where: { id: parentId },
        include: { user: true },
      }),
      prisma.studentProfile.findUnique({
        where: { id: input.studentId },
        include: { user: true },
      }),
    ]);
    if (
      !parent ||
      !["ACTIVE", "INVITED"].includes(parent.user.status) ||
      !student ||
      !["ACTIVE", "INVITED"].includes(student.user.status)
    )
      fail(
        "Only active or invited parent and student accounts can be linked",
        409,
        "INACTIVE_USER",
      );
    const result = await prisma.$transaction(async (tx) => {
      if (input.isPrimaryContact)
        await tx.parentStudentLink.updateMany({
          where: { studentId: input.studentId },
          data: { isPrimaryContact: false },
        });
      const link = await tx.parentStudentLink.create({
        data: {
          parentId,
          studentId: input.studentId,
          relationship: input.relationship,
          isPrimaryContact: input.isPrimaryContact ?? false,
        },
      });
      await audit(tx, req, "link", "ParentStudentLink", link.id, {
        after: link,
      });
      return link;
    });
    return res.status(201).json({ success: true, data: result });
  }),
);
adminRouter.delete(
  "/parents/:id/children/:studentId",
  requireTrustedOrigin,
  handle(async (req, res) => {
    const { id: parentId } = params(req);
    const studentId = z.string().min(1).parse(req.params.studentId);
    await prisma.$transaction(async (tx) => {
      const before = await tx.parentStudentLink.findUnique({
        where: { parentId_studentId: { parentId, studentId } },
      });
      if (!before) fail("Parent-student link not found", 404, "NOT_FOUND");
      await tx.parentStudentLink.delete({
        where: { parentId_studentId: { parentId, studentId } },
      });
      await audit(tx, req, "unlink", "ParentStudentLink", before.id, {
        before,
      });
    });
    return res.json({
      success: true,
      data: { parentId, studentId, linked: false },
    });
  }),
);

adminRouter.get(
  "/students",
  handle(async (req, res) => {
    const query = pageQuery.parse(req.query);
    const where = {
      ...(query.departmentId ? { departmentId: query.departmentId } : {}),
      ...(query.accountStatus ? { user: { status: query.accountStatus } } : {}),
      ...(query.status ? { enrollmentStatus: query.status } : {}),
      ...(query.search
        ? {
            OR: [
              {
                firstName: {
                  contains: query.search,
                  mode: "insensitive" as const,
                },
              },
              {
                lastName: {
                  contains: query.search,
                  mode: "insensitive" as const,
                },
              },
              {
                studentId: {
                  contains: query.search,
                  mode: "insensitive" as const,
                },
              },
              {
                user: {
                  email: {
                    contains: query.search,
                    mode: "insensitive" as const,
                  },
                },
              },
            ],
          }
        : {}),
    };
    const [data, total] = await Promise.all([
      prisma.studentProfile.findMany({
        where,
        ...pageWindow(query),
        orderBy: {
          [query.sortBy === "studentId"
            ? "studentId"
            : query.sortBy === "firstName"
              ? "firstName"
              : "createdAt"]: query.sortOrder,
        },
        include: {
          user: { select: { id: true, email: true, status: true } },
          department: true,
          enrollments: {
            include: { class: true, section: true, academicYear: true },
          },
          parentLinks: {
            include: {
              parent: { include: { user: { select: { email: true } } } },
            },
          },
        },
      }),
      prisma.studentProfile.count({ where }),
    ]);
    return res.json(listResponse(data, total, query.page, query.pageSize));
  }),
);
adminRouter.post(
  "/students",
  requireTrustedOrigin,
  handle(async (req, res) => {
    const input = body(studentInput, req);
    const hash = await invitePasswordHash(
      randomBytes(32).toString("base64url"),
    );
    try {
      const result = await prisma.$transaction(async (tx) => {
        const [academicYear, classroom, section, parent] = await Promise.all([
          tx.academicYear.findUnique({ where: { id: input.academicYearId } }),
          tx.class.findUnique({
            where: { id: input.classId },
            include: { department: true },
          }),
          tx.section.findUnique({ where: { id: input.sectionId } }),
          input.parentLink
            ? tx.parentProfile.findUnique({
                where: { id: input.parentLink.parentId },
                include: { user: true },
              })
            : Promise.resolve(null),
        ]);
        if (
          !academicYear ||
          !classroom?.isActive ||
          !section?.isActive ||
          section.classId !== input.classId ||
          section.academicYearId !== input.academicYearId
        )
          fail(
            "Enrollment requires an active class and a section belonging to that class and academic year",
          );
        if (
          !classroom.department.isActive ||
          (input.departmentId && input.departmentId !== classroom.departmentId)
        )
          fail("Student department must match the selected class");
        if (
          input.parentLink &&
          (!parent || !["ACTIVE", "INVITED"].includes(parent.user.status))
        )
          fail(
            "Only an active or invited parent account can be linked during registration",
            409,
            "INACTIVE_USER",
          );

        const yearLabel = input.startsOn.getUTCFullYear();
        const studentId = input.studentId ?? generatedStudentId(yearLabel);
        const email = input.email ?? studentEmailFor(studentId);
        const emailNormalized = normalizeEmail(email);
        if (await tx.user.findUnique({ where: { emailNormalized } }))
          fail("Email is already in use", 409, "DUPLICATE_EMAIL");
        if (await tx.studentProfile.findUnique({ where: { studentId } }))
          fail("Student ID is already in use", 409, "DUPLICATE_STUDENT_ID");
        const user = await tx.user.create({
          data: {
            email: email.trim(),
            emailNormalized,
            passwordHash: hash,
            role: "STUDENT",
            status: "INVITED",
          },
        });
        const profile = await tx.studentProfile.create({
          data: {
            userId: user.id,
            studentId,
            departmentId: classroom.departmentId,
            firstName: input.firstName,
            lastName: input.lastName,
            dateOfBirth: input.dateOfBirth ?? null,
            phone: input.phone ?? null,
            ...(input.guardianContacts
              ? {
                  guardianContacts:
                    input.guardianContacts as Prisma.InputJsonValue,
                }
              : {}),
          },
        });
        const enrollment = await tx.enrollment.create({
          data: {
            studentId: profile.id,
            classId: input.classId,
            sectionId: input.sectionId,
            academicYearId: input.academicYearId,
            startsOn: input.startsOn,
          },
        });
        let parentLink = null;
        if (input.parentLink && parent) {
          if (input.parentLink.isPrimaryContact)
            await tx.parentStudentLink.updateMany({
              where: { studentId: profile.id },
              data: { isPrimaryContact: false },
            });
          parentLink = await tx.parentStudentLink.create({
            data: {
              parentId: parent.id,
              studentId: profile.id,
              relationship: input.parentLink.relationship,
              isPrimaryContact: input.parentLink.isPrimaryContact ?? false,
            },
          });
          await audit(tx, req, "link", "ParentStudentLink", parentLink.id, {
            after: parentLink,
          });
        }
        await audit(tx, req, "create", "StudentProfile", profile.id, {
          after: {
            profile,
            enrollment,
            parentLink,
            email: emailNormalized,
            invited: true,
          },
        });
        return { ...profile, enrollment, parentLink };
      });
      return res.status(201).json({ success: true, data: result });
    } catch (error) {
      return emailConflict(error);
    }
  }),
);
adminRouter.patch(
  "/students/:id",
  requireTrustedOrigin,
  handle(async (req, res) => {
    const { id } = params(req);
    const input = z
      .object({
        firstName: z.string().trim().min(1).max(80).optional(),
        lastName: z.string().trim().min(1).max(80).optional(),
        dateOfBirth: dateSchema.nullable().optional(),
        phone: phoneSchema,
        departmentId: z.string().min(1).nullable().optional(),
        enrollmentStatus: z
          .enum(["ACTIVE", "COMPLETED", "WITHDRAWN", "TRANSFERRED"])
          .optional(),
      })
      .parse(req.body);
    const result = await prisma.$transaction(async (tx) => {
      const before = await tx.studentProfile.findUnique({ where: { id } });
      if (!before) fail("Record not found", 404, "NOT_FOUND");
      const after = await tx.studentProfile.update({
        where: { id },
        data: input as Prisma.StudentProfileUncheckedUpdateInput,
      });
      await audit(tx, req, "update", "StudentProfile", id, { before, after });
      return after;
    });
    return res.json({ success: true, data: result });
  }),
);
adminRouter.patch(
  "/students/:id/enrollment",
  requireTrustedOrigin,
  handle(async (req, res) => {
    const { id: studentId } = params(req);
    const input = body(enrollmentInput, req);
    const [student, year, classroom, section] = await Promise.all([
      prisma.studentProfile.findUnique({
        where: { id: studentId },
        include: { user: true },
      }),
      prisma.academicYear.findUnique({ where: { id: input.academicYearId } }),
      prisma.class.findUnique({ where: { id: input.classId } }),
      prisma.section.findUnique({ where: { id: input.sectionId } }),
    ]);
    if (!student || student.user.status !== "ACTIVE")
      fail("Deactivated students cannot be enrolled", 409, "INACTIVE_USER");
    if (
      !year ||
      !classroom?.isActive ||
      !section?.isActive ||
      section.classId !== input.classId ||
      section.academicYearId !== input.academicYearId
    )
      fail(
        "Enrollment requires an active class and section in the selected academic year",
      );
    const existing = await prisma.enrollment.findFirst({
      where: {
        studentId,
        academicYearId: input.academicYearId,
        status: "ACTIVE",
      },
    });
    if (existing?.status === "ACTIVE") {
      const after = await prisma.$transaction(async (tx) => {
        const before = await tx.enrollment.update({
          where: { id: existing.id },
          data: { status: "TRANSFERRED", endsOn: input.startsOn },
        });
        const next = await tx.enrollment.create({
          data: {
            studentId,
            classId: input.classId,
            sectionId: input.sectionId,
            academicYearId: input.academicYearId,
            startsOn: input.startsOn,
          },
        });
        await audit(tx, req, "reassign", "Enrollment", next.id, {
          before,
          after: next,
        });
        return next;
      });
      return res.status(201).json({ success: true, data: after });
    }

    const result = await prisma.$transaction(async (tx) => {
      const after = await tx.enrollment.create({
        data: {
          studentId,
          classId: input.classId,
          sectionId: input.sectionId,
          academicYearId: input.academicYearId,
          startsOn: input.startsOn,
        },
      });
      await audit(tx, req, "enroll", "Enrollment", after.id, { after });
      return after;
    });
    return res.status(201).json({ success: true, data: result });
  }),
);
adminRouter.delete(
  "/students/:id",
  requireTrustedOrigin,
  handle(async (req, res) => {
    const { id } = params(req);
    const profile = await prisma.studentProfile.findUnique({ where: { id } });
    if (!profile) fail("Record not found", 404, "NOT_FOUND");
    const result = await prisma.$transaction(async (tx) =>
      deactivate(
        tx,
        req,
        profile.userId,
        "studentProfile",
        id,
        "StudentProfile",
      ),
    );
    return res.json({ success: true, data: { id, status: result.status } });
  }),
);
