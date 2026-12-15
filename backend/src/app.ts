import compression from "compression";
import cors from "cors";
import express from "express";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import { pinoHttp } from "pino-http";
import { isTrustedOrigin } from "./config/env.js";
import { errorHandler, notFound } from "./middleware/error-handler.js";
import { requestId } from "./middleware/request-id.js";
import { logger } from "./lib/logger.js";
import { healthRouter } from "./modules/health/health.routes.js";
import { openApiDocument } from "./openapi.js";
import { authRouter } from "./modules/auth/auth.routes.js";
import { adminRouter } from "./modules/admin/admin.routes.js";
import { biometricsRouter } from "./modules/biometrics/biometrics.routes.js";
import { redactHeaders } from "./lib/log-redaction.js";
import { attendanceRouter } from "./modules/attendance/attendance.routes.js";

export const app = express();

app.disable("x-powered-by");
app.use(requestId);
app.use(
  pinoHttp({
    logger,
    customProps: (_req, res) => ({ requestId: res.locals.requestId }),
    serializers: {
      req: (serialized) => ({
        ...serialized,
        headers: redactHeaders(
          serialized.headers as Record<string, unknown> | undefined,
        ),
      }),
      res: (serialized) => ({
        ...serialized,
        headers: redactHeaders(
          serialized.headers as Record<string, unknown> | undefined,
        ),
      }),
    },
  }),
);
app.use(helmet());
app.use(cors({ origin: (origin, callback) => callback(null, !origin || isTrustedOrigin(origin)), credentials: true }));
app.use(compression());
app.use(express.json({ limit: "256kb" }));
app.use(
  rateLimit({
    windowMs: 60_000,
    limit: 120,
    standardHeaders: "draft-8",
    legacyHeaders: false,
  }),
);

const api = express.Router();
api.get("/openapi.json", (_req, res) => res.json(openApiDocument));
api.use("/health", healthRouter);
api.use("/auth", authRouter);
api.use("/admin", adminRouter);
api.use("/attendance", attendanceRouter);
api.use("/", biometricsRouter);
app.use("/api/v1", api);

app.use(notFound);
app.use(errorHandler);
