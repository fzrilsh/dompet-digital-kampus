import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  NoOpFaultInjector,
  PointFaultInjector,
  SimulatedFaultError,
} from "../../src/infrastructure/fault-injector.js";
import {
  type CachedIdempotencyEntry,
  type IIdempotencyCache,
  RedisIdempotencyCache,
} from "../../src/infrastructure/idempotency-cache.js";
import { prisma } from "../../src/infrastructure/prisma.js";
import { AppError } from "../../src/middlewares/error-handler.middleware.js";
import AdminService from "../../src/services/admin.service.js";
import { TransferService } from "../../src/services/transfer.service.js";
import { createUserWithBalance, ensureAdmin, getWalletBalance } from "../fixtures/appHelper.js";

class FakeIdempotencyCache implements IIdempotencyCache {
  private readonly store = new Map<string, CachedIdempotencyEntry>();
  getCalls = 0;
  setCalls = 0;
  hits = 0;

  async get(initiatedByUserId: string, idempotencyKey: string): Promise<CachedIdempotencyEntry | null> {
    this.getCalls += 1;
    const hit = this.store.get(`${initiatedByUserId}:${idempotencyKey}`) ?? null;
    if (hit) {
      this.hits += 1;
    }
    return hit;
  }

  async set(
    initiatedByUserId: string,
    idempotencyKey: string,
    entry: CachedIdempotencyEntry,
  ): Promise<void> {
    this.setCalls += 1;
    this.store.set(`${initiatedByUserId}:${idempotencyKey}`, entry);
  }

  async close(): Promise<void> {}
}

class FailingIdempotencyCache implements IIdempotencyCache {
  async get(): Promise<CachedIdempotencyEntry | null> {
    throw new Error("Redis unavailable on get");
  }

  async set(): Promise<void> {
    throw new Error("Redis unavailable on set");
  }

  async close(): Promise<void> {}
}

