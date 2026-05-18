import { Router } from "express";
import { auth } from "../middlewares/auth.middleware";
import { requireRoles } from "../middlewares/role.middleware";
import { upload } from "../middlewares/upload";
import { ROLES } from "../constants/roles";
import {
  createModel,
  getAllModels,
  getModelBySlug,
  updateModel,
  deleteModel,
} from "../controllers/model.controller";

const router = Router();

router.get("/", getAllModels);
router.get("/:slug", getModelBySlug);

router.post(
  "/",
  auth,
  requireRoles(ROLES.ADMIN),
  upload.single("image"),
  createModel
);

router.put(
  "/:id",
  auth,
  requireRoles(ROLES.ADMIN),
  upload.single("image"),
  updateModel
);

router.delete(
  "/:id",
  auth,
  requireRoles(ROLES.ADMIN),
  deleteModel
);

export default router;