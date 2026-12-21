import type { Metadata } from "next";
import { AuthCard } from "@/components/auth/AuthCard";
import { ForgotForm } from "@/components/auth/AuthForms";

export const metadata: Metadata = { title: "Recuperar senha", robots: { index: false } };

export default function ForgotPage() {
  return (
    <AuthCard title="Esqueceu a senha?" subtitle="Enviaremos um link para você criar uma nova.">
      <ForgotForm />
    </AuthCard>
  );
}
