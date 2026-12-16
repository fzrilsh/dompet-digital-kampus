import { Redis } from "ioredis";
import { env } from "../config/env.js";

export interface CachedTransferResponse {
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

export interface CachedTopupResponse {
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

export interface CachedTransferEntry {
  type: "TRANSFER";
  recipientWalletId: string;
  amount: number;
  note: string | null;
  response: CachedTransferResponse;
}

export interface CachedTopupEntry {
  type: "TOPUP";
  receiverWalletId: string;
  amount: number;
  note: string | null;
  response: CachedTopupResponse;
}

export type CachedIdempotencyEntry = CachedTransferEntry | CachedTopupEntry;

export interface IIdempotencyCache {
  get(initiatedByUserId: string, idempotencyKey: string): Promise<CachedIdempotencyEntry | null>;
  set(initiatedByUserId: string, idempotencyKey: string, entry: CachedIdempotencyEntry): Promise<void>;
  close(): Promise<void>;
}

function buildCacheKey(initiatedByUserId: string, idempotencyKey: string): string {
  return `idempotency:${initiatedByUserId}:${idempotencyKey}`;
}

function isCachedEntry(value: unknown): value is CachedIdempotencyEntry {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const record = value as Record<string, unknown>;
  if (record.type !== "TRANSFER" && record.type !== "TOPUP") {
    return false;
  }
  if (typeof record.amount !== "number" || (record.note !== null && typeof record.note !== "string")) {
    return false;
  }
  if (typeof record.response !== "object" || record.response === null) {
    return false;
  }
  if (record.type === "TRANSFER") {
    return typeof record.recipientWalletId === "string";
  }
  return typeof record.receiverWalletId === "string";
}

export class NoOpIdempotencyCache implements IIdempotencyCache {
  async get(): Promise<CachedIdempotencyEntry | null> {
    return null;
  }

  async set(): Promise<void> {}

  async close(): Promise<void> {}
}

export class RedisIdempotencyCache implements IIdempotencyCache {
  private readonly client: Redis;
  private readonly ttlSeconds: number;

  constructor(redisUrl: string, ttlSeconds: number = 86_400) {
    this.ttlSeconds = ttlSeconds;
    this.client = new Redis(redisUrl, {
      lazyConnect: true,
      enableOfflineQueue: false,
      connectTimeout: 1000,
      commandTimeout: 500,
      maxRetriesPerRequest: 1,
      retryStrategy: (times) => Math.min(times * 200, 2000),
    });

    // Fail-open: cegah unhandled error event saat Redis mati atau terputus.
    this.client.on("error", () => {});
  }

  private async ensureReady(): Promise<boolean> {
    if (this.client.status === "ready") {
      return true;
    }
    if (this.client.status !== "wait") {
      return false;
    }
    try {
      await this.client.connect();
      return (this.client.status as string) === "ready";
    } catch {
      return false;
    }
  }

  async get(initiatedByUserId: string, idempotencyKey: string): Promise<CachedIdempotencyEntry | null> {
    try {
      if (!(await this.ensureReady())) {
        return null;
      }
      const raw = await this.client.get(buildCacheKey(initiatedByUserId, idempotencyKey));
      if (!raw) {
        return null;
      }
      const parsed: unknown = JSON.parse(raw);
      return isCachedEntry(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }

  async set(
    initiatedByUserId: string,
    idempotencyKey: string,
    entry: CachedIdempotencyEntry,
  ): Promise<void> {
    try {
      if (!(await this.ensureReady())) {
        return;
      }
      await this.client.set(
        buildCacheKey(initiatedByUserId, idempotencyKey),
        JSON.stringify(entry),
        "EX",
        this.ttlSeconds,
      );
    } catch {
      // Abaikan kegagalan cache; PostgreSQL tetap menjadi sumber kebenaran.
    }
  }

  async close(): Promise<void> {
    try {
      if (this.client.status === "ready") {
        await this.client.quit();
      } else {
        this.client.disconnect();
      }
    } catch {
      this.client.disconnect();
    }
  }
}

export function createIdempotencyCache(
  redisUrl: string | undefined,
  ttlSeconds: number = 86_400,
): IIdempotencyCache {
  if (!redisUrl) {
    return new NoOpIdempotencyCache();
  }
  return new RedisIdempotencyCache(redisUrl, ttlSeconds);
}

export const idempotencyCache: IIdempotencyCache = createIdempotencyCache(
  env.redisUrl,
  env.idempotencyCacheTtlSeconds,
);

export async function safeGetIdempotencyCache(
  cache: IIdempotencyCache,
  initiatedByUserId: string,
  idempotencyKey: string,
): Promise<CachedIdempotencyEntry | null> {
  try {
    return await cache.get(initiatedByUserId, idempotencyKey);
  } catch {
    return null;
  }
}

export async function safeSetIdempotencyCache(
  cache: IIdempotencyCache,
  initiatedByUserId: string,
  idempotencyKey: string,
  entry: CachedIdempotencyEntry,
): Promise<void> {
  try {
    await cache.set(initiatedByUserId, idempotencyKey, entry);
  } catch {
    // Abaikan kegagalan cache; PostgreSQL tetap menjadi sumber kebenaran.
  }
}
