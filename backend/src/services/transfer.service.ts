import type { PrismaClient } from "../generated/prisma/client.js";
import {
  type FaultPoint,
  type IFaultInjector,
  NoOpFaultInjector,
} from "../infrastructure/fault-injector.js";
import {
  type IIdempotencyCache,
  idempotencyCache,
  safeGetIdempotencyCache,
  safeSetIdempotencyCache,
} from "../infrastructure/idempotency-cache.js";
import { prisma } from "../infrastructure/prisma.js";
import { AppError } from "../middlewares/error-handler.middleware.js";
import { isDeadlockError, isUniqueViolation } from "../utils/prisma-error.js";
import { normalizeNote, transferBodySchema, uuidSchema } from "../validators/transfer.validator.js";

const TRANSACTION_OPTIONS = {
  timeout: 15_000,
  maxWait: 10_000,
} as const;

const MAX_DEADLOCK_RETRIES = 3;

export interface TransferInput {
  senderUserId: string;
  idempotencyKey: string;
  recipientUserId: string;
  amount: number;
  note?: string | null;
  faultInjector?: IFaultInjector;
}

export interface TransferResponseDto {
  transactionId: string;
  type: "TRANSFER";
  amount: number;
  note: string | null;
  recipient: {
    id: string;
    username: string;
    fullName: string;
  };
  senderBalanceAfter: number;
  createdAt: string;
}

export interface TransferResult {
  replayed: boolean;
  data: TransferResponseDto;
}

interface BalanceReturningRow {
  balance: bigint;
}

function formatRupiah(amount: bigint | number): string {
  return `Rp${new Intl.NumberFormat("id-ID").format(amount)}`;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function validateTransferInput(input: TransferInput): {
  recipientUserId: string;
  amount: number;
  normalizedNote: string | null;
} {
  if (!uuidSchema.safeParse(input.idempotencyKey).success) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "Input tidak valid",
      "Periksa kembali isian kamu.",
      { "Idempotency-Key": ["Header Idempotency-Key harus berupa UUID yang valid"] },
    );
  }

  const body = transferBodySchema.parse({
    recipientUserId: input.recipientUserId,
    amount: input.amount,
    note: input.note,
  });

  if (body.recipientUserId === input.senderUserId) {
    throw new AppError(
      400,
      "SELF_TRANSFER",
      "Transfer ke diri sendiri tidak diizinkan",
      "Pilih akun pengguna lain sebagai penerima.",
    );
  }

  return {
    recipientUserId: body.recipientUserId,
    amount: body.amount,
    normalizedNote: normalizeNote(body.note),
  };
}

export class TransferService {
  private readonly db: PrismaClient;
  private readonly defaultFaultInjector: IFaultInjector;
  private readonly cache: IIdempotencyCache;

  constructor(
    db: PrismaClient = prisma,
    defaultFaultInjector: IFaultInjector = new NoOpFaultInjector(),
    cache: IIdempotencyCache = idempotencyCache,
  ) {
    this.db = db;
    this.defaultFaultInjector = defaultFaultInjector;
    this.cache = cache;
  }

