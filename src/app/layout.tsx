import type { Metadata, Viewport } from "next";
import { Fredoka, Nunito } from "next/font/google";
import { ToastProvider } from "@/components/Toast";
import "./globals.css";

const display = Fredoka({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-display-face", display: "swap" });
const body = Nunito({ subsets: ["latin"], weight: ["400", "600", "700", "800"], variable: "--font-body", display: "swap" });

const siteUrl = process.env.APP_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "Cheiroso pra Cachorro — Pet shop, banho e tosa", template: "%s | Cheiroso pra Cachorro" },
  description:
    "Seu pet merece todo carinho do mundo! Produtos especiais, banho e tosa com hora marcada e atendimento pelo WhatsApp no Cheiroso pra Cachorro.",
  applicationName: "Cheiroso pra Cachorro",
  keywords: ["pet shop", "banho e tosa", "ração", "petiscos", "brinquedos para cachorro", "agendamento banho e tosa"],
  openGraph: {
    type: "website",
    locale: "pt_BR",
    siteName: "Cheiroso pra Cachorro",
    title: "Cheiroso pra Cachorro — Pet shop, banho e tosa",
    description: "Produtos especiais e cuidados cheios de amor para o seu melhor amigo.",
  },
  twitter: { card: "summary_large_image" },
  alternates: { canonical: "/" },
};

export const viewport: Viewport = { themeColor: "#65B9ED", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${display.variable} ${body.variable}`}>
      <body className="min-h-screen font-sans">
        <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-full focus:bg-white focus:px-4 focus:py-2 focus:shadow">
          Pular para o conteúdo
        </a>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
