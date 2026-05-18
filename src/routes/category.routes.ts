import { Router } from "express";
import { auth } from "../middlewares/auth.middleware";
import { requireRoles } from "../middlewares/role.middleware";
import { upload } from "../middlewares/upload";
import { ROLES } from "../constants/roles";
import {
  createCategory,
  getAllCategories,
  getCategoryBySlug,
  updateCategory,
  deleteCategory,
} from "../controllers/category.controller";

const router = Router();

router.get("/", getAllCategories);
router.get("/:slug", getCategoryBySlug);

router.post("/", auth, requireRoles(ROLES.ADMIN), upload.single("image"), createCategory);
router.put("/:id", auth, requireRoles(ROLES.ADMIN), upload.single("image"), updateCategory);
router.delete("/:id", auth, requireRoles(ROLES.ADMIN), deleteCategory);

export default router;