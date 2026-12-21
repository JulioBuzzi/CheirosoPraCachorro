import Link from "next/link";
import { Logo } from "./Logo";
import { CartIcon, SearchIcon, UserIcon } from "./icons";
import { MobileMenu } from "./MobileMenu";

export const NAV = [
  { href: "/produtos", label: "Loja" },
  { href: "/servicos", label: "Banho & Tosa" },
  { href: "/agendar", label: "Agendar" },
  { href: "/#contato", label: "Contato" },
];

export function Header({ cartCount, userName, isStaff }: { cartCount: number; userName: string | null; isStaff: boolean }) {
  return (
    <header className="sticky top-0 z-40 border-b border-brand-100 bg-white/90 backdrop-blur">
      <div className="bg-brand-700 py-1.5 text-center text-xs font-semibold text-white sm:text-sm">
        🐾 Banho & tosa com hora marcada • Pagamento seguro via Mercado Pago (Pix e cartão)
      </div>
      <div className="container-page flex h-18 items-center gap-4 py-3">
        <MobileMenu nav={NAV} userName={userName} isStaff={isStaff} />
        <Logo />
        <nav className="ml-6 hidden items-center gap-1 lg:flex" aria-label="Principal">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="rounded-full px-4 py-2 font-semibold text-ink hover:bg-brand-50 hover:text-brand-700">
              {n.label}
            </Link>
          ))}
        </nav>
        <form action="/produtos" className="ml-auto hidden max-w-xs flex-1 md:block" role="search">
          <label className="relative block">
            <span className="sr-only">Buscar produtos</span>
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-soft" />
            <input name="q" type="search" placeholder="Buscar produtos..." className="input rounded-full py-2 pl-10" maxLength={80} />
          </label>
        </form>
        <div className="ml-auto flex items-center gap-1 md:ml-2">
          {isStaff && (
            <Link href="/admin" className="btn-ghost hidden text-sm sm:inline-flex">
              Painel
            </Link>
          )}
          <Link
            href={userName ? "/conta" : "/entrar"}
            className="flex items-center gap-2 rounded-full p-2.5 font-semibold hover:bg-brand-50"
            aria-label={userName ? `Minha conta (${userName})` : "Entrar ou criar conta"}
          >
            <UserIcon />
            <span className="hidden text-sm xl:inline">{userName ? `Olá, ${userName.split(" ")[0]}` : "Entrar"}</span>
          </Link>
          <Link href="/carrinho" className="relative rounded-full p-2.5 hover:bg-brand-50" aria-label={`Carrinho com ${cartCount} ${cartCount === 1 ? "item" : "itens"}`}>
            <CartIcon />
            {cartCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 animate-pop items-center justify-center rounded-full bg-pink px-1 text-xs font-bold text-ink">
                {cartCount > 99 ? "99+" : cartCount}
              </span>
            )}
          </Link>
        </div>
      </div>
    </header>
  );
}
