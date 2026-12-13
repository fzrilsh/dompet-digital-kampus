import type { Request, Response } from "express";
import AdminService from "../../services/admin.service.js";
import { ok } from "../../utils/response.js";

class AdminController {
  static getAllUsers = async (req: Request, res: Response) => {
    const result = await AdminService.getAllUsers(req.query);
    return ok(res, result);
  };

  static getAllTransactions = async (req: Request, res: Response) => {
    const result = await AdminService.getAllTransactions(req.query);
    return ok(res, result);
  };
}

export default AdminController;
