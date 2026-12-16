import cors from "cors";
import express, { type Express } from "express";
import swaggerUi from "swagger-ui-express";
import { env } from "./config/env.js";
import { getHealth } from "./controllers/health.controller.js";
import { errorHandler, notFoundHandler } from "./middlewares/error-handler.middleware.js";
import { createAdminRouter } from "./routes/admin.route.js";
import { createAuthRouter } from "./routes/auth.routes.js";
import meRouter from "./routes/user.route.js";
import { generateOpenApiDocument } from "./docs/openapi.js";
import { postTransfer } from "./controllers/me/transfers.controller.js";
import { requireAuth, requireRole } from "./middlewares/auth.middleware.js";
import { createRateLimiters, type RateLimitConfig } from "./middlewares/rate-limit.middleware.js";

export interface CreateAppOptions {
  rateLimit?: Partial<RateLimitConfig>;
}

export function createApp(options: CreateAppOptions = {}): Express {
  const app = express();
  const rateLimiters = createRateLimiters({ ...env.rateLimit, ...options.rateLimit });

  // Percayai 1 hop reverse proxy (Nginx) agar IP klien dibaca dari X-Forwarded-For.
  app.set("trust proxy", 1);
  app.disable("x-powered-by");
  app.use(
    cors({
      origin: env.corsOrigins,
      exposedHeaders: [
        "Idempotent-Replayed",
        "Retry-After",
        "RateLimit-Limit",
        "RateLimit-Remaining",
        "RateLimit-Reset",
      ],
    }),
  );
  app.use(express.json({ limit: "100kb" }));

  app.get("/health", getHealth);
  app.use("/api/auth", createAuthRouter(rateLimiters.login));
  app.post("/api/me/transfers", requireAuth, requireRole("USER"), rateLimiters.transfer, postTransfer);
  app.use("/api/me", meRouter);
  app.use("/api/admin", createAdminRouter(rateLimiters.topup));

  const openApiDocument = generateOpenApiDocument();
  app.get("/api/docs/openapi.json", (_req, res) => {
    res.json(openApiDocument);
  });
  app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(openApiDocument));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
