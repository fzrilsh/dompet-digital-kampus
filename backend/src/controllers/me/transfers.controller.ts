import type { RequestHandler } from "express";
import { env } from "../../config/env.js";
import { resolveRequestFaultInjector } from "../../infrastructure/fault-injector.js";
import { AppError } from "../../middlewares/error-handler.middleware.js";
import { type TransferService, transferService } from "../../services/transfer.service.js";
import {
  parseIdempotencyKeyHeader,
  transferBodySchema,
} from "../../validators/transfer.validator.js";

export function createPostTransferHandler(
  service: TransferService = transferService,
  faultInjectionEnabled: boolean = env.faultInjectionEnabled,
): RequestHandler {
  return async (req, res) => {
    if (!req.user) {
      throw new AppError(
        401,
        "UNAUTHENTICATED",
        "Autentikasi diperlukan",
        "Silakan login terlebih dahulu.",
      );
    }

    if (req.user.role !== "USER") {
      throw new AppError(
        403,
        "FORBIDDEN",
        "Akses ditolak",
        "Endpoint ini hanya untuk pengguna dengan role USER.",
      );
    }

    const idempotencyKey = parseIdempotencyKeyHeader(req.headers["idempotency-key"]);
    const body = transferBodySchema.parse(req.body);
    const faultInjector = resolveRequestFaultInjector(
      req.headers["x-simulate-failure"],
      faultInjectionEnabled,
    );

    const result = await service.transfer({
      senderUserId: req.user.id,
      idempotencyKey,
      recipientUserId: body.recipientUserId,
      amount: body.amount,
      note: body.note,
      faultInjector,
    });

    if (result.replayed) {
      res.setHeader("Idempotent-Replayed", "true");
      res.status(200).json(result.data);
      return;
    }

    res.status(201).json(result.data);
  };
}

export const postTransfer = createPostTransferHandler();
