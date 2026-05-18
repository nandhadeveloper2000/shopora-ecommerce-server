import { Request, Response } from "express";
import { Types } from "mongoose";
import fs from "fs/promises";
import cloudinary from "../config/cloudinary";
import { env } from "../config/env";

import { UserModel, IUser } from "../models/user.model";
import { OTPModel } from "../models/otp.model";
import { RefreshTokenModel } from "../models/refreshToken.model";

import { OTP_PURPOSE, OtpPurpose } from "../constants/otpPurpose";
import { ROLES, UserRole } from "../constants/roles";

import { AuthRequest } from "../middlewares/auth.middleware";
import { ApiResponse } from "../utils/ApiResponse";
import { ApiError } from "../utils/ApiError";
import { generateOtp } from "../utils/generateOtp";
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from "../utils/jwt";

// -------------------- Helpers --------------------

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function normalizePhone(phone?: string) {
  if (!phone) return undefined;
  const cleaned = phone.replace(/\s+/g, "").trim();
  return cleaned || undefined;
}

function getRefreshTokenExpiryDate() {
  const now = new Date();
  now.setDate(now.getDate() + 7);
  return now;
}

function getOtpExpiryDate() {
  const now = new Date();
  now.setMinutes(now.getMinutes() + 5);
  return now;
}

function serializeUser(user: IUser & { createdAt?: Date; updatedAt?: Date }) {
  return {
    _id: user._id,
    name: user.name,
    email: user.email,
    phone: user.phone || null,
    role: user.role,
    isActive: user.isActive,
    isVerified: user.isVerified,
    avatar: user.avatar || null,
    lastLoginAt: user.lastLoginAt || null,
    createdAt: user.createdAt || null,
    updatedAt: user.updatedAt || null,
  };
}

// Replace later with Resend / Nodemailer
async function sendOtpEmail(email: string, otp: string, purpose: OtpPurpose) {
  console.log(`OTP sent to ${email}: ${otp} (${purpose})`);
}

async function createAuthSession(user: IUser) {
  const accessToken = signAccessToken({
    userId: String(user._id),
    role: user.role,
  });

  const refreshToken = signRefreshToken({
    userId: String(user._id),
    role: user.role,
  });

  await RefreshTokenModel.create({
    userId: new Types.ObjectId(String(user._id)),
    token: refreshToken,
    expiresAt: getRefreshTokenExpiryDate(),
    isRevoked: false,
  });

  return {
    user: serializeUser(user as any),
    accessToken,
    refreshToken,
  };
}

async function getOrCreateAdminUser(email: string) {
  const normalizedEmail = normalizeEmail(email);
  let user = await UserModel.findOne({ email: normalizedEmail });

  if (!user) {
    user = await UserModel.create({
      name: "Shopora Admin",
      email: normalizedEmail,
      role: ROLES.ADMIN,
      isActive: true,
      isVerified: true,
      lastLoginAt: new Date(),
    });

    return user;
  }

  user.role = ROLES.ADMIN;
  user.isActive = true;
  user.isVerified = true;
  user.lastLoginAt = new Date();
  await user.save();

  return user;
}

// -------------------- ADMIN LOGIN --------------------
/**
 * POST /api/auth/admin-login
 * body: { email, password }
 */
export const loginAdminWithPassword = async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body as {
      email?: string;
      password?: string;
    };

    if (!email || !password) {
      throw new ApiError(400, "Email and password are required");
    }

    const configuredEmail = normalizeEmail(env.ADMIN_LOGIN_EMAIL);
    const configuredPassword = env.ADMIN_LOGIN_PASSWORD;

    if (!configuredEmail || !configuredPassword) {
      throw new ApiError(500, "Admin login is not configured");
    }

    if (normalizeEmail(email) !== configuredEmail || password !== configuredPassword) {
      throw new ApiError(401, "Invalid admin credentials");
    }

    const user = await getOrCreateAdminUser(configuredEmail);
    const session = await createAuthSession(user);

    return res.status(200).json(new ApiResponse("Admin login successful", session));
  } catch (error: any) {
    console.error("loginAdminWithPassword error:", error);

    return res.status(error?.statusCode || 500).json({
      success: false,
      message: error?.message || "Admin login failed",
    });
  }
};

// -------------------- SEND OTP --------------------
/**
 * POST /api/auth/send-otp
 * body: { email, purpose, name?, role?, phone? }
 */
