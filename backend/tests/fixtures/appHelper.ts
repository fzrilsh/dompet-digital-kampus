import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import request from "supertest";
import { createApp } from "../../src/app.js";
import { prisma } from "../../src/infrastructure/prisma.js";

export const app = createApp();
export const DEFAULT_PASSWORD = "User123!";

const TEST_BCRYPT_ROUNDS = 4;

type Role = "ADMIN" | "USER";

type CreateUserInput = {
  username: string;
  fullName?: string;
  password?: string;
  role?: Role;
  isActive?: boolean;
};

export async function createUser(input: CreateUserInput) {
  const role = input.role ?? "USER";

  return prisma.user.create({
    data: {
      username: input.username,
      fullName: input.fullName ?? input.username,
      passwordHash: await bcrypt.hash(input.password ?? DEFAULT_PASSWORD, TEST_BCRYPT_ROUNDS),
      role,
      isActive: input.isActive ?? true,
      wallet: role === "USER" ? { create: {} } : undefined,
    },
    include: { wallet: true },
  });
}

export async function ensureAdmin() {
  const existing = await prisma.user.findFirst({ where: { role: "ADMIN" } });
  return existing ?? createUser({ username: "admin", fullName: "Admin Test", role: "ADMIN" });
}

export async function createUserWithBalance(
  username: string,
  balance: number,
  input: Omit<CreateUserInput, "username" | "role"> = {},
) {
  const user = await createUser({ ...input, username, role: "USER" });
  if (!user.wallet) {
    throw new Error(`Wallet untuk ${username} tidak terbentuk`);
  }
  const walletId = user.wallet.id;

  if (balance > 0) {
    const admin = await ensureAdmin();
    await prisma.$transaction(async (tx) => {
      const wallet = await tx.wallet.update({
        where: { id: walletId },
        data: { balance: { increment: BigInt(balance) } },
      });
      await tx.transaction.create({
        data: {
          type: "TOPUP",
          receiverWalletId: walletId,
          amount: BigInt(balance),
          receiverBalanceAfter: wallet.balance,
          note: "Saldo awal test",
          initiatedByUserId: admin.id,
          idempotencyKey: randomUUID(),
        },
      });
    });
  }

  return { id: user.id, username: user.username, walletId };
}

export async function getWalletBalance(userId: string) {
  const wallet = await prisma.wallet.findUniqueOrThrow({ where: { userId } });
  return Number(wallet.balance);
}

export async function loginAs(username: string, password: string = DEFAULT_PASSWORD) {
  const res = await request(app).post("/api/auth/login").send({ username, password });
  if (res.status !== 200) {
    throw new Error(`Login ${username} gagal: ${res.status} ${JSON.stringify(res.body)}`);
  }
  return res.body.accessToken as string;
}

export function postTransfer(
  token: string,
  payload: { recipientUserId: string; amount: number; note?: string | null },
  idempotencyKey: string = randomUUID(),
) {
  return request(app)
    .post("/api/me/transfers")
    .set("Authorization", `Bearer ${token}`)
    .set("Idempotency-Key", idempotencyKey)
    .send(payload);
}
