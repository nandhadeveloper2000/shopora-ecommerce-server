import { Schema, model, Document } from "mongoose";

export interface IOTP extends Document {
  email: string;
  otp: string;
  purpose: "LOGIN" | "SIGNUP" | "RESET_PASSWORD";
  expiresAt: Date;
  isUsed: boolean;
}

const otpSchema = new Schema<IOTP>(
  {
    email: { type: String, required: true, lowercase: true, trim: true },
    otp: { type: String, required: true },
    purpose: {
      type: String,
      enum: ["LOGIN", "SIGNUP", "RESET_PASSWORD"],
      required: true,
    },
    expiresAt: { type: Date, required: true },
    isUsed: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const OTPModel = model<IOTP>("OTP", otpSchema);