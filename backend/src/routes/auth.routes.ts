import { Router, type RequestHandler } from "express";
import AuthController from "../controllers/auth.controller.js";
import { requireAuth } from "../middlewares/auth.middleware.js";

export function createAuthRouter(loginRateLimiter?: RequestHandler): Router {
  const authRouter = Router();

  if (loginRateLimiter) {
    authRouter.post("/login", loginRateLimiter, AuthController.login);
  } else {
    authRouter.post("/login", AuthController.login);
  }
  authRouter.get("/me", requireAuth, AuthController.me);

  return authRouter;
}

export default createAuthRouter();
