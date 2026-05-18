export const OTP_PURPOSE = {
  LOGIN: "LOGIN",
  SIGNUP: "SIGNUP",
  RESET_PASSWORD: "RESET_PASSWORD",
} as const;

export type OtpPurpose = typeof OTP_PURPOSE[keyof typeof OTP_PURPOSE];