import { Router } from "express";
import {
  loginAdminWithPassword,
  sendOtp,
  verifyOtp,
  refreshAccessToken,
  logout,
  getMe,
  updateProfile,
  uploadAvatar,
  deleteAvatar,
  deleteMyAccount,
} from "../controllers/auth.controller";
import { auth } from "../middlewares/auth.middleware";
import { upload } from "../middlewares/upload";

const router = Router();

router.post("/admin-login", loginAdminWithPassword);
router.post("/send-otp", sendOtp);
router.post("/verify-otp", verifyOtp);
router.post("/refresh-token", refreshAccessToken);

router.post("/logout", auth, logout);
router.get("/me", auth, getMe);
router.put("/update-profile", auth, updateProfile);

router.post("/upload-avatar", auth, upload.single("avatar"), uploadAvatar);
router.delete("/delete-avatar", auth, deleteAvatar);
router.delete("/delete-account", auth, deleteMyAccount);

export default router;
