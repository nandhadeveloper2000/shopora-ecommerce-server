import { Router } from "express";
import { auth } from "../middlewares/auth.middleware";
import { requireRoles } from "../middlewares/role.middleware";
import { upload } from "../middlewares/upload";
import { ROLES } from "../constants/roles";
import {
  createBrand,
  getAllBrands,
  getBrandBySlug,
  updateBrand,
  deleteBrand,
} from "../controllers/brand.controller";

const router = Router();

router.get("/", getAllBrands);
router.get("/:slug", getBrandBySlug);

router.post(
  "/",
  auth,
  requireRoles(ROLES.ADMIN),
  upload.single("logo"),
  createBrand
);

router.put(
  "/:id",
  auth,
  requireRoles(ROLES.ADMIN),
  upload.single("logo"),
  updateBrand
);

router.delete(
  "/:id",
  auth,
  requireRoles(ROLES.ADMIN),
  deleteBrand
);

export default router;