export const sendOtp = async (req: Request, res: Response) => {
  try {
    const { email, purpose, name, role, phone } = req.body as {
      email?: string;
      purpose?: OtpPurpose;
      name?: string;
      role?: UserRole;
      phone?: string;
    };

    if (!email) {
      throw new ApiError(400, "Email is required");
    }

    if (!purpose || !Object.values(OTP_PURPOSE).includes(purpose)) {
      throw new ApiError(400, "Valid OTP purpose is required");
    }

    const normalizedEmail = normalizeEmail(email);
    const normalizedPhone = normalizePhone(phone);

    const existingUserByEmail = await UserModel.findOne({ email: normalizedEmail });

    if (purpose === OTP_PURPOSE.SIGNUP) {
      if (!name || !name.trim()) {
        throw new ApiError(400, "Name is required for signup");
      }

      if (role && !Object.values(ROLES).includes(role)) {
        throw new ApiError(400, "Invalid role selected");
      }

      if (existingUserByEmail) {
        throw new ApiError(409, "Email already registered. Please login instead");
      }

      if (normalizedPhone) {
        const existingUserByPhone = await UserModel.findOne({ phone: normalizedPhone });
        if (existingUserByPhone) {
          throw new ApiError(409, "Phone number already registered");
        }
      }
    }

    if (purpose === OTP_PURPOSE.LOGIN) {
      if (!existingUserByEmail) {
        throw new ApiError(404, "User not found. Please signup first");
      }

      if (!existingUserByEmail.isActive) {
        throw new ApiError(403, "Your account is blocked");
      }
    }

    const otp = generateOtp(6);

    await OTPModel.deleteMany({
      email: normalizedEmail,
      purpose,
      isUsed: false,
    });

    await OTPModel.create({
      email: normalizedEmail,
      otp,
      purpose,
      expiresAt: getOtpExpiryDate(),
      isUsed: false,
    });

    await sendOtpEmail(normalizedEmail, otp, purpose);

    return res.status(200).json(
      new ApiResponse("OTP sent successfully", {
        email: normalizedEmail,
        purpose,
      })
    );
  } catch (error: any) {
    console.error("sendOtp error:", error);

    return res.status(error?.statusCode || 500).json({
      success: false,
      message: error?.message || "Failed to send OTP",
    });
  }
};

// -------------------- VERIFY OTP --------------------
/**
 * POST /api/auth/verify-otp
 * body: { email, otp, purpose, name?, role?, phone? }
 */
export const verifyOtp = async (req: Request, res: Response) => {
  try {
    const { email, otp, purpose, name, role, phone } = req.body as {
      email?: string;
      otp?: string;
      purpose?: OtpPurpose;
      name?: string;
      role?: UserRole;
      phone?: string;
    };

    if (!email || !otp || !purpose) {
      throw new ApiError(400, "Email, OTP, and purpose are required");
    }

    const normalizedEmail = normalizeEmail(email);
    const normalizedPhone = normalizePhone(phone);

    const otpDoc = await OTPModel.findOne({
      email: normalizedEmail,
      otp,
      purpose,
      isUsed: false,
    }).sort({ createdAt: -1 });

    if (!otpDoc) {
      throw new ApiError(400, "Invalid OTP");
    }

    if (otpDoc.expiresAt.getTime() < Date.now()) {
      throw new ApiError(400, "OTP has expired");
    }

    let user = await UserModel.findOne({ email: normalizedEmail });

    if (purpose === OTP_PURPOSE.SIGNUP) {
      if (user) {
        throw new ApiError(409, "User already exists. Please login instead");
      }

      if (!name || !name.trim()) {
        throw new ApiError(400, "Name is required for signup");
      }

      if (normalizedPhone) {
        const existingPhoneUser = await UserModel.findOne({ phone: normalizedPhone });
        if (existingPhoneUser) {
          throw new ApiError(409, "Phone number already registered");
        }
      }

      const safeRole: UserRole =
        role && Object.values(ROLES).includes(role) ? role : ROLES.CUSTOMER;

      user = await UserModel.create({
        name: name.trim(),
        email: normalizedEmail,
        phone: normalizedPhone,
        role: safeRole,
        isActive: true,
        isVerified: true,
        lastLoginAt: new Date(),
      });
    } else if (purpose === OTP_PURPOSE.LOGIN) {
      if (!user) {
        throw new ApiError(404, "User not found. Please signup first");
      }

      if (!user.isActive) {
        throw new ApiError(403, "Your account is blocked");
      }

      if (normalizedPhone && !user.phone) {
        const existingPhoneUser = await UserModel.findOne({
          phone: normalizedPhone,
          _id: { $ne: user._id },
        });

        if (existingPhoneUser) {
          throw new ApiError(409, "Phone number already used by another account");
        }

        user.phone = normalizedPhone;
      }

      user.lastLoginAt = new Date();
      user.isVerified = true;
      await user.save();
    } else {
      throw new ApiError(400, "Unsupported OTP purpose");
    }

    otpDoc.isUsed = true;
    await otpDoc.save();

    const session = await createAuthSession(user);

    return res.status(200).json(
      new ApiResponse("Authentication successful", session)
    );
  } catch (error: any) {
    console.error("verifyOtp error:", error);

    return res.status(error?.statusCode || 500).json({
      success: false,
      message: error?.message || "OTP verification failed",
    });
  }
};

