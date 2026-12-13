import request from "supertest";
import { describe, expect, it } from "vitest";
import { app } from "../fixtures/appHelper.js";

describe("GET /health", () => {
  it("mengembalikan status ok saat database terhubung", async () => {
    const res = await request(app).get("/health");

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok", database: "up" });
  });
});
