import type { Request, Response } from "express";
import AdminService from "../../services/admin.service.js";
import { created, ok } from "../../utils/response.js";
import { parseIdempotencyKeyHeader } from "../../validators/transfer.validator.js";

class AdminController {
  static getAllUsers = async (req: Request, res: Response) => {
    const result = await AdminService.getAllUsers(req.query);
    return ok(res, result);
  };

  static getAllTransactions = async (req: Request, res: Response) => {
    const result = await AdminService.getAllTransactions(req.query);
    return ok(res, result);
  };

  static createTopup = async (req: Request, res: Response) => {
    const idempotencyKey = parseIdempotencyKeyHeader(req.headers["idempotency-key"]);
    const result = await AdminService.createTopup(req.user!.id, idempotencyKey, req.body);

    if (result.replayed) {
      res.setHeader("Idempotent-Replayed", "true");
      return ok(res, result.data);
    }

    return created(res, result.data);
  };
}

export default AdminController;
