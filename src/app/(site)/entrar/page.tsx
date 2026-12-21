import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthCard } from "@/components/auth/AuthCard";
import { LoginForm } from "@/components/auth/AuthForms";
import { currentUser } from "@/server/auth/current";

export const metadata: Metadata = { title: "Entrar", robots: { index: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  if (await currentUser()) redirect("/conta");
  return (
    <AuthCard title="Que bom te ver!" subtitle="Entre para acompanhar pedidos e agendamentos.">
      <LoginForm next={next} />
    </AuthCard>
  );
}
