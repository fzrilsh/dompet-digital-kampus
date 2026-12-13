import { execSync } from "node:child_process";
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import type { TestProject } from "vitest/node";

const POSTGRES_IMAGE = "postgres:17-alpine";

let container: StartedPostgreSqlContainer | undefined;

function printStartHint(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  const missingImage = /No such image: (\S+)/.exec(message)?.[1];

  const lines = ["", "Gagal menyalakan container PostgreSQL untuk test."];
  if (missingImage) {
    lines.push(
      `Image ${missingImage} belum ada di laptop dan gagal diunduh otomatis. Unduh manual:`,
      `  docker pull ${missingImage}`,
      `  docker pull ${POSTGRES_IMAGE}`,
    );
  } else {
    lines.push("Pastikan Docker Desktop sudah menyala dan statusnya running.");
  }
  lines.push("Setelah itu jalankan ulang: npm test", "");

  console.error(lines.join("\n"));
}

export async function setup(project: TestProject) {
  try {
    container = await new PostgreSqlContainer(POSTGRES_IMAGE)
      .withDatabase("dompet_digital_kampus_test")
      .withUsername("test")
      .withPassword("test")
      .start();
  } catch (error) {
    printStartHint(error);
    throw error;
  }

  const databaseUrl = container.getConnectionUri();

  execSync("npx prisma migrate deploy", {
    env: { ...process.env, DATABASE_URL: databaseUrl },
    stdio: "inherit",
  });

  project.provide("databaseUrl", databaseUrl);
}

export async function teardown() {
  await container?.stop();
}