// -------------------- REFRESH TOKEN --------------------
/**
 * POST /api/auth/refresh-token
 * body: { refreshToken }
 */
export const refreshAccessToken = async (req: Request, res: Response) => {
  try {
    const { refreshToken } = req.body as { refreshToken?: string };

    if (!refreshToken) {
      throw new ApiError(400, "Refresh token is required");
    }

    const decoded = verifyRefreshToken(refreshToken);

    const storedToken = await RefreshTokenModel.findOne({
      token: refreshToken,
      userId: decoded.userId,
      isRevoked: false,
    });

    if (!storedToken) {
      throw new ApiError(401, "Refresh token is invalid or revoked");
    }

    if (storedToken.expiresAt.getTime() < Date.now()) {
      throw new ApiError(401, "Refresh token has expired");
    }

    const user = await UserModel.findById(decoded.userId);

    if (!user) {
      throw new ApiError(404, "User not found");
    }

    if (!user.isActive) {
      throw new ApiError(403, "Your account is blocked");
    }

    const newAccessToken = signAccessToken({
      userId: String(user._id),
      role: user.role,
    });

    return res.status(200).json(
      new ApiResponse("Access token refreshed successfully", {
        accessToken: newAccessToken,
      })
    );
  } catch (error: any) {
    console.error("refreshAccessToken error:", error);

    return res.status(error?.statusCode || 500).json({
      success: false,
      message: error?.message || "Failed to refresh access token",
    });
  }
};

// -------------------- LOGOUT --------------------
/**
 * POST /api/auth/logout
 * body: { refreshToken? }
 */
export const logout = async (req: AuthRequest, res: Response) => {
  try {
    const { refreshToken } = req.body as { refreshToken?: string };

    if (!req.user) {
      throw new ApiError(401, "Unauthorized");
    }

    if (refreshToken) {
      await RefreshTokenModel.findOneAndUpdate(
        {
          token: refreshToken,
          userId: req.user.userId,
        },
        {
          isRevoked: true,
        }
      );
    }

    return res.status(200).json(new ApiResponse("Logged out successfully", null));
  } catch (error: any) {
    console.error("logout error:", error);

    return res.status(error?.statusCode || 500).json({
      success: false,
      message: error?.message || "Logout failed",
    });
  }
};

// -------------------- GET ME --------------------
/**
 * GET /api/auth/me
 */
export const getMe = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      throw new ApiError(401, "Unauthorized");
    }

    const user = await UserModel.findById(req.user.userId);

    if (!user) {
      throw new ApiError(404, "User not found");
    }

    if (!user.isActive) {
      throw new ApiError(403, "Your account is blocked");
    }

    return res.status(200).json(
      new ApiResponse("User fetched successfully", {
        user: serializeUser(user as any),
      })
    );
  } catch (error: any) {
    console.error("getMe error:", error);

    return res.status(error?.statusCode || 500).json({
      success: false,
      message: error?.message || "Failed to fetch user",
    });
  }
};

// -------------------- UPDATE PROFILE --------------------
/**
 * PUT /api/auth/update-profile
 * body: { name?, phone? }
 */
