import { Router } from "express";
import { auth } from "../middlewares/auth.middleware";
import { requireRoles } from "../middlewares/role.middleware";
import { upload } from "../middlewares/upload";
import { ROLES } from "../constants/roles";
import {
  createSubcategory,
  getAllSubcategories,
  getSubcategoryBySlug,
  updateSubcategory,
  deleteSubcategory,
} from "../controllers/subcategory.controller";

const router = Router();

router.get("/", getAllSubcategories);
router.get("/:slug", getSubcategoryBySlug);

router.post(
  "/",
  auth,
  requireRoles(ROLES.ADMIN),
  upload.single("image"),
  createSubcategory
);

router.put(
  "/:id",
  auth,
  requireRoles(ROLES.ADMIN),
  upload.single("image"),
  updateSubcategory
);

router.delete(
  "/:id",
  auth,
  requireRoles(ROLES.ADMIN),
  deleteSubcategory
);

export default router;