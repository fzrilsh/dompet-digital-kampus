import type { Prisma } from "../generated/prisma/client.js";
import { prisma } from "../infrastructure/prisma.js";

const publicUserSelect = { id: true, username: true, fullName: true } as const;

class UserRepository {
  static findWalletByUserId = async (userId: string) => {
    return prisma.wallet.findUnique({
      where: { userId },
    });
  };

  static findRecipients = async (userId: string, search?: string) => {
    return prisma.user.findMany({
      where: {
        id: { not: userId },
        isActive: true,
        role: "USER",
        ...(search
          ? {
              OR: [
                { username: { startsWith: search, mode: "insensitive" } },
                { fullName: { contains: search, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      orderBy: { username: "asc" },
      take: 10,
      select: publicUserSelect,
    });
  };

  static findTransactionsByWalletId = async (walletId: string, skip: number, take: number) => {
    const where: Prisma.TransactionWhereInput = {
      OR: [{ senderWalletId: walletId }, { receiverWalletId: walletId }],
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
        },
      }),
      prisma.transaction.count({ where }),
    ]);

    return { transactions, totalItems };
  };
}

export default UserRepository;
