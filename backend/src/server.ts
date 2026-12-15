import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { idempotencyCache } from "./infrastructure/idempotency-cache.js";
import { prisma } from "./infrastructure/prisma.js";

const server = createApp().listen(env.PORT, () => {
  console.log(`API berjalan di http://localhost:${env.PORT}`);
});

function shutdown(signal: string): void {
  console.log(`${signal} diterima, server dimatikan...`);
  server.close(async () => {
    await Promise.allSettled([prisma.$disconnect(), idempotencyCache.close()]);
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
