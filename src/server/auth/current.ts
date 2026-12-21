import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, SESSION_TTL_MS, getUserBySessionToken, type SessionUser } from "./session";
import { assertCan, can, isStaffRole, type Permission } from "./permissions";
import { unauthorized } from "@/lib/errors";
import { isProduction } from "@/lib/env";
import { cache } from "react";

/** Usuário logado (memoizado por requisição). */
export const currentUser = cache(async (): Promise<SessionUser | null> => {
  const store = await cookies();
  return getUserBySessionToken(store.get(SESSION_COOKIE)?.value);
});

export async function requireUser(): Promise<SessionUser> {
  const user = await currentUser();
  if (!user) throw unauthorized();
  return user;
}

export async function requirePermission(permission: Permission): Promise<SessionUser> {
  const user = await currentUser();
  assertCan(user, permission);
  return user!;
}

/** Para páginas: redireciona para login quando necessário. */
export async function pageRequireUser(next: string): Promise<SessionUser> {
  const user = await currentUser();
  if (!user) redirect(`/entrar?next=${encodeURIComponent(next)}`);
  return user;
}

export async function pageRequireStaff(next: string, permission?: Permission): Promise<SessionUser> {
  const user = await pageRequireUser(next);
  if (!isStaffRole(user.role)) redirect("/");
  if (permission && !can(user.role, permission)) redirect("/admin?negado=1");
  return user;
}

export function sessionCookieOptions(expires: Date) {
  return {
    httpOnly: true,
    secure: isProduction(),
    sameSite: "lax" as const,
    path: "/",
    expires,
  };
}

export async function setSessionCookie(token: string, expires: Date) {
  (await cookies()).set(SESSION_COOKIE, token, sessionCookieOptions(expires));
}

export async function clearSessionCookie() {
  (await cookies()).set(SESSION_COOKIE, "", { ...sessionCookieOptions(new Date(0)), maxAge: 0 });
}

export { SESSION_TTL_MS };
