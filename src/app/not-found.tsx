import Link from "next/link";
import { LogoMark } from "@/components/Logo";

export default function NotFound() {
  return (
    <main id="conteudo" className="paw-bg flex min-h-screen flex-col items-center justify-center gap-4 bg-pink-50 px-4 text-center">
      <LogoMark className="h-24 w-24 animate-float" />
      <h1 className="text-4xl font-bold">Ops! Esse caminho sumiu 🐾</h1>
      <p className="max-w-md text-ink-soft">Parece que algum doguinho enterrou esta página. Que tal voltar para o início?</p>
      <div className="flex gap-3">
        <Link href="/" className="btn-primary">Página inicial</Link>
        <Link href="/produtos" className="btn-outline">Ver a loja</Link>
      </div>
    </main>
  );
}
