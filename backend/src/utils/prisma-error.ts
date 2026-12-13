export function extractErrorCodes(
  err: unknown,
  depth = 0,
  seen = new Set<object>(),
): Set<string> {
  const codes = new Set<string>();
  if (depth > 5 || typeof err !== "object" || err === null || seen.has(err)) {
    return codes;
  }
  seen.add(err);

  const record = err as Record<string, unknown>;
  for (const field of ["code", "originalCode"] as const) {
    if (typeof record[field] === "string") {
      codes.add(record[field]);
    }
  }

  for (const nested of ["meta", "driverAdapterError", "cause"] as const) {
    if (record[nested] !== undefined) {
      for (const code of extractErrorCodes(record[nested], depth + 1, seen)) {
        codes.add(code);
      }
    }
  }

  return codes;
}

export function isUniqueViolation(err: unknown): boolean {
  const codes = extractErrorCodes(err);
  return codes.has("P2002") || codes.has("23505");
}

export function isDeadlockError(err: unknown): boolean {
  const codes = extractErrorCodes(err);
  return codes.has("P2034") || codes.has("40P01");
}

export const isDeadlock = isDeadlockError;
