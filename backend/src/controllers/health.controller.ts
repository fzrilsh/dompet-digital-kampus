import type { RequestHandler } from "express";
import { prisma } from "../infrastructure/prisma.js";

export const getHealth: RequestHandler = async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({ status: "ok", database: "up" });
  } catch {
    res.status(503).json({ status: "error", database: "down" });
  }
};
