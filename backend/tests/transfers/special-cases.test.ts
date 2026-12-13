import { randomUUID } from "node:crypto";
import request from "supertest";
import { describe, expect, it } from "vitest";
import {
  PointFaultInjector,
  SimulatedFaultError,
} from "../../src/infrastructure/fault-injector.js";
import { prisma } from "../../src/infrastructure/prisma.js";
import { transferService } from "../../src/services/transfer.service.js";
import { app, createUserWithBalance, getWalletBalance, loginAs } from "../fixtures/appHelper.js";

function sendTransfer(
  token: string,
  payload: { recipientUserId: string; amount: number; note?: string | null },
  options: { idempotencyKey?: string; simulateFailure?: string } = {},
) {
  const req = request(app)
    .post("/api/me/transfers")
    .set("Authorization", `Bearer ${token}`);

  if (options.idempotencyKey !== undefined) {
    req.set("Idempotency-Key", options.idempotencyKey);
  }
  if (options.simulateFailure !== undefined) {
    req.set("X-Simulate-Failure", options.simulateFailure);
  }

  return req.send(payload);
}

async function countTransferTransactions(): Promise<number> {
  return prisma.transaction.count({ where: { type: "TRANSFER" } });
}

async function assertMoneyConservation(expectedTotalTopup: bigint): Promise<void> {
  const [walletAgg, topupAgg, negativeCount] = await Promise.all([
    prisma.wallet.aggregate({ _sum: { balance: true } }),
    prisma.transaction.aggregate({ where: { type: "TOPUP" }, _sum: { amount: true } }),
    prisma.wallet.count({ where: { balance: { lt: 0n } } }),
  ]);

  expect(negativeCount).toBe(0);
  expect(topupAgg._sum.amount).toBe(expectedTotalTopup);
  expect(walletAgg._sum.balance).toBe(topupAgg._sum.amount);
}

function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x1_0000_0000;
  };
}

