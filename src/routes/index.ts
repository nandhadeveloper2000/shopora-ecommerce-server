// src/routes/index.ts
import { Router } from "express";

import authRoutes from "./auth.routes";
import sellerOnboardingRoutes from "./sellerOnboarding.routes";
import adminSellerRoutes from "./adminSeller.routes";
import adminDashboardRoutes from "./adminDashboard.routes";
import categoryRoutes from "./category.routes";
import subcategoryRoutes from "./subcategory.routes";
import brandRoutes from "./brand.routes";
import modelRoutes from "./model.routes";

const router = Router();

router.use("/auth", authRoutes);

// Future modules
router.use("/seller-onboarding", sellerOnboardingRoutes);
router.use("/admin/dashboard", adminDashboardRoutes);
router.use("/admin/sellers", adminSellerRoutes);
router.use("/categories", categoryRoutes);
router.use("/subcategories", subcategoryRoutes);
router.use("/brands", brandRoutes);
router.use("/models", modelRoutes);


export default router;
