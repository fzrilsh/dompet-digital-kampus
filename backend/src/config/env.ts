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
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error(`Konfigurasi .env tidak valid:\n${z.prettifyError(parsed.error)}`);
  process.exit(1);
}

export const env = {
  ...parsed.data,
  corsOrigins: parsed.data.CORS_ORIGIN.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
  faultInjectionEnabled: parsed.data.FAULT_INJECTION_ENABLED && parsed.data.NODE_ENV !== "production",
  redisUrl: parsed.data.REDIS_URL,
  idempotencyCacheTtlSeconds: parsed.data.IDEMPOTENCY_CACHE_TTL_SECONDS,
};
