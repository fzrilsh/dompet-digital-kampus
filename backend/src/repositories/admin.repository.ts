import type { Prisma } from "../generated/prisma/client.js";
import { prisma } from "../infrastructure/prisma.js";

const publicUserSelect = { id: true, username: true, fullName: true } as const;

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
}

export default AdminRepository;
