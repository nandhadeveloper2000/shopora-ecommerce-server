export const ROLES = {
  ADMIN: "ADMIN",
  SELLER: "SELLER",
  CUSTOMER: "CUSTOMER",
} as const;

export type UserRole = typeof ROLES[keyof typeof ROLES];