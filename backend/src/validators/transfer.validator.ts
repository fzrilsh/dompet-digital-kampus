import { z } from "zod";
import { AppError } from "../middlewares/error-handler.middleware.js";

export const uuidSchema = z.uuid("Harus berupa UUID yang valid");

export const transferBodySchema = z.object({
  recipientUserId: z.uuid("ID penerima harus berupa UUID yang valid"),
  amount: z
    .number({ error: "Nominal harus berupa angka bulat" })
    .int("Nominal harus berupa angka bulat")
    .min(1, "Nominal minimal Rp1")
    .max(5_000_000, "Nominal maksimal Rp5.000.000"),
  note: z.string().max(140, "Catatan maksimal 140 karakter").nullable().optional(),
});

export type TransferBody = z.infer<typeof transferBodySchema>;

export function normalizeNote(note?: string | null): string | null {
  const trimmed = note?.trim();
  return trimmed ? trimmed : null;
}

export function parseIdempotencyKeyHeader(headerValue: string | string[] | undefined): string {
  const raw = (Array.isArray(headerValue) ? headerValue[0] : headerValue)?.trim();
  if (!raw) {
    throw new AppError(
      400,
      "IDEMPOTENCY_KEY_MISSING",
      "Header Idempotency-Key wajib diisi",
      "Sertakan header Idempotency-Key berupa UUID yang valid.",
    );
  }

  if (!uuidSchema.safeParse(raw).success) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "Input tidak valid",
      "Periksa kembali isian kamu.",
      {
        "Idempotency-Key": ["Header Idempotency-Key harus berupa UUID yang valid"],
      },
    );
  }

  return raw;
}
