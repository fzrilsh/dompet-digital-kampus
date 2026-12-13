import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { env } from "../config/env.js";
import type { AuthenticatedUser } from "../types/express.js";
import { AppError } from "./error-handler.middleware.js";

const tokenPayloadSchema = z.object({
  sub: z.uuid(),
  username: z.string(),
  fullName: z.string(),
  role: z.enum(["USER", "ADMIN"]),
});

const unauthenticated = () => {
  return new AppError(401, "UNAUTHENTICATED", "Belum login", "Silakan login terlebih dahulu.");
};

export const requireAuth = (req: Request, _res: Response, next: NextFunction) => {
  const parts = req.headers.authorization?.split(" ") ?? [];
  const [scheme, token] = parts;
  if (parts.length !== 2 || scheme !== "Bearer" || !token) {
    throw unauthenticated();
  }

  let payload: unknown;
  try {
    payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ["HS256"] });
  } catch {
    throw unauthenticated();
  }

  const parsed = tokenPayloadSchema.safeParse(payload);
  if (!parsed.success) {
    throw unauthenticated();
  }

  const { sub, username, fullName, role } = parsed.data;
  req.user = { id: sub, username, fullName, role };
  next();
};

export const requireRole = (role: AuthenticatedUser["role"]) => {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (req.user?.role !== role) {
      throw new AppError(403, "FORBIDDEN", "Akses ditolak", "Kamu tidak punya akses ke fitur ini.");
    }
    next();
  };
};