describe("Idempotency cache-aside (BON-01)", () => {
  it("mengembalikan replay transfer dari cache saat key dan payload sama", async () => {
    const andi = await createUserWithBalance("andi", 100_000);
    const kantin = await createUserWithBalance("kantin", 0);
    const cache = new FakeIdempotencyCache();
    const service = new TransferService(prisma, new NoOpFaultInjector(), cache);
    const key = randomUUID();

    const first = await service.transfer({
      senderUserId: andi.id,
      idempotencyKey: key,
      recipientUserId: kantin.id,
      amount: 15_000,
      note: "Nasi goreng",
    });

    const second = await service.transfer({
      senderUserId: andi.id,
      idempotencyKey: key,
      recipientUserId: kantin.id,
      amount: 15_000,
      note: "  Nasi goreng  ",
    });

    expect(first.replayed).toBe(false);
    expect(second.replayed).toBe(true);
    expect(second.data).toEqual(first.data);
    expect(cache.setCalls).toBe(1);
    expect(cache.hits).toBe(1);
    expect(await getWalletBalance(andi.id)).toBe(85_000);
    expect(await prisma.transaction.count({ where: { type: "TRANSFER" } })).toBe(1);
  });

  it("menolak 422 IDEMPOTENCY_KEY_REUSED saat cache hit namun payload berbeda", async () => {
    const andi = await createUserWithBalance("andi", 100_000);
    const kantin = await createUserWithBalance("kantin", 0);
    const cache = new FakeIdempotencyCache();
    const service = new TransferService(prisma, new NoOpFaultInjector(), cache);
    const key = randomUUID();

    await service.transfer({
      senderUserId: andi.id,
      idempotencyKey: key,
      recipientUserId: kantin.id,
      amount: 15_000,
      note: "Nasi goreng",
    });

    await expect(
      service.transfer({
        senderUserId: andi.id,
        idempotencyKey: key,
        recipientUserId: kantin.id,
        amount: 20_000,
        note: "Nasi goreng",
      }),
    ).rejects.toMatchObject({
      status: 422,
      code: "IDEMPOTENCY_KEY_REUSED",
    } satisfies Partial<AppError>);

    expect(cache.hits).toBe(1);
    expect(await getWalletBalance(andi.id)).toBe(85_000);
  });

  it("tidak mengisi cache saat transfer rollback karena fault AfterDebit", async () => {
    const andi = await createUserWithBalance("andi", 100_000);
    const kantin = await createUserWithBalance("kantin", 0);
    const cache = new FakeIdempotencyCache();
    const service = new TransferService(prisma, new NoOpFaultInjector(), cache);
    const key = randomUUID();

    await expect(
      service.transfer({
        senderUserId: andi.id,
        idempotencyKey: key,
        recipientUserId: kantin.id,
        amount: 15_000,
        faultInjector: new PointFaultInjector("Transfer.AfterDebit"),
      }),
    ).rejects.toBeInstanceOf(SimulatedFaultError);

    expect(cache.setCalls).toBe(0);
    expect(await getWalletBalance(andi.id)).toBe(100_000);

    const retried = await service.transfer({
      senderUserId: andi.id,
      idempotencyKey: key,
      recipientUserId: kantin.id,
      amount: 15_000,
    });

    expect(retried.replayed).toBe(false);
    expect(cache.setCalls).toBe(1);
    expect(await getWalletBalance(andi.id)).toBe(85_000);
  });

  it("tetap akurat (fail-open ke PostgreSQL) saat cache selalu gagal untuk transfer dan top up", async () => {
    const admin = await ensureAdmin();
    const andi = await createUserWithBalance("andi", 100_000);
    const kantin = await createUserWithBalance("kantin", 0);
    const failingCache = new FailingIdempotencyCache();
    const service = new TransferService(prisma, new NoOpFaultInjector(), failingCache);
    const transferKey = randomUUID();

    const tx1 = await service.transfer({
      senderUserId: andi.id,
      idempotencyKey: transferKey,
      recipientUserId: kantin.id,
      amount: 15_000,
    });
    const tx2 = await service.transfer({
      senderUserId: andi.id,
      idempotencyKey: transferKey,
      recipientUserId: kantin.id,
      amount: 15_000,
    });

    expect(tx1.replayed).toBe(false);
    expect(tx2.replayed).toBe(true);
    expect(tx2.data).toEqual(tx1.data);
    expect(await getWalletBalance(andi.id)).toBe(85_000);

    const topupKey = randomUUID();
    const topup1 = await AdminService.createTopup(
      admin.id,
      topupKey,
      { userId: andi.id, amount: 100_000, note: "Top up darurat" },
      failingCache,
    );
    const topup2 = await AdminService.createTopup(
      admin.id,
      topupKey,
      { userId: andi.id, amount: 100_000, note: "Top up darurat" },
      failingCache,
    );

    expect(topup1.replayed).toBe(false);
    expect(topup2.replayed).toBe(true);
    expect(topup2.data).toEqual(topup1.data);
    expect(await getWalletBalance(andi.id)).toBe(185_000);
  });

  it("melayani replay top up dari cache, menolak mismatch 422, dan fail-open saat Redis tidak terjangkau", async () => {
    const admin = await ensureAdmin();
    const andi = await createUserWithBalance("andi", 0);
    const cache = new FakeIdempotencyCache();
    const topupKey = randomUUID();

    const first = await AdminService.createTopup(
      admin.id,
      topupKey,
      { userId: andi.id, amount: 200_000, note: "Setor loket" },
      cache,
    );
    const second = await AdminService.createTopup(
      admin.id,
      topupKey,
      { userId: andi.id, amount: 200_000, note: "Setor loket" },
      cache,
    );

    expect(first.replayed).toBe(false);
    expect(second.replayed).toBe(true);
    expect(second.data).toEqual(first.data);
    expect(cache.setCalls).toBe(1);
    expect(cache.hits).toBe(1);

    await expect(
      AdminService.createTopup(
        admin.id,
        topupKey,
        { userId: andi.id, amount: 250_000, note: "Setor loket" },
        cache,
      ),
    ).rejects.toMatchObject({
      status: 422,
      code: "IDEMPOTENCY_KEY_REUSED",
    } satisfies Partial<AppError>);

    expect(await getWalletBalance(andi.id)).toBe(200_000);

    const unreachableRedis = new RedisIdempotencyCache("redis://127.0.0.1:1", 60);
    try {
      expect(await unreachableRedis.get(admin.id, topupKey)).toBeNull();
      await expect(
        unreachableRedis.set(admin.id, topupKey, {
          type: "TOPUP",
          receiverWalletId: andi.walletId,
          amount: 200_000,
          note: "Setor loket",
          response: first.data,
        }),
      ).resolves.toBeUndefined();
    } finally {
      await unreachableRedis.close();
    }
  });
});
