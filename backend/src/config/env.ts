import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(8080),
  DATABASE_URL: z.string().min(1, "DATABASE_URL wajib diisi"),
  CORS_ORIGIN: z.string().default("http://localhost:5173"),
  JWT_SECRET: z.string().min(32, "JWT_SECRET minimal 32 karakter"),
  JWT_EXPIRES_IN: z
    .string()
    .regex(/^\d+[smhd]$/, "JWT_EXPIRES_IN harus berformat angka + satuan, contoh 2h atau 30m")
    .default("2h"),
  FAULT_INJECTION_ENABLED: z
    .enum(["true", "false"])
    .default("false")
    .transform((value) => value === "true"),
  REDIS_URL: z
    .string()
    .trim()
    .optional()
    .transform((value) => (value ? value : undefined))
    .refine(
      (value) => value === undefined || value.startsWith("redis://") || value.startsWith("rediss://"),
      "REDIS_URL harus diawali redis:// atau rediss://",
    ),
  IDEMPOTENCY_CACHE_TTL_SECONDS: z.coerce.number().int().positive().default(86_400),
  RATE_LIMIT_ENABLED: z.enum(["true", "false"]).optional(),
  RATE_LIMIT_WINDOW_SECONDS: z.coerce.number().int().positive().default(10),
  RATE_LIMIT_TRANSFER_PER_WINDOW: z.coerce.number().int().positive().default(5),
  RATE_LIMIT_TOPUP_PER_WINDOW: z.coerce.number().int().positive().default(10),
  RATE_LIMIT_LOGIN_PER_WINDOW: z.coerce.number().int().positive().default(10),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error(`Konfigurasi .env tidak valid:\n${z.prettifyError(parsed.error)}`);
  process.exit(1);
}

const rateLimitEnabled =
  parsed.data.RATE_LIMIT_ENABLED !== undefined
    ? parsed.data.RATE_LIMIT_ENABLED === "true"
    : parsed.data.NODE_ENV !== "test";

export const env = {
  ...parsed.data,
  corsOrigins: parsed.data.CORS_ORIGIN.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
  faultInjectionEnabled: parsed.data.FAULT_INJECTION_ENABLED && parsed.data.NODE_ENV !== "production",
  redisUrl: parsed.data.REDIS_URL,
  idempotencyCacheTtlSeconds: parsed.data.IDEMPOTENCY_CACHE_TTL_SECONDS,
  rateLimit: {
    enabled: rateLimitEnabled,
    windowMs: parsed.data.RATE_LIMIT_WINDOW_SECONDS * 1000,
    loginMax: parsed.data.RATE_LIMIT_LOGIN_PER_WINDOW,
    transferMax: parsed.data.RATE_LIMIT_TRANSFER_PER_WINDOW,
    topupMax: parsed.data.RATE_LIMIT_TOPUP_PER_WINDOW,
  },
};
