import type { Metadata } from "next";
import { pageRequireStaff } from "@/server/auth/current";
import { AdminShell } from "@/components/admin/AdminShell";

export const metadata: Metadata = { title: "Painel", robots: { index: false, follow: false } };

/** Toda a área /admin exige funcionário ou administrador (verificado no servidor). */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await pageRequireStaff("/admin");
  return <AdminShell role={user.role} name={user.name}>{children}</AdminShell>;
}
