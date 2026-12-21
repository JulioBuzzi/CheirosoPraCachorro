"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main id="conteudo" className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-4 text-center">
      <p className="text-6xl" aria-hidden="true">🐶</p>
      <h1 className="text-3xl font-bold">Algo deu errado por aqui</h1>
      <p className="text-ink-soft">Tente novamente em instantes. Se continuar, fale com a gente pelo WhatsApp.</p>
      <button className="btn-primary" onClick={reset}>Tentar novamente</button>
    </main>
  );
}
