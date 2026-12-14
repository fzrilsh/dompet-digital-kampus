import { z } from "zod";
import { emptyToUndefined, paginationSchema } from "./pagination.validator.js";

export const usersQuerySchema = paginationSchema.extend({
  search: z.string().trim().max(50, "Kata kunci maksimal 50 karakter").optional(),
});

export const topupBodySchema = z.object({
  userId: z.uuid("userId harus berupa UUID yang valid"),
  amount: z
    .number({ error: "Nominal harus berupa angka bulat" })
    .int("Nominal harus berupa angka bulat")
    .min(1_000, "Nominal minimal Rp1.000")
    .max(10_000_000, "Nominal maksimal Rp10.000.000"),
  note: z.string().max(140, "Catatan maksimal 140 karakter").nullable().optional(),
});

export const adminTransactionsQuerySchema = paginationSchema
  .extend({
    type: emptyToUndefined(
      z.enum(["TRANSFER", "TOPUP"], { error: "type harus TRANSFER atau TOPUP" }).optional(),
    ),
    userId: emptyToUndefined(z.uuid("userId harus berupa UUID yang valid").optional()),
    from: emptyToUndefined(z.iso.date("from harus berformat YYYY-MM-DD").optional()),
    to: emptyToUndefined(z.iso.date("to harus berformat YYYY-MM-DD").optional()),
  })
  .refine((query) => !query.from || !query.to || query.from <= query.to, {
    message: "Tanggal from tidak boleh lebih besar dari to",
    path: ["from"],
  });
