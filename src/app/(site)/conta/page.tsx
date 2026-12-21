import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { pageRequireUser } from "@/server/auth/current";
import { AccountShell } from "@/components/account/AccountNav";
import { PasswordForm, ProfileForm } from "@/components/account/AccountActions";

export const metadata: Metadata = { title: "Minha conta", robots: { index: false } };

export default async function AccountPage() {
  const session = await pageRequireUser("/conta");
  const u = await prisma.user.findUniqueOrThrow({ where: { id: session.id } });
  return (
    <AccountShell active="dados" title={`Olá, ${u.name.split(" ")[0]}! 🐾`}>
      <div className="space-y-6">
        <ProfileForm
          email={u.email}
          profile={{ name: u.name, phone: u.phone ?? "", cep: u.cep ?? "", street: u.street ?? "", number: u.number ?? "", complement: u.complement ?? "", district: u.district ?? "", city: u.city ?? "", state: u.state ?? "" }}
        />
        <PasswordForm />
      </div>
    </AccountShell>
  );
}
