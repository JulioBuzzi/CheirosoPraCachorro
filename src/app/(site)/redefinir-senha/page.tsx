import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/components/auth/AuthCard";
import { ResetForm } from "@/components/auth/AuthForms";

export const metadata: Metadata = { title: "Redefinir senha", robots: { index: false }, referrer: "no-referrer" };

export default async function ResetPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <AuthCard title="Nova senha">
      {token ? <ResetForm token={token} /> : <p className="text-center">Link inválido. <Link href="/recuperar-senha" className="link">Solicite outro</Link>.</p>}
    </AuthCard>
  );
}