describe("Transfer kasus khusus (T-01..T-07, T-15, T-16)", () => {
  it("T-01: bayar 2x berurutan dengan key sama memotong saldo sekali dan mengembalikan replay", async () => {
    const andi = await createUserWithBalance("andi", 100_000, { fullName: "Andi Pratama" });
    const kantin = await createUserWithBalance("kantin", 0, { fullName: "Kantin Kampus" });
    const token = await loginAs("andi");
    const key = randomUUID();

    const first = await sendTransfer(
      token,
      { recipientUserId: kantin.id, amount: 15_000, note: "Nasi goreng" },
      { idempotencyKey: key },
    );

    expect(first.status).toBe(201);
    expect(first.headers["idempotent-replayed"]).toBeUndefined();
    expect(first.body).toMatchObject({
      type: "TRANSFER",
      amount: 15_000,
      note: "Nasi goreng",
      senderBalanceAfter: 85_000,
      recipient: {
        id: kantin.id,
        username: "kantin",
        fullName: "Kantin Kampus",
      },
    });
    expect(typeof first.body.transactionId).toBe("string");
    expect(typeof first.body.createdAt).toBe("string");

    const second = await sendTransfer(
      token,
      { recipientUserId: kantin.id, amount: 15_000, note: "Nasi goreng" },
      { idempotencyKey: key },
    );

    expect(second.status).toBe(200);
    expect(second.headers["idempotent-replayed"]).toBe("true");
    expect(second.body).toEqual(first.body);

    expect(await getWalletBalance(andi.id)).toBe(85_000);
    expect(await getWalletBalance(kantin.id)).toBe(15_000);
    expect(await countTransferTransactions()).toBe(1);
    await assertMoneyConservation(100_000n);
  });

  it("T-02 (2x paralel): dua request identik bersamaan menghasilkan tepat 1x 201 dan 1x 200", async () => {
    const andi = await createUserWithBalance("andi", 100_000);
    const kantin = await createUserWithBalance("kantin", 0);
    const token = await loginAs("andi");
    const key = randomUUID();

    const responses = await Promise.all([
      sendTransfer(token, { recipientUserId: kantin.id, amount: 15_000, note: "Kopi" }, { idempotencyKey: key }),
      sendTransfer(token, { recipientUserId: kantin.id, amount: 15_000, note: "Kopi" }, { idempotencyKey: key }),
    ]);

    const created = responses.filter((r) => r.status === 201);
    const replayed = responses.filter((r) => r.status === 200);

    expect(created).toHaveLength(1);
    expect(replayed).toHaveLength(1);
    expect(replayed[0].headers["idempotent-replayed"]).toBe("true");
    expect(replayed[0].body).toEqual(created[0].body);

    expect(await getWalletBalance(andi.id)).toBe(85_000);
    expect(await getWalletBalance(kantin.id)).toBe(15_000);
    expect(await countTransferTransactions()).toBe(1);
  });

  it("T-02 (10x paralel): sepuluh request identik bersamaan menghasilkan tepat 1x 201 dan 9x 200", async () => {
    const andi = await createUserWithBalance("andi", 100_000);
    const kantin = await createUserWithBalance("kantin", 0);
    const token = await loginAs("andi");
    const key = randomUUID();

    const responses = await Promise.all(
      Array.from({ length: 10 }, () =>
        sendTransfer(
          token,
          { recipientUserId: kantin.id, amount: 15_000, note: "Klik berulang" },
          { idempotencyKey: key },
        ),
      ),
    );

    const created = responses.filter((r) => r.status === 201);
    const replayed = responses.filter((r) => r.status === 200);

    expect(created).toHaveLength(1);
    expect(replayed).toHaveLength(9);
    for (const res of replayed) {
      expect(res.headers["idempotent-replayed"]).toBe("true");
      expect(res.body).toEqual(created[0].body);
    }

    expect(await getWalletBalance(andi.id)).toBe(85_000);
    expect(await getWalletBalance(kantin.id)).toBe(15_000);
    expect(await countTransferTransactions()).toBe(1);
    await assertMoneyConservation(100_000n);
  });

  it("T-03: key sama dengan isi berbeda ditolak 422 IDEMPOTENCY_KEY_REUSED", async () => {
    const andi = await createUserWithBalance("andi", 100_000);
    const kantin = await createUserWithBalance("kantin", 0);
    const budi = await createUserWithBalance("budi", 0);
    const token = await loginAs("andi");
    const key = randomUUID();

    const first = await sendTransfer(
      token,
      { recipientUserId: kantin.id, amount: 15_000, note: "Makan siang" },
      { idempotencyKey: key },
    );
    expect(first.status).toBe(201);

    const differentAmount = await sendTransfer(
      token,
      { recipientUserId: kantin.id, amount: 20_000, note: "Makan siang" },
      { idempotencyKey: key },
    );
    expect(differentAmount.status).toBe(422);
    expect(differentAmount.body.code).toBe("IDEMPOTENCY_KEY_REUSED");

    const differentRecipient = await sendTransfer(
      token,
      { recipientUserId: budi.id, amount: 15_000, note: "Makan siang" },
      { idempotencyKey: key },
    );
    expect(differentRecipient.status).toBe(422);
    expect(differentRecipient.body.code).toBe("IDEMPOTENCY_KEY_REUSED");

    expect(await getWalletBalance(andi.id)).toBe(85_000);
    expect(await getWalletBalance(kantin.id)).toBe(15_000);
    expect(await getWalletBalance(budi.id)).toBe(0);
    expect(await countTransferTransactions()).toBe(1);
  });

  it("T-04: transfer melebihi saldo ditolak 422 INSUFFICIENT_BALANCE tanpa perubahan data", async () => {
    const andi = await createUserWithBalance("andi", 10_000);
    const kantin = await createUserWithBalance("kantin", 0);
    const token = await loginAs("andi");

    const res = await sendTransfer(
      token,
      { recipientUserId: kantin.id, amount: 15_000 },
      { idempotencyKey: randomUUID() },
    );

    expect(res.status).toBe(422);
    expect(res.body.code).toBe("INSUFFICIENT_BALANCE");
    expect(await getWalletBalance(andi.id)).toBe(10_000);
    expect(await getWalletBalance(kantin.id)).toBe(0);
    expect(await countTransferTransactions()).toBe(0);
    await assertMoneyConservation(10_000n);
  });

  it("T-05 (2x paralel): dua transfer berbeda bersamaan melebihi saldo hanya meloloskan satu", async () => {
    const andi = await createUserWithBalance("andi", 100_000);
    const kantin = await createUserWithBalance("kantin", 0);
    const token = await loginAs("andi");

    const responses = await Promise.all([
      sendTransfer(token, { recipientUserId: kantin.id, amount: 70_000 }, { idempotencyKey: randomUUID() }),
      sendTransfer(token, { recipientUserId: kantin.id, amount: 70_000 }, { idempotencyKey: randomUUID() }),
    ]);

    const succeeded = responses.filter((r) => r.status === 201);
    const insufficient = responses.filter((r) => r.status === 422);

    expect(succeeded).toHaveLength(1);
    expect(insufficient).toHaveLength(1);
    expect(insufficient[0].body.code).toBe("INSUFFICIENT_BALANCE");

    expect(await getWalletBalance(andi.id)).toBe(30_000);
    expect(await getWalletBalance(kantin.id)).toBe(70_000);
    expect(await countTransferTransactions()).toBe(1);
    await assertMoneyConservation(100_000n);
  });

  it("T-05 (10x paralel): sepuluh transfer rebutan saldo Rp100.000 tidak pernah membuat saldo minus", async () => {
    const andi = await createUserWithBalance("andi", 100_000);
    const kantin = await createUserWithBalance("kantin", 0);
    const token = await loginAs("andi");

    const responses = await Promise.all(
      Array.from({ length: 10 }, () =>
        sendTransfer(
          token,
          { recipientUserId: kantin.id, amount: 25_000 },
          { idempotencyKey: randomUUID() },
        ),
      ),
    );

    const succeeded = responses.filter((r) => r.status === 201);
    const insufficient = responses.filter((r) => r.status === 422);

    expect(succeeded).toHaveLength(4);
    expect(insufficient).toHaveLength(6);
    for (const res of insufficient) {
      expect(res.body.code).toBe("INSUFFICIENT_BALANCE");
    }

    expect(await getWalletBalance(andi.id)).toBe(0);
    expect(await getWalletBalance(kantin.id)).toBe(100_000);
    expect(await countTransferTransactions()).toBe(4);
    await assertMoneyConservation(100_000n);
  });

  it("T-06: fault Transfer.AfterDebit mengembalikan 500, rollback atomik, dan retry key sama berhasil 201", async () => {
    const andi = await createUserWithBalance("andi", 100_000);
    const kantin = await createUserWithBalance("kantin", 0);
    const token = await loginAs("andi");
    const key = randomUUID();

    const failed = await sendTransfer(
      token,
      { recipientUserId: kantin.id, amount: 15_000, note: "Tes rollback" },
      { idempotencyKey: key, simulateFailure: "after-debit" },
    );

    expect(failed.status).toBe(500);
    expect(failed.body.code).toBe("INTERNAL_ERROR");
    expect(await getWalletBalance(andi.id)).toBe(100_000);
    expect(await getWalletBalance(kantin.id)).toBe(0);
    expect(await countTransferTransactions()).toBe(0);

    const retried = await sendTransfer(
      token,
      { recipientUserId: kantin.id, amount: 15_000, note: "Tes rollback" },
      { idempotencyKey: key },
    );

    expect(retried.status).toBe(201);
    expect(retried.headers["idempotent-replayed"]).toBeUndefined();
    expect(retried.body.senderBalanceAfter).toBe(85_000);
    expect(await getWalletBalance(andi.id)).toBe(85_000);
    expect(await getWalletBalance(kantin.id)).toBe(15_000);
    expect(await countTransferTransactions()).toBe(1);
    await assertMoneyConservation(100_000n);
  });

  it("T-06 (service DI): PointFaultInjector pada TransferService melakukan rollback penuh", async () => {
    const andi = await createUserWithBalance("andi", 100_000);
    const kantin = await createUserWithBalance("kantin", 0);
    const key = randomUUID();

    await expect(
      transferService.transfer({
        senderUserId: andi.id,
        recipientUserId: kantin.id,
        amount: 25_000,
        idempotencyKey: key,
        faultInjector: new PointFaultInjector("Transfer.AfterDebit"),
      }),
    ).rejects.toBeInstanceOf(SimulatedFaultError);

    expect(await getWalletBalance(andi.id)).toBe(100_000);
    expect(await getWalletBalance(kantin.id)).toBe(0);
    expect(await countTransferTransactions()).toBe(0);

    const recovered = await transferService.transfer({
      senderUserId: andi.id,
      recipientUserId: kantin.id,
      amount: 25_000,
      idempotencyKey: key,
    });

    expect(recovered.replayed).toBe(false);
    expect(recovered.data.senderBalanceAfter).toBe(75_000);
    expect(await getWalletBalance(andi.id)).toBe(75_000);
    expect(await getWalletBalance(kantin.id)).toBe(25_000);
    expect(await countTransferTransactions()).toBe(1);
    await assertMoneyConservation(100_000n);
  });

  it("T-07: invarian total uang tetap terjaga pada 50 transfer acak bersamaan tanpa saldo minus", async () => {
    const users = [
      await createUserWithBalance("andi", 250_000),
      await createUserWithBalance("budi", 250_000),
      await createUserWithBalance("citra", 200_000),
      await createUserWithBalance("doni", 200_000),
      await createUserWithBalance("kantin", 100_000),
    ];
    const totalTopup = 1_000_000n;

    const tokens = await Promise.all(users.map((u) => loginAs(u.username)));
    const nextRand = createSeededRandom(20261213);

    const jobs = Array.from({ length: 50 }, () => {
      const senderIdx = Math.floor(nextRand() * users.length);
      let recipientIdx = Math.floor(nextRand() * (users.length - 1));
      if (recipientIdx >= senderIdx) {
        recipientIdx += 1;
      }
      const amount = (Math.floor(nextRand() * 12) + 1) * 5_000;
      return sendTransfer(
        tokens[senderIdx],
        { recipientUserId: users[recipientIdx].id, amount },
        { idempotencyKey: randomUUID() },
      );
    });

    const responses = await Promise.all(jobs);

    let createdCount = 0;
    for (const res of responses) {
      expect([201, 422]).toContain(res.status);
      if (res.status === 201) {
        createdCount += 1;
      } else {
        expect(res.body.code).toBe("INSUFFICIENT_BALANCE");
      }
    }

    expect(createdCount).toBeGreaterThan(0);
    expect(await countTransferTransactions()).toBe(createdCount);
    await assertMoneyConservation(totalTopup);
  });

  it("T-15: 20 putaran transfer dua arah A->B dan B->A bersamaan bebas deadlock dan 500", async () => {
    const andi = await createUserWithBalance("andi", 500_000);
    const budi = await createUserWithBalance("budi", 500_000);
    const [tokenAndi, tokenBudi] = await Promise.all([loginAs("andi"), loginAs("budi")]);

    let successCount = 0;
    for (let round = 0; round < 20; round += 1) {
      const [ab, ba] = await Promise.all([
        sendTransfer(
          tokenAndi,
          { recipientUserId: budi.id, amount: 10_000, note: `A->B #${round + 1}` },
          { idempotencyKey: randomUUID() },
        ),
        sendTransfer(
          tokenBudi,
          { recipientUserId: andi.id, amount: 10_000, note: `B->A #${round + 1}` },
          { idempotencyKey: randomUUID() },
        ),
      ]);

      for (const res of [ab, ba]) {
        expect([201, 422]).toContain(res.status);
        if (res.status === 201) {
          successCount += 1;
        } else {
          expect(res.body.code).toBe("INSUFFICIENT_BALANCE");
        }
      }
    }

    expect(successCount).toBe(40);
    expect(await getWalletBalance(andi.id)).toBe(500_000);
    expect(await getWalletBalance(budi.id)).toBe(500_000);
    expect(await countTransferTransactions()).toBe(40);
    await assertMoneyConservation(1_000_000n);
  });

  it("T-16: POST transfer tanpa header Idempotency-Key ditolak 400 IDEMPOTENCY_KEY_MISSING", async () => {
    const andi = await createUserWithBalance("andi", 100_000);
    const kantin = await createUserWithBalance("kantin", 0);
    const token = await loginAs("andi");

    const missing = await sendTransfer(token, {
      recipientUserId: kantin.id,
      amount: 15_000,
    });
    expect(missing.status).toBe(400);
    expect(missing.body.code).toBe("IDEMPOTENCY_KEY_MISSING");

    const blank = await sendTransfer(
      token,
      { recipientUserId: kantin.id, amount: 15_000 },
      { idempotencyKey: "   " },
    );
    expect(blank.status).toBe(400);
    expect(blank.body.code).toBe("IDEMPOTENCY_KEY_MISSING");

    expect(await getWalletBalance(andi.id)).toBe(100_000);
    expect(await getWalletBalance(kantin.id)).toBe(0);
    expect(await countTransferTransactions()).toBe(0);
  });
});
