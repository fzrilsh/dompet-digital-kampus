import { Router, type RequestHandler } from "express";
import AdminController from "../controllers/admin/admin.controller.js";
import { requireAuth, requireRole } from "../middlewares/auth.middleware.js";

export function createAdminRouter(topupRateLimiter?: RequestHandler): Router {
  const adminRouter = Router();

  adminRouter.use(requireAuth, requireRole("ADMIN"));

  adminRouter.get("/users", AdminController.getAllUsers);
  adminRouter.get("/transactions", AdminController.getAllTransactions);
  if (topupRateLimiter) {
    adminRouter.post("/topups", topupRateLimiter, AdminController.createTopup);
  } else {
    adminRouter.post("/topups", AdminController.createTopup);
  }

  return adminRouter;
}

export default createAdminRouter();
