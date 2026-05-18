// src/utils/jwt.ts
import jwt, { Secret, SignOptions } from "jsonwebtoken";
import { env } from "../config/env";
import { AccessTokenPayload, RefreshTokenPayload } from "../types/auth.types";

export function signAccessToken(payload: AccessTokenPayload): string {
  return jwt.sign(
    payload,
    env.JWT_ACCESS_SECRET as Secret,
    {
      expiresIn: env.ACCESS_TOKEN_EXPIRES,
    } as SignOptions
  );
}

export function signRefreshToken(payload: RefreshTokenPayload): string {
  return jwt.sign(
    payload,
    env.JWT_REFRESH_SECRET as Secret,
    {
      expiresIn: env.REFRESH_TOKEN_EXPIRES,
    } as SignOptions
  );
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  return jwt.verify(token, env.JWT_ACCESS_SECRET as Secret) as AccessTokenPayload;
}

export function verifyRefreshToken(token: string): RefreshTokenPayload {
  return jwt.verify(token, env.JWT_REFRESH_SECRET as Secret) as RefreshTokenPayload;
}