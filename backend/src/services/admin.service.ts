import AdminRepository from "../repositories/admin.repository.js";
import { adminTransactionsQuerySchema, usersQuerySchema } from "../validators/admin.validator.js";
import { toPaginatedResponse } from "../validators/pagination.validator.js";

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

const startOfWibDay = (date: string) => {
  return new Date(`${date}T00:00:00+07:00`);
};

export class AdminService {
  static getAllUsers = async (query: unknown) => {
    const { search, page, pageSize } = usersQuerySchema.parse(query);

    const { users, totalItems } = await AdminRepository.findUsers(
      search || undefined,
      (page - 1) * pageSize,
      pageSize,
    );

    const items = users.map((user) => ({
      id: user.id,
      username: user.username,
      fullName: user.fullName,
      role: user.role,
      isActive: user.isActive,
      balance: user.wallet ? Number(user.wallet.balance) : null,
    }));

    return toPaginatedResponse(items, page, pageSize, totalItems);
  };

  static getAllTransactions = async (query: unknown) => {
    const { type, userId, from, to, page, pageSize } = adminTransactionsQuerySchema.parse(query);

    const { transactions, totalItems } = await AdminRepository.findTransactions(
      {
        type,
        userId,
        createdFrom: from ? startOfWibDay(from) : undefined,
        createdBefore: to ? new Date(startOfWibDay(to).getTime() + ONE_DAY_MS) : undefined,
      },
      (page - 1) * pageSize,
      pageSize,
    );

    const items = transactions.map((transaction) => ({
      transactionId: transaction.id,
      type: transaction.type,
      amount: Number(transaction.amount),
      sender: transaction.senderWallet?.user ?? null,
      receiver: transaction.receiverWallet.user,
      initiatedBy: transaction.initiatedByUser,
      note: transaction.note,
      createdAt: transaction.createdAt.toISOString(),
    }));

    return toPaginatedResponse(items, page, pageSize, totalItems);
  };
}

export default AdminService;
