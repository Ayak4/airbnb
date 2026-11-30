export const ACCOUNT_ROLE = {
  GUEST: "guest",
  HOST: "host",
  ADMIN: "admin",
} as const;

export type AccountRole = (typeof ACCOUNT_ROLE)[keyof typeof ACCOUNT_ROLE];

export function isHostRole(role?: string | null) {
  return role === ACCOUNT_ROLE.HOST;
}

export function isAdminRole(role?: string | null) {
  return role === ACCOUNT_ROLE.ADMIN;
}

export function accountRoleLabel(role?: string | null) {
  if (isHostRole(role)) return "Người cho thuê";
  if (isAdminRole(role)) return "Quản trị";
  return "Người thuê";
}

export function normalizeAccountRole(role?: string | null): AccountRole {
  if (role === ACCOUNT_ROLE.HOST || role === ACCOUNT_ROLE.ADMIN) {
    return role;
  }
  return ACCOUNT_ROLE.GUEST;
}