  async transfer(input: TransferInput): Promise<TransferResult> {
    const { recipientUserId, amount, normalizedNote } = validateTransferInput(input);
    const amountBigInt = BigInt(amount);
    const activeFaultInjector = input.faultInjector ?? this.defaultFaultInjector;

    const [senderUser, recipientUser] = await Promise.all([
      this.db.user.findUnique({
        where: { id: input.senderUserId },
        include: { wallet: { select: { id: true } } },
      }),
      this.db.user.findUnique({
        where: { id: recipientUserId },
        include: { wallet: { select: { id: true } } },
      }),
    ]);

    if (!senderUser || !senderUser.isActive || senderUser.role !== "USER" || !senderUser.wallet) {
      throw new AppError(
        403,
        "FORBIDDEN",
        "Akses ditolak",
        "Akun pengirim tidak memiliki dompet aktif.",
      );
    }

    if (
      !recipientUser ||
      !recipientUser.isActive ||
      recipientUser.role !== "USER" ||
      !recipientUser.wallet
    ) {
      throw new AppError(
        404,
        "RECIPIENT_NOT_FOUND",
        "Penerima tidak ditemukan",
        "Akun penerima tidak ditemukan atau tidak aktif.",
      );
    }

    const senderWalletId = senderUser.wallet.id;
    const recipientWalletId = recipientUser.wallet.id;
    const recipientDto = {
      id: recipientUser.id,
      username: recipientUser.username,
      fullName: recipientUser.fullName,
    };

    const cached = await safeGetIdempotencyCache(this.cache, input.senderUserId, input.idempotencyKey);
    if (cached) {
      const matchesCachedPayload =
        cached.type === "TRANSFER" &&
        cached.recipientWalletId === recipientWalletId &&
        cached.amount === amount &&
        cached.note === normalizedNote;

      if (!matchesCachedPayload) {
        throw new AppError(
          422,
          "IDEMPOTENCY_KEY_REUSED",
          "Idempotency key sudah digunakan",
          "Idempotency-Key yang sama tidak boleh dipakai untuk penerima, nominal, atau catatan yang berbeda.",
        );
      }

      return {
        replayed: true,
        data: cached.response,
      };
    }

    // PostgreSQL aborts an active transaction on the first SQL error (25P02),
    // so P2002 replay lookup and P2034/40P01 deadlock retries must run outside $transaction.
    for (let attempt = 1; attempt <= MAX_DEADLOCK_RETRIES; attempt++) {
      try {
        const created = await this.executeTransferTransaction({
          senderUserId: input.senderUserId,
          senderWalletId,
          recipientWalletId,
          idempotencyKey: input.idempotencyKey,
          amountBigInt,
          normalizedNote,
          faultInjector: activeFaultInjector,
        });

        const responseData: TransferResponseDto = {
          transactionId: created.transactionId,
          type: "TRANSFER",
          amount: Number(amountBigInt),
          note: normalizedNote,
          recipient: recipientDto,
          senderBalanceAfter: Number(created.senderBalanceAfter),
          createdAt: created.createdAt.toISOString(),
        };

        await safeSetIdempotencyCache(this.cache, input.senderUserId, input.idempotencyKey, {
          type: "TRANSFER",
          recipientWalletId,
          amount: Number(amountBigInt),
          note: normalizedNote,
          response: responseData,
        });

        return {
          replayed: false,
          data: responseData,
        };
      } catch (err) {
        if (isUniqueViolation(err)) {
          return this.handleIdempotentReplay({
            senderUserId: input.senderUserId,
            idempotencyKey: input.idempotencyKey,
            expectedRecipientWalletId: recipientWalletId,
            expectedAmount: amountBigInt,
            expectedNote: normalizedNote,
            originalError: err,
          });
        }

        if (isDeadlockError(err) && attempt < MAX_DEADLOCK_RETRIES) {
          await sleep(20 * attempt + Math.floor(Math.random() * 15));
          continue;
        }

        throw err;
      }
    }

    throw new AppError(
      500,
      "INTERNAL_ERROR",
      "Terjadi kesalahan pada server",
      "Silakan coba lagi beberapa saat lagi.",
    );
  }

