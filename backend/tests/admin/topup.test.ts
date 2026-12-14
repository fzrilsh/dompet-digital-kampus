import { randomUUID } from "node:crypto";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { prisma } from "../../src/infrastructure/prisma.js";
import {
  app,
  createUserWithBalance,
  ensureAdmin,
  getWalletBalance,
  loginAs,
} from "../fixtures/appHelper.js";

function postTopup(
  token: string,
  payload: { userId: string; amount: number; note?: string },
  idempotencyKey: string,
) {
  return request(app)
    .post("/api/admin/topups")
    .set("Authorization", `Bearer ${token}`)
    .set("Idempotency-Key", idempotencyKey)
    .send(payload);
}

describe("Top up admin (T-13)", () => {
  it("T-13: top up 200.000 menambah saldo, top up dobel dengan key sama hanya menambah sekali", async () => {
    await ensureAdmin();
    const andi = await createUserWithBalance("andi", 0);
    const token = await loginAs("admin");
    const key = randomUUID();
    const payload = { userId: andi.id, amount: 200_000, note: "Setor tunai loket" };

    const first = await postTopup(token, payload, key);
    const second = await postTopup(token, payload, key);

    expect(first.status).toBe(201);
    expect(first.body.balanceAfter).toBe(200_000);

    expect(second.status).toBe(200);
    expect(second.headers["idempotent-replayed"]).toBe("true");
    expect(second.body.transactionId).toBe(first.body.transactionId);
    expect(second.body.balanceAfter).toBe(200_000);

    expect(await getWalletBalance(andi.id)).toBe(200_000);
    expect(await prisma.transaction.count({ where: { type: "TOPUP" } })).toBe(1);
  });
});
