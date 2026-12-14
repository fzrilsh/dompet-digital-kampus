import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { prisma } from "../../src/infrastructure/prisma.js";
import {
  createUserWithBalance,
  getWalletBalance,
  loginAs,
  postTransfer,
} from "../fixtures/appHelper.js";

async function countTransfers() {
  return prisma.transaction.count({ where: { type: "TRANSFER" } });
}

describe("Validasi transfer (T-10, T-11, T-12)", () => {
  it.each([0, -5, 5_000_001])("T-10: nominal %d ditolak 400 VALIDATION_ERROR", async (amount) => {
    const andi = await createUserWithBalance("andi", 100_000);
    const kantin = await createUserWithBalance("kantin", 0);
    const token = await loginAs("andi");

    const res = await postTransfer(token, { recipientUserId: kantin.id, amount });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe("VALIDATION_ERROR");
    expect(res.body.errors?.amount).toBeDefined();
    expect(await getWalletBalance(andi.id)).toBe(100_000);
    expect(await countTransfers()).toBe(0);
  });

  it("T-11: transfer ke diri sendiri ditolak 400 SELF_TRANSFER", async () => {
    const andi = await createUserWithBalance("andi", 100_000);
    const token = await loginAs("andi");

    const res = await postTransfer(token, { recipientUserId: andi.id, amount: 15_000 });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe("SELF_TRANSFER");
    expect(await getWalletBalance(andi.id)).toBe(100_000);
    expect(await countTransfers()).toBe(0);
  });

  it("T-12: penerima dengan UUID acak ditolak 404 RECIPIENT_NOT_FOUND", async () => {
    const andi = await createUserWithBalance("andi", 100_000);
    const token = await loginAs("andi");

    const res = await postTransfer(token, { recipientUserId: randomUUID(), amount: 15_000 });

    expect(res.status).toBe(404);
    expect(res.body.code).toBe("RECIPIENT_NOT_FOUND");
    expect(await getWalletBalance(andi.id)).toBe(100_000);
    expect(await countTransfers()).toBe(0);
  });
});