  private async executeTransferTransaction(params: {
    senderUserId: string;
    senderWalletId: string;
    recipientWalletId: string;
    idempotencyKey: string;
    amountBigInt: bigint;
    normalizedNote: string | null;
    faultInjector: IFaultInjector;
  }): Promise<{ transactionId: string; senderBalanceAfter: bigint; createdAt: Date }> {
    const orderedIds = [params.senderWalletId, params.recipientWalletId].sort();
    const afterDebitPoint: FaultPoint = "Transfer.AfterDebit";

    return this.db.$transaction(async (tx) => {
      // 1. Insert transaction row first so concurrent identical keys wait on uq_transactions_idempotency.
      const txRow = await tx.transaction.create({
        data: {
          type: "TRANSFER",
          senderWalletId: params.senderWalletId,
          receiverWalletId: params.recipientWalletId,
          amount: params.amountBigInt,
          note: params.normalizedNote,
          initiatedByUserId: params.senderUserId,
          idempotencyKey: params.idempotencyKey,
        },
        select: { id: true, createdAt: true },
      });

      // 2. Acquire row locks on both wallets in deterministic ascending UUID order.
      // FOR NO KEY UPDATE serializes balance updates without conflicting with FK FOR KEY SHARE
      // locks acquired by concurrent INSERT INTO transactions statements.
      await tx.$queryRaw`
        SELECT id
        FROM wallets
        WHERE id IN (${orderedIds[0]}::uuid, ${orderedIds[1]}::uuid)
        ORDER BY id ASC
        FOR NO KEY UPDATE
      `;

      // 3. Atomic conditional debit prevents negative balance under any concurrency interleaving.
      const debitedRows = await tx.$queryRaw<BalanceReturningRow[]>`
        UPDATE wallets
        SET balance = balance - ${params.amountBigInt}, updated_at = NOW()
        WHERE id = ${params.senderWalletId}::uuid
          AND balance >= ${params.amountBigInt}
        RETURNING balance
      `;

      if (debitedRows.length !== 1) {
        const currentWallet = await tx.wallet.findUnique({
          where: { id: params.senderWalletId },
          select: { balance: true },
        });
        const currentBalance = currentWallet?.balance ?? 0n;
        throw new AppError(
          422,
          "INSUFFICIENT_BALANCE",
          "Saldo tidak cukup",
          `Saldo kamu ${formatRupiah(currentBalance)}, kurang untuk transfer ${formatRupiah(params.amountBigInt)}.`,
        );
      }

      const senderBalanceAfter = debitedRows[0].balance;

      // 4. Test/demo hook right between debit and credit to prove atomic rollback.
      params.faultInjector.hit(afterDebitPoint);

      // 5. Credit receiver wallet atomically and capture resulting balance.
      const creditedRows = await tx.$queryRaw<BalanceReturningRow[]>`
        UPDATE wallets
        SET balance = balance + ${params.amountBigInt}, updated_at = NOW()
        WHERE id = ${params.recipientWalletId}::uuid
        RETURNING balance
      `;

      if (creditedRows.length !== 1) {
        throw new Error("Gagal memperbarui saldo dompet penerima.");
      }

      const receiverBalanceAfter = creditedRows[0].balance;

      // 6. Persist balance snapshots inside the same transaction so future idempotent replays stay deterministic.
      await tx.transaction.update({
        where: { id: txRow.id },
        data: {
          senderBalanceAfter,
          receiverBalanceAfter,
        },
      });

      return {
        transactionId: txRow.id,
        senderBalanceAfter,
        createdAt: txRow.createdAt,
      };
    }, TRANSACTION_OPTIONS);
  }

  private async handleIdempotentReplay(params: {
    senderUserId: string;
    idempotencyKey: string;
    expectedRecipientWalletId: string;
    expectedAmount: bigint;
    expectedNote: string | null;
    originalError: unknown;
  }): Promise<TransferResult> {
    const existing = await this.db.transaction.findUnique({
      where: {
        initiatedByUserId_idempotencyKey: {
          initiatedByUserId: params.senderUserId,
          idempotencyKey: params.idempotencyKey,
        },
      },
      include: {
        receiverWallet: {
          include: {
            user: { select: { id: true, username: true, fullName: true } },
          },
        },
      },
    });

    if (!existing) {
      throw params.originalError;
    }

    const matchesPayload =
      existing.type === "TRANSFER" &&
      existing.receiverWalletId === params.expectedRecipientWalletId &&
      existing.amount === params.expectedAmount &&
      existing.note === params.expectedNote;

    if (!matchesPayload) {
      throw new AppError(
        422,
        "IDEMPOTENCY_KEY_REUSED",
        "Idempotency key sudah digunakan",
        "Idempotency-Key yang sama tidak boleh dipakai untuk penerima, nominal, atau catatan yang berbeda.",
      );
    }

    if (existing.senderBalanceAfter === null) {
      throw new Error("Snapshot sender_balance_after tidak ditemukan untuk replay transaksi.");
    }

    const responseData: TransferResponseDto = {
      transactionId: existing.id,
      type: "TRANSFER",
      amount: Number(existing.amount),
      note: existing.note,
      recipient: existing.receiverWallet.user,
      senderBalanceAfter: Number(existing.senderBalanceAfter),
      createdAt: existing.createdAt.toISOString(),
    };

    await safeSetIdempotencyCache(this.cache, params.senderUserId, params.idempotencyKey, {
      type: "TRANSFER",
      recipientWalletId: existing.receiverWalletId,
      amount: Number(existing.amount),
      note: existing.note,
      response: responseData,
    });

    return {
      replayed: true,
      data: responseData,
    };
  }
}

export const transferService = new TransferService();
