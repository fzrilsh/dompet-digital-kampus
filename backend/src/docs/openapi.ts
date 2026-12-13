import { OpenAPIRegistry, OpenApiGeneratorV31, extendZodWithOpenApi } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";

extendZodWithOpenApi(z);

// Setiap endpoint baru didaftarkan ke registry ini agar muncul di Swagger UI
// dan di docs/api/openapi.json.
export const registry = new OpenAPIRegistry();

export const bearerAuth = registry.registerComponent("securitySchemes", "bearerAuth", {
  type: "http",
  scheme: "bearer",
  bearerFormat: "JWT",
});

export const ProblemDetailsSchema = registry.register(
  "ProblemDetails",
  z.object({
    type: z.string().meta({ example: "about:blank" }),
    title: z.string().meta({ example: "Input tidak valid" }),
    status: z.number().int().meta({ example: 400 }),
    detail: z.string().meta({ example: "Periksa kembali isian kamu." }),
    code: z.string().meta({ example: "VALIDATION_ERROR" }),
    errors: z.record(z.string(), z.array(z.string())).optional(),
  }),
);

export function problemResponse(description: string) {
  return {
    description,
    content: { "application/problem+json": { schema: ProblemDetailsSchema } },
  };
}

const HealthSchema = registry.register(
  "Health",
  z.object({
    status: z.enum(["ok", "error"]),
    database: z.enum(["up", "down"]),
  }),
);

registry.registerPath({
  method: "get",
  path: "/health",
  tags: ["Health"],
  summary: "Cek kesehatan server dan koneksi PostgreSQL (E10)",
  responses: {
    200: {
      description: "Server dan database berjalan",
      content: { "application/json": { schema: HealthSchema, example: { status: "ok", database: "up" } } },
    },
    503: {
      description: "Database tidak bisa dihubungi",
      content: { "application/json": { schema: HealthSchema, example: { status: "error", database: "down" } } },
    },
  },
});

export function generateOpenApiDocument() {
  return new OpenApiGeneratorV31(registry.definitions).generateDocument({
    openapi: "3.1.0",
    info: {
      title: "Dompet Digital Kampus API",
      version: "1.0.0",
      description: "Kontrak lengkap ada di docs/api/api-contract.md. Semua error memakai format application/problem+json.",
    },
  });
}
