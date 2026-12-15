import type { Request, RequestHandler } from "express";
import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import { sendProblem } from "./error-handler.middleware.js";

export interface RateLimitConfig {
  enabled: boolean;
  windowMs: number;
  loginMax: number;
  transferMax: number;
  topupMax: number;
}

export interface RateLimiters {
  login: RequestHandler;
  transfer: RequestHandler;
  topup: RequestHandler;
}

const passThrough: RequestHandler = (_req, _res, next) => {
  next();
};

const userOrIpKey = (req: Request): string => {
  if (req.user?.id) {
    return `user:${req.user.id}`;
  }
  return ipKeyGenerator(req.ip ?? "127.0.0.1");
};

function createLimiter(
  limit: number,
  windowMs: number,
  keyGenerator?: (req: Request) => string,
): RequestHandler {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    ...(keyGenerator ? { keyGenerator } : {}),
    handler: (_req, res) => {
      sendProblem(res, {
        title: "Terlalu banyak permintaan",
        status: 429,
        detail: "Terlalu banyak permintaan dalam waktu singkat. Coba lagi beberapa saat lagi.",
        code: "RATE_LIMITED",
      });
    },
  });
}

export function createRateLimiters(config: RateLimitConfig): RateLimiters {
  if (!config.enabled) {
    return {
      login: passThrough,
      transfer: passThrough,
      topup: passThrough,
    };
  }

  return {
    login: createLimiter(config.loginMax, config.windowMs),
    transfer: createLimiter(config.transferMax, config.windowMs, userOrIpKey),
    topup: createLimiter(config.topupMax, config.windowMs, userOrIpKey),
  };
}
