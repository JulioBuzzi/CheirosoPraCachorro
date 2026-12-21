import type { Metadata } from "next";
import { PaymentReturn } from "@/components/orders/PaymentReturn";

export const metadata: Metadata = { title: "Pagamento", robots: { index: false } };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  return <PaymentReturn variant="recusado" searchParams={await searchParams} />;
}
