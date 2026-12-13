import { afterAll, beforeEach, inject } from "vitest";

process.env.NODE_ENV = "test";
process.env.DATABASE_URL = inject("databaseUrl");
process.env.JWT_SECRET = "rahasia_khusus_test_minimal_32_karakter";
process.env.JWT_EXPIRES_IN = "2h";
process.env.FAULT_INJECTION_ENABLED = "true";

const { prisma } = await import("../../src/infrastructure/prisma.js");
const { resetDatabase } = await import("./dbReset.js");

beforeEach(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await prisma.$disconnect();
});
