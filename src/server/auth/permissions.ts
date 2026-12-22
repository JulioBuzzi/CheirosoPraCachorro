import type { Role } from "@prisma/client";
import { forbidden, unauthorized } from "@/lib/errors";

/**
 * Permissões por função. O ADMIN tem todas; o STAFF (funcionário) recebe
 * apenas as operacionais. Configurações críticas, cupons, frete, pagamentos
 * e gestão de usuários internos ficam restritos ao ADMIN.
 */
export const PERMISSIONS = {
  "dashboard:view": ["ADMIN", "STAFF"],
  "products:write": ["ADMIN", "STAFF"],
  "stock:write": ["ADMIN", "STAFF"],
  "categories:write": ["ADMIN", "STAFF"],
  "services:write": ["ADMIN", "STAFF"],
  "orders:view": ["ADMIN", "STAFF"],
  "orders:write": ["ADMIN", "STAFF"],
  "appointments:view": ["ADMIN", "STAFF"],
  "appointments:write": ["ADMIN", "STAFF"],
  "schedule:write": ["ADMIN", "STAFF"],
  "customers:view": ["ADMIN", "STAFF"],
  "testimonials:write": ["ADMIN", "STAFF"],
  "uploads:write": ["ADMIN", "STAFF"],
  "products:delete": ["ADMIN"],
  "prices:write": ["ADMIN"],
  "coupons:write": ["ADMIN"],
  "shipping:write": ["ADMIN"],
  "payments:view": ["ADMIN"],
  "settings:write": ["ADMIN"],
  "users:manage": ["ADMIN"],
  "audit:view": ["ADMIN"],
} as const satisfies Record<string, readonly Role[]>;

export type Permission = keyof typeof PERMISSIONS;

export function can(role: Role | null | undefined, permission: Permission): boolean {
  if (!role) return false;
  return (PERMISSIONS[permission] as readonly Role[]).includes(role);
}

export function isStaffRole(role: Role | null | undefined) {
  return role === "ADMIN" || role === "STAFF";
}

export function assertCan(user: { role: Role } | null | undefined, permission: Permission) {
  if (!user) throw unauthorized();
  if (!can(user.role, permission)) throw forbidden();
}
