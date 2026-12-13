import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client.js";

type Role = "ADMIN" | "USER";

type SeedUser = {
  username: string;
  fullName: string;
  password: string;
  role: Role;
};

type SeedTransaction =
  | { type: "TOPUP"; key: string; to: string; amount: bigint; note: string }
  | { type: "TRANSFER"; key: string; from: string; to: string; amount: bigint; note: string };

const BCRYPT_ROUNDS = 10;

const seedUsers: SeedUser[] = [
  { username: "admin", fullName: "Admin Keuangan Kampus", password: "Admin123!", role: "ADMIN" },
  { username: "andi", fullName: "Andi Pratama", password: "User123!", role: "USER" },
  { username: "budi", fullName: "Budi Santoso", password: "User123!", role: "USER" },
  { username: "kantin", fullName: "Kantin Kampus", password: "User123!", role: "USER" },
];

const seedTransactions: SeedTransaction[] = [
  { type: "TOPUP", key: "00000000-0000-4000-8000-000000000001", to: "andi", amount: 500000n, note: "Saldo awal" },
  { type: "TOPUP", key: "00000000-0000-4000-8000-000000000002", to: "budi", amount: 300000n, note: "Saldo awal" },
  { type: "TRANSFER", key: "00000000-0000-4000-8000-000000000003", from: "andi", to: "kantin", amount: 15000n, note: "Nasi goreng" },
  { type: "TRANSFER", key: "00000000-0000-4000-8000-000000000004", from: "budi", to: "kantin", amount: 12000n, note: "Es teh dan gorengan" },
  { type: "TRANSFER", key: "00000000-0000-4000-8000-000000000005", from: "andi", to: "budi", amount: 25000n, note: "Patungan fotokopi" },
];

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

async function ensureUser(seed: SeedUser) {
  const existing = await prisma.user.findFirst({
    where: { username: { equals: seed.username, mode: "insensitive" } },
  });

  const user =
    existing ??
    (await prisma.user.create({
      data: {
        username: seed.username,
        fullName: seed.fullName,
        passwordHash: await bcrypt.hash(seed.password, BCRYPT_ROUNDS),
        role: seed.role,
      },
    }));

  if (user.role !== "USER") {
    return { userId: user.id, walletId: null, created: existing === null };
  }

  const wallet = await prisma.wallet.upsert({
    where: { userId: user.id },
    update: {},
    create: { userId: user.id },
  });

  return { userId: user.id, walletId: wallet.id, created: existing === null };
}

type Account = { userId: string; walletId: string | null };

function walletOf(accounts: Map<string, Account>, username: string) {
  const walletId = accounts.get(username)?.walletId;
  if (!walletId) {
    throw new Error(`Wallet untuk ${username} tidak ditemukan`);
  }
  return walletId;
}

function userOf(accounts: Map<string, Account>, username: string) {
  const userId = accounts.get(username)?.userId;
  if (!userId) {
    throw new Error(`User ${username} tidak ditemukan`);
  }
  return userId;
}

async function applyTransaction(accounts: Map<string, Account>, seed: SeedTransaction) {
  const initiatedByUserId = userOf(accounts, seed.type === "TOPUP" ? "admin" : seed.from);
  const receiverWalletId = walletOf(accounts, seed.to);

  return prisma.$transaction(async (tx) => {
    const existing = await tx.transaction.findUnique({
      where: {
        initiatedByUserId_idempotencyKey: { initiatedByUserId, idempotencyKey: seed.key },
      },
    });
    if (existing) {
      return false;
    }

    let senderWalletId: string | null = null;
    let senderBalanceAfter: bigint | null = null;

    if (seed.type === "TRANSFER") {
      senderWalletId = walletOf(accounts, seed.from);
      const sender = await tx.wallet.update({
        where: { id: senderWalletId },
        data: { balance: { decrement: seed.amount } },
      });
      senderBalanceAfter = sender.balance;
    }

    const receiver = await tx.wallet.update({
      where: { id: receiverWalletId },
      data: { balance: { increment: seed.amount } },
    });

    await tx.transaction.create({
      data: {
        type: seed.type,
        senderWalletId,
        receiverWalletId,
        amount: seed.amount,
        senderBalanceAfter,
        receiverBalanceAfter: receiver.balance,
        note: seed.note,
        initiatedByUserId,
        idempotencyKey: seed.key,
      },
    });

    return true;
  });
}

async function main() {
  const accounts = new Map<string, Account>();
  let createdUsers = 0;
  let createdTransactions = 0;

  for (const seed of seedUsers) {
    const result = await ensureUser(seed);
    accounts.set(seed.username, result);
    if (result.created) {
      createdUsers += 1;
    }
  }

  for (const seed of seedTransactions) {
    if (await applyTransaction(accounts, seed)) {
      createdTransactions += 1;
    }
  }

  console.log(`Seed selesai: ${createdUsers} user baru, ${createdTransactions} transaksi baru.`);
}

main()
  .catch((error: unknown) => {
    console.error("Seed gagal:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
