import { Router } from "express";
import multer from "multer";
import {
  startSellerOnboarding,
  getMySellerOnboarding,
  saveBusinessDetails,
  saveAddressDetails,
  uploadSellerDocuments,
  deleteSellerDocument,
  saveBankDetails,
  saveBrandingDetails,
  updateOnboardingStep,
  submitSellerOnboarding,
} from "../controllers/sellerOnboarding.controller";
import { auth } from "../middlewares/auth.middleware";

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
});

router.post("/start", auth, startSellerOnboarding);
router.get("/me", auth, getMySellerOnboarding);

router.put("/business", auth, saveBusinessDetails);
router.put("/address", auth, saveAddressDetails);

router.patch(
  "/documents",
  auth,
  upload.fields([
    { name: "logo", maxCount: 1 },
    { name: "shopPhoto", maxCount: 1 },
    { name: "aadhaar", maxCount: 1 },
    { name: "pan", maxCount: 1 },
    { name: "gstCertificate", maxCount: 1 },
    { name: "cancelledCheque", maxCount: 1 },
    { name: "banner", maxCount: 1 },
  ]),
  uploadSellerDocuments
);

router.delete("/documents/:key", auth, deleteSellerDocument);

router.put("/bank", auth, saveBankDetails);
router.put("/branding", auth, saveBrandingDetails);
router.patch("/step", auth, updateOnboardingStep);
router.post("/submit", auth, submitSellerOnboarding);

export default router;