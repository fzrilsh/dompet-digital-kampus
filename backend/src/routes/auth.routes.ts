import { Router } from "express";
import AuthController from "../controllers/auth.controller.js";
import { requireAuth } from "../middlewares/auth.middleware.js";

const authRouter = Router();

authRouter.post("/login", AuthController.login);
authRouter.get("/me", requireAuth, AuthController.me);

export default authRouter;
