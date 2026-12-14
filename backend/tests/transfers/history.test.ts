import request from "supertest";
import { describe, expect, it } from "vitest";
import { app, createUserWithBalance, loginAs, postTransfer } from "../fixtures/appHelper.js";

type HistoryItem = { transactionId: string; direction: "IN" | "OUT" };

describe("Riwayat transaksi (T-14)", () => {
  it("T-14: riwayat Andi hanya berisi transaksi yang melibatkan Andi", async () => {
    const andi = await createUserWithBalance("andi", 100_000);
    await createUserWithBalance("budi", 100_000);
    const kantin = await createUserWithBalance("kantin", 0);
    const [tokenAndi, tokenBudi] = await Promise.all([loginAs("andi"), loginAs("budi")]);

    const andiKeKantin = await postTransfer(tokenAndi, { recipientUserId: kantin.id, amount: 15_000 });
    const budiKeAndi = await postTransfer(tokenBudi, { recipientUserId: andi.id, amount: 25_000 });
    const budiKeKantin = await postTransfer(tokenBudi, { recipientUserId: kantin.id, amount: 12_000 });
    expect([andiKeKantin.status, budiKeAndi.status, budiKeKantin.status]).toEqual([201, 201, 201]);

    const res = await request(app)
      .get("/api/me/transactions")
      .set("Authorization", `Bearer ${tokenAndi}`);

    expect(res.status).toBe(200);
    expect(res.body.totalItems).toBe(3);

    const items: HistoryItem[] = res.body.items;
    const findItem = (id: string) => items.find((item) => item.transactionId === id);

    expect(findItem(andiKeKantin.body.transactionId)?.direction).toBe("OUT");
    expect(findItem(budiKeAndi.body.transactionId)?.direction).toBe("IN");
    expect(findItem(budiKeKantin.body.transactionId)).toBeUndefined();
  });
});
