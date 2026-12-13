import type { Request, Response } from "express";
import AuthService from "../services/auth.service.js";
import { ok } from "../utils/response.js";

class AuthController {
  static login = async (req: Request, res: Response) => {
    const result = await AuthService.login(req.body);
    return ok(res, result);
  };

  static me = async (req: Request, res: Response) => {
    const result = await AuthService.me(req.user!.id);
    return ok(res, result);
  };
}

export default AuthController;
