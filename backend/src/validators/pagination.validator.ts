import { z } from "zod";

export const emptyToUndefined = <T extends z.ZodType>(schema: T) => {
  return z.preprocess((value) => (value === "" ? undefined : value), schema);
};

export const paginationSchema = z.object({
  page: emptyToUndefined(
    z.coerce
      .number({ error: "page harus berupa angka" })
      .int("page harus bilangan bulat")
      .min(1, "page minimal 1")
      .default(1),
  ),
  pageSize: emptyToUndefined(
    z.coerce
      .number({ error: "pageSize harus berupa angka" })
      .int("pageSize harus bilangan bulat")
      .min(1, "pageSize minimal 1")
      .max(100, "pageSize maksimal 100")
      .default(20),
  ),
});

export const toPaginatedResponse = <T>(items: T[], page: number, pageSize: number, totalItems: number) => {
  return {
    items,
    page,
    pageSize,
    totalItems,
    totalPages: Math.ceil(totalItems / pageSize),
  };
};
