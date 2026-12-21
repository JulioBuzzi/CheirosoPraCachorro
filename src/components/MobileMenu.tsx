"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { CloseIcon, MenuIcon } from "./icons";

export function MobileMenu({ nav, userName, isStaff }: { nav: { href: string; label: string }[]; userName: string | null; isStaff: boolean }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  useEffect(() => setOpen(false), [pathname]);
  return (
    <div className="lg:hidden">
      <button type="button" className="rounded-full p-2 hover:bg-brand-50" aria-label="Abrir menu" aria-expanded={open} onClick={() => setOpen(true)}>
        <MenuIcon />
      </button>
      {open && (
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 bg-ink/40" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-80 max-w-[85vw] animate-pop flex-col gap-2 bg-white p-6 shadow-xl">
            <button type="button" className="self-end rounded-full p-2 hover:bg-brand-50" aria-label="Fechar menu" onClick={() => setOpen(false)}>
              <CloseIcon />
            </button>
            <form action="/produtos" role="search" className="mb-2">
              <input name="q" type="search" placeholder="Buscar produtos..." className="input rounded-full" aria-label="Buscar produtos" />
            </form>
            {nav.map((n) => (
              <Link key={n.href} href={n.href} className="rounded-2xl px-4 py-3 text-lg font-bold hover:bg-brand-50">
                {n.label}
              </Link>
            ))}
            <hr className="my-2 border-brand-100" />
            <Link href={userName ? "/conta" : "/entrar"} className="rounded-2xl px-4 py-3 font-semibold hover:bg-brand-50">
              {userName ? "Minha conta" : "Entrar / Criar conta"}
            </Link>
            <Link href="/carrinho" className="rounded-2xl px-4 py-3 font-semibold hover:bg-brand-50">
              Carrinho
            </Link>
            {isStaff && (
              <Link href="/admin" className="rounded-2xl px-4 py-3 font-semibold hover:bg-brand-50">
                Painel administrativo
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
