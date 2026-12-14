import type { Prisma } from "../generated/prisma/client.js";
import { prisma } from "../infrastructure/prisma.js";

const publicUserSelect = { id: true, username: true, fullName: true } as const;

const TRANSACTION_OPTIONS = { timeout: 15_000, maxWait: 10_000 } as const;

export interface CreateTopupInput {
  adminId: string;
  walletId: string;
  idempotencyKey: string;
  amount: bigint;
  note: string | null;
}

export interface TransactionFilter {
  type?: "TRANSFER" | "TOPUP";
  userId?: string;
  createdFrom?: Date;
  createdBefore?: Date;
}

class AdminRepository {
  static findUsers = async (search: string | undefined, skip: number, take: number) => {
    const where: Prisma.UserWhereInput = search
      ? {
          OR: [
            { username: { contains: search, mode: "insensitive" } },
            { fullName: { contains: search, mode: "insensitive" } },
          ],
        }
      : {};

    const [users, totalItems] = await Promise.all([
      prisma.user.findMany({
        where,
        orderBy: { username: "asc" },
        skip,
        take,
        select: {
          ...publicUserSelect,
          role: true,
          isActive: true,
          wallet: { select: { balance: true } },
        },
      }),
      prisma.user.count({ where }),
    ]);

    return { users, totalItems };
  };

  static findTransactions = async (filter: TransactionFilter, skip: number, take: number) => {
    const where: Prisma.TransactionWhereInput = {
      type: filter.type,
      createdAt: { gte: filter.createdFrom, lt: filter.createdBefore },
      ...(filter.userId
        ? {
            OR: [
              { senderWallet: { userId: filter.userId } },
              { receiverWallet: { userId: filter.userId } },
              { initiatedByUserId: filter.userId },
            ],
          }
        : {}),
    };

    const [transactions, totalItems] = await Promise.all([
      prisma.transaction.findMany({
        where,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip,
        take,
        include: {
          senderWallet: { include: { user: { select: publicUserSelect } } },
          receiverWallet: { include: { user: { select: publicUserSelect } } },
          initiatedByUser: { select: { id: true, username: true } },
        },
      }),
      prisma.transaction.count({ where }),
    ]);

    return { transactions, totalItems };
  };

  static findUserWithWallet = async (userId: string) => {
    return prisma.user.findUnique({
      where: { id: userId },
      include: { wallet: { select: { id: true } } },
    });
  };

  static createTopup = async (input: CreateTopupInput) => {
    return prisma.$transaction(async (tx) => {
      const transaction = await tx.transaction.create({
        data: {
          type: "TOPUP",
          senderWalletId: null,
          receiverWalletId: input.walletId,
          amount: input.amount,
          note: input.note,
          initiatedByUserId: input.adminId,
          idempotencyKey: input.idempotencyKey,
        },
        select: { id: true, createdAt: true },
      });

      await tx.$queryRaw`
        SELECT id FROM wallets WHERE id = ${input.walletId}::uuid FOR NO KEY UPDATE
      `;

      const creditedRows = await tx.$queryRaw<{ balance: bigint }[]>`
        UPDATE wallets
        SET balance = balance + ${input.amount}, updated_at = NOW()
        WHERE id = ${input.walletId}::uuid
        RETURNING balance
      `;

      if (creditedRows.length !== 1) {
        throw new Error("Gagal memperbarui saldo dompet penerima.");
      }

      const balanceAfter = creditedRows[0].balance;

      await tx.transaction.update({
        where: { id: transaction.id },
        data: { receiverBalanceAfter: balanceAfter },
      });

      return { transactionId: transaction.id, createdAt: transaction.createdAt, balanceAfter };
    }, TRANSACTION_OPTIONS);
  };

  static findByIdempotencyKey = async (adminId: string, idempotencyKey: string) => {
    return prisma.transaction.findUnique({
      where: {
        initiatedByUserId_idempotencyKey: { initiatedByUserId: adminId, idempotencyKey },
      },
      include: {
        receiverWallet: { include: { user: { select: publicUserSelect } } },
      },
    });
  };
}

export default AdminRepository;
