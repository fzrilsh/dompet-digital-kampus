import { AppError } from "../middlewares/error-handler.middleware.js";
import UserRepository from "../repositories/user.repository.js";
import { toPaginatedResponse } from "../validators/pagination.validator.js";
import { recipientsQuerySchema, transactionsQuerySchema } from "../validators/user.validator.js";

const findMyWallet = async (userId: string) => {
  const wallet = await UserRepository.findWalletByUserId(userId);

  if (!wallet) {
    throw new AppError(404, "WALLET_NOT_FOUND", "Dompet tidak ditemukan", "Akun ini belum memiliki dompet.");
  }

  return wallet;
};

class UserService {
  static getMyBalance = async (userId: string) => {
    const wallet = await findMyWallet(userId);

    return {
      walletId: wallet.id,
      balance: Number(wallet.balance),
      updatedAt: wallet.updatedAt.toISOString(),
    };
  };

  static getRecipients = async (userId: string, query: unknown) => {
    const { search } = recipientsQuerySchema.parse(query);

    return UserRepository.findRecipients(userId, search || undefined);
  };

  static getMyTransactions = async (userId: string, query: unknown) => {
    const { page, pageSize } = transactionsQuerySchema.parse(query);
    const wallet = await findMyWallet(userId);

    const { transactions, totalItems } = await UserRepository.findTransactionsByWalletId(
      wallet.id,
      (page - 1) * pageSize,
      pageSize,
    );

    const items = transactions.map((transaction) => {
      const isOutgoing = transaction.senderWalletId === wallet.id;
      const counterparty = isOutgoing ? transaction.receiverWallet.user : transaction.senderWallet?.user;

      return {
        transactionId: transaction.id,
        type: transaction.type,
        direction: isOutgoing ? "OUT" : "IN",
        amount: Number(transaction.amount),
        counterparty: transaction.type === "TOPUP" ? null : (counterparty ?? null),
        note: transaction.note,
        createdAt: transaction.createdAt.toISOString(),
      };
    });

    return toPaginatedResponse(items, page, pageSize, totalItems);
  };
}

export default UserService;