export const updateProfile = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      throw new ApiError(401, "Unauthorized");
    }

    const { name, phone } = req.body as {
      name?: string;
      phone?: string;
    };

    const normalizedPhone = normalizePhone(phone);

    const user = await UserModel.findById(req.user.userId);

    if (!user) {
      throw new ApiError(404, "User not found");
    }

    if (!user.isActive) {
      throw new ApiError(403, "Your account is blocked");
    }

    if (name !== undefined) {
      if (!name.trim()) {
        throw new ApiError(400, "Name cannot be empty");
      }
      user.name = name.trim();
    }

    if (phone !== undefined) {
      if (normalizedPhone) {
        const existingPhoneUser = await UserModel.findOne({
          phone: normalizedPhone,
          _id: { $ne: user._id },
        });

        if (existingPhoneUser) {
          throw new ApiError(409, "Phone number already used by another user");
        }

        user.phone = normalizedPhone;
      } else {
        user.phone = undefined;
      }
    }

    await user.save();

    return res.status(200).json(
      new ApiResponse("Profile updated successfully", {
        user: serializeUser(user as any),
      })
    );
  } catch (error: any) {
    console.error("updateProfile error:", error);

    return res.status(error?.statusCode || 500).json({
      success: false,
      message: error?.message || "Failed to update profile",
    });
  }
};

// -------------------- UPLOAD AVATAR --------------------
/**
 * POST /api/auth/upload-avatar
 * form-data: avatar
 */
export const uploadAvatar = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      throw new ApiError(401, "Unauthorized");
    }

    const user = await UserModel.findById(req.user.userId);

    if (!user) {
      throw new ApiError(404, "User not found");
    }

    if (!user.isActive) {
      throw new ApiError(403, "Your account is blocked");
    }

    const file = (req as any).file;

    if (!file) {
      throw new ApiError(400, "Avatar file is required");
    }

    const uploadResult = await cloudinary.uploader.upload(file.path, {
      folder: "shopora-eCommerce/users/avatars",
      resource_type: "image",
    });

    await fs.unlink(file.path).catch(() => {});

    if (user.avatar?.public_id) {
      await cloudinary.uploader.destroy(user.avatar.public_id);
    }

    user.avatar = {
      url: uploadResult.secure_url,
      public_id: uploadResult.public_id,
    };

    await user.save();

    return res.status(200).json(
      new ApiResponse("Avatar uploaded successfully", {
        user: serializeUser(user as any),
      })
    );
  } catch (error: any) {
    console.error("uploadAvatar error:", error);

    return res.status(error?.statusCode || 500).json({
      success: false,
      message: error?.message || "Failed to upload avatar",
    });
  }
};

// -------------------- DELETE AVATAR --------------------
/**
 * DELETE /api/auth/delete-avatar
 */
export const deleteAvatar = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      throw new ApiError(401, "Unauthorized");
    }

    const user = await UserModel.findById(req.user.userId);

    if (!user) {
      throw new ApiError(404, "User not found");
    }

    if (!user.isActive) {
      throw new ApiError(403, "Your account is blocked");
    }

    if (!user.avatar?.public_id) {
      throw new ApiError(400, "No avatar found to delete");
    }

    await cloudinary.uploader.destroy(user.avatar.public_id);

    user.avatar = undefined;
    await user.save();

    return res.status(200).json(
      new ApiResponse("Avatar deleted successfully", {
        user: serializeUser(user as any),
      })
    );
  } catch (error: any) {
    console.error("deleteAvatar error:", error);

    return res.status(error?.statusCode || 500).json({
      success: false,
      message: error?.message || "Failed to delete avatar",
    });
  }
};

// -------------------- DELETE ACCOUNT --------------------
/**
 * DELETE /api/auth/delete-account
 */
export const deleteMyAccount = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      throw new ApiError(401, "Unauthorized");
    }

    const user = await UserModel.findById(req.user.userId);

    if (!user) {
      throw new ApiError(404, "User not found");
    }

    if (user.avatar?.public_id) {
      await cloudinary.uploader.destroy(user.avatar.public_id);
    }

    await RefreshTokenModel.deleteMany({ userId: user._id });
    await OTPModel.deleteMany({ email: user.email });
    await UserModel.findByIdAndDelete(user._id);

    return res
      .status(200)
      .json(new ApiResponse("User account deleted successfully", null));
  } catch (error: any) {
    console.error("deleteMyAccount error:", error);

    return res.status(error?.statusCode || 500).json({
      success: false,
      message: error?.message || "Failed to delete account",
    });
  }
};
