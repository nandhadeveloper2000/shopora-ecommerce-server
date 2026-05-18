import { Router } from "express";
import { ROLES } from "../constants/roles";
import { getAdminDashboardSummary } from "../controllers/adminDashboard.controller";
import { auth } from "../middlewares/auth.middleware";
import { requireRoles } from "../middlewares/role.middleware";

const router = Router();

router.get("/summary", auth, requireRoles(ROLES.ADMIN), getAdminDashboardSummary);

export default router;
