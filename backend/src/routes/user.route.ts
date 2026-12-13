import { Router } from "express";
import UserController from "../controllers/me/user.controller.js";
import { requireAuth, requireRole } from "../middlewares/auth.middleware.js";

const userRouter = Router();

userRouter.use(requireAuth, requireRole("USER"));

userRouter.get("/wallet", UserController.getMyBalance);
userRouter.get("/recipients", UserController.getRecipients);
userRouter.get("/transactions", UserController.getMyTransactions);

export default userRouter;
