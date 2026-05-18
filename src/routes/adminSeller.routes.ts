import { Router } from "express";
import {
  getAllSellerOnboarding,
  getSellerOnboardingById,
  approveSellerOnboarding,
  rejectSellerOnboarding,
  requestSellerResubmission,
} from "../controllers/sellerOnboarding.controller";
import { auth } from "../middlewares/auth.middleware";
import { requireRoles } from "../middlewares/role.middleware";
import { ROLES } from "../constants/roles";

const router = Router();

router.get(
  "/onboarding",
  auth,
  requireRoles(ROLES.ADMIN, ),
  getAllSellerOnboarding
);

router.get(
  "/onboarding/:id",
  auth,
  requireRoles(ROLES.ADMIN, ),
  getSellerOnboardingById
);

router.patch(
  "/onboarding/:id/approve",
  auth,
  requireRoles(ROLES.ADMIN, ),
  approveSellerOnboarding
);

router.patch(
  "/onboarding/:id/reject",
  auth,
  requireRoles(ROLES.ADMIN, ),
  rejectSellerOnboarding
);

router.patch(
  "/onboarding/:id/resubmit",
  auth,
  requireRoles(ROLES.ADMIN, ),
  requestSellerResubmission
);

export default router;