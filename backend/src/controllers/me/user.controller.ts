import type { Request, Response } from "express";
import UserService from "../../services/user.service.js";
import { ok } from "../../utils/response.js";

class UserController {
  static getMyBalance = async (req: Request, res: Response) => {
    const result = await UserService.getMyBalance(req.user!.id);
    return ok(res, result);
  };

  static getRecipients = async (req: Request, res: Response) => {
    const result = await UserService.getRecipients(req.user!.id, req.query);
    return ok(res, result);
  };

  static getMyTransactions = async (req: Request, res: Response) => {
    const result = await UserService.getMyTransactions(req.user!.id, req.query);
    return ok(res, result);
  };
}

export default UserController;
