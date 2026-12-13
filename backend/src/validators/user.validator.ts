import { z } from "zod";
import { paginationSchema } from "./pagination.validator.js";

export const recipientsQuerySchema = z.object({
  search: z.string().trim().max(50, "Kata kunci maksimal 50 karakter").optional(),
});

export const transactionsQuerySchema = paginationSchema;
