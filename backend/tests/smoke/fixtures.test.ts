import request from "supertest";
import { describe, expect, it } from "vitest";
import { prisma } from "../../src/infrastructure/prisma.js";
import { app, createUserWithBalance, getWalletBalance, loginAs } from "../fixtures/appHelper.js";

describe("Fixture test", () => {
  it("createUserWithBalance mengisi saldo lewat TOPUP sehingga invarian total uang terjaga", async () => {
    const andi = await createUserWithBalance("andi", 100_000);
    await createUserWithBalance("budi", 50_000);

    expect(await getWalletBalance(andi.id)).toBe(100_000);

    const totalBalance = await prisma.wallet.aggregate({ _sum: { balance: true } });
    const totalTopup = await prisma.transaction.aggregate({
      where: { type: "TOPUP" },
      _sum: { amount: true },
    });
    expect(totalBalance._sum.balance).toBe(totalTopup._sum.amount);
  });

  it("database bersih di awal setiap test", async () => {
    expect(await prisma.user.count()).toBe(0);
    expect(await prisma.transaction.count()).toBe(0);
  });

  it("loginAs menghasilkan token yang diterima endpoint terproteksi", async () => {
    await createUserWithBalance("andi", 0);
    const token = await loginAs("andi");

    const res = await request(app).get("/api/auth/me").set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.username).toBe("andi");
  });
});
