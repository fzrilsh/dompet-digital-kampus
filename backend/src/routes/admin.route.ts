import { Router } from "express";
import AdminController from "../controllers/admin/admin.controller.js";
import { requireAuth, requireRole } from "../middlewares/auth.middleware.js";

const adminRouter = Router();

adminRouter.use(requireAuth, requireRole("ADMIN"));

adminRouter.get("/users", AdminController.getAllUsers);
adminRouter.get("/transactions", AdminController.getAllTransactions);
adminRouter.post("/topups", AdminController.createTopup);

export default adminRouter;
