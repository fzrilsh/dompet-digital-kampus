import {
  type IIdempotencyCache,
  idempotencyCache,
  safeGetIdempotencyCache,
  safeSetIdempotencyCache,
} from "../infrastructure/idempotency-cache.js";
import { AppError } from "../middlewares/error-handler.middleware.js";
import AdminRepository from "../repositories/admin.repository.js";
import { isDeadlock, isUniqueViolation } from "../utils/prisma-error.js";
import { adminTransactionsQuerySchema, topupBodySchema, usersQuerySchema } from "../validators/admin.validator.js";
import { normalizeNote } from "../validators/transfer.validator.js";
import { toPaginatedResponse } from "../validators/pagination.validator.js";

const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const MAX_DEADLOCK_RETRIES = 3;

export interface TopupResponseDto {
  transactionId: string;
  type: "TOPUP";
  amount: number;
  note: string | null;
  user: {
    id: string;
    username: string;
    fullName: string;
  };
  balanceAfter: number;
  createdAt: string;
}

const replayTopup = async (
  adminId: string,
  idempotencyKey: string,
  walletId: string,
  amount: bigint,
  note: string | null,
  originalError: unknown,
  cache: IIdempotencyCache,
) => {
  const existing = await AdminRepository.findByIdempotencyKey(adminId, idempotencyKey);

  if (!existing) {
    throw originalError;
  }

  const isSamePayload =
    existing.type === "TOPUP" &&
    existing.receiverWalletId === walletId &&
    existing.amount === amount &&
    existing.note === note;

  if (!isSamePayload) {
    throw new AppError(
      422,
      "IDEMPOTENCY_KEY_REUSED",
      "Idempotency key sudah digunakan",
      "Idempotency-Key yang sama tidak boleh dipakai untuk pengguna, nominal, atau catatan yang berbeda.",
    );
  }

  if (existing.receiverBalanceAfter === null) {
    throw new Error("Snapshot receiver_balance_after tidak ditemukan untuk replay top up.");
  }

  const responseData: TopupResponseDto = {
    transactionId: existing.id,
    type: "TOPUP",
    amount: Number(existing.amount),
    note: existing.note,
    user: existing.receiverWallet.user,
    balanceAfter: Number(existing.receiverBalanceAfter),
    createdAt: existing.createdAt.toISOString(),
  };

  await safeSetIdempotencyCache(cache, adminId, idempotencyKey, {
    type: "TOPUP",
    receiverWalletId: walletId,
    amount: Number(existing.amount),
    note: existing.note,
    response: responseData,
  });

  return {
    replayed: true,
    data: responseData,
  };
};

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

  static createTopup = async (
    adminId: string,
    idempotencyKey: string,
    body: unknown,
    cache: IIdempotencyCache = idempotencyCache,
  ) => {
    const { userId, amount, note } = topupBodySchema.parse(body);
    const normalizedNote = normalizeNote(note);
    const amountBigInt = BigInt(amount);

    const targetUser = await AdminRepository.findUserWithWallet(userId);
    if (!targetUser || !targetUser.isActive || targetUser.role !== "USER" || !targetUser.wallet) {
      throw new AppError(
        404,
        "USER_NOT_FOUND",
        "Pengguna tidak ditemukan",
        "Akun tujuan top up tidak ditemukan atau tidak aktif.",
      );
    }

    const walletId = targetUser.wallet.id;

    const cached = await safeGetIdempotencyCache(cache, adminId, idempotencyKey);
    if (cached) {
      const matchesCachedPayload =
        cached.type === "TOPUP" &&
        cached.receiverWalletId === walletId &&
        cached.amount === amount &&
        cached.note === normalizedNote;

      if (!matchesCachedPayload) {
        throw new AppError(
          422,
          "IDEMPOTENCY_KEY_REUSED",
          "Idempotency key sudah digunakan",
          "Idempotency-Key yang sama tidak boleh dipakai untuk pengguna, nominal, atau catatan yang berbeda.",
        );
      }

      return {
        replayed: true,
        data: cached.response,
      };
    }

    for (let attempt = 1; attempt <= MAX_DEADLOCK_RETRIES; attempt++) {
      try {
        const created = await AdminRepository.createTopup({
          adminId,
          walletId,
          idempotencyKey,
          amount: amountBigInt,
          note: normalizedNote,
        });

        const responseData: TopupResponseDto = {
          transactionId: created.transactionId,
          type: "TOPUP",
          amount,
          note: normalizedNote,
          user: { id: targetUser.id, username: targetUser.username, fullName: targetUser.fullName },
          balanceAfter: Number(created.balanceAfter),
          createdAt: created.createdAt.toISOString(),
        };

        await safeSetIdempotencyCache(cache, adminId, idempotencyKey, {
          type: "TOPUP",
          receiverWalletId: walletId,
          amount,
          note: normalizedNote,
          response: responseData,
        });

        return {
          replayed: false,
          data: responseData,
        };
      } catch (err) {
        if (isUniqueViolation(err)) {
          return replayTopup(adminId, idempotencyKey, walletId, amountBigInt, normalizedNote, err, cache);
        }

        if (isDeadlock(err) && attempt < MAX_DEADLOCK_RETRIES) {
          continue;
        }

        throw err;
      }
    }

    throw new Error("Top up gagal setelah beberapa kali percobaan.");
  };
}

export default AdminService;
