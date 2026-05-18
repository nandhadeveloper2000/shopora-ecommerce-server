import { UserRole } from "../constants/roles";

export interface AccessTokenPayload {
  userId: string;
  role: UserRole;
}

export interface RefreshTokenPayload {
  userId: string;
  role: UserRole;
  tokenId?: string;
}