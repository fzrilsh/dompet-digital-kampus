import { prisma } from "../../src/infrastructure/prisma.js";

export async function resetDatabase() {
  await prisma.$executeRaw`TRUNCATE TABLE transactions, wallets, users RESTART IDENTITY CASCADE`;
}
