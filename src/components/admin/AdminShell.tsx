import Link from "next/link";
import type { Role } from "@prisma/client";
import { can, type Permission } from "@/server/auth/permissions";
import { LogoMark } from "../Logo";
import { LogoutButton } from "../account/AccountActions";

const ITEMS: { href: string; label: string; icon: string; perm: Permission }[] = [
  { href: "/admin", label: "Dashboard", icon: "📊", perm: "dashboard:view" },
  { href: "/admin/pedidos", label: "Pedidos", icon: "📦", perm: "orders:view" },
  { href: "/admin/agendamentos", label: "Agendamentos", icon: "📅", perm: "appointments:view" },
  { href: "/admin/produtos", label: "Produtos e estoque", icon: "🦴", perm: "products:write" },
  { href: "/admin/categorias", label: "Categorias", icon: "🗂️", perm: "categories:write" },
  { href: "/admin/servicos", label: "Serviços", icon: "🛁", perm: "services:write" },
  { href: "/admin/horarios", label: "Horários", icon: "⏰", perm: "schedule:write" },
  { href: "/admin/clientes", label: "Clientes", icon: "🐶", perm: "customers:view" },
  { href: "/admin/depoimentos", label: "Depoimentos", icon: "⭐", perm: "testimonials:write" },
  { href: "/admin/cupons", label: "Cupons e promoções", icon: "🏷️", perm: "coupons:write" },
  { href: "/admin/frete", label: "Frete e entrega", icon: "🚚", perm: "shipping:write" },
  { href: "/admin/pagamentos", label: "Pagamentos", icon: "💳", perm: "payments:view" },
  { href: "/admin/usuarios", label: "Usuários internos", icon: "🔐", perm: "users:manage" },
  { href: "/admin/configuracoes", label: "Configurações", icon: "⚙️", perm: "settings:write" },
];

export function AdminShell({ role, name, children }: { role: Role; name: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-brand-50/50 lg:grid lg:grid-cols-[260px_1fr]">
      <aside className="border-b border-brand-100 bg-white p-4 lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto lg:border-b-0 lg:border-r">
        <Link href="/admin" className="mb-4 flex items-center gap-2">
          <LogoMark className="h-10 w-10" />
          <span className="font-display text-lg font-bold text-brand-700">Painel Cheiroso</span>
        </Link>
        <nav className="flex gap-1 overflow-x-auto lg:flex-col" aria-label="Administração">
          {ITEMS.filter((i) => can(role, i.perm)).map((i) => (
            <Link key={i.href} href={i.href} className="flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold hover:bg-brand-50">
              <span aria-hidden="true">{i.icon}</span> {i.label}
            </Link>
          ))}
        </nav>
        <div className="mt-6 hidden border-t border-brand-100 pt-4 text-sm lg:block">
          <p className="font-semibold">{name}</p>
          <p className="mb-2 text-ink-soft">{role === "ADMIN" ? "Administrador" : "Funcionário"}</p>
          <Link href="/" className="link block py-1">Ver loja</Link>
          <LogoutButton />
        </div>
      </aside>
      <main id="conteudo" className="min-w-0 p-4 md:p-8">{children}</main>
    </div>
  );
}

export function AdminTitle({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <h1 className="font-display text-3xl font-bold">{title}</h1>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

export function Table({ head, children, empty }: { head: string[]; children: React.ReactNode; empty?: boolean }) {
  return (
    <div className="card overflow-x-auto">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead className="bg-brand-50 text-xs uppercase tracking-wide text-ink-soft">
          <tr>{head.map((h) => <th key={h} scope="col" className="px-4 py-3">{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-brand-100">{children}</tbody>
      </table>
      {empty && <p className="p-6 text-center text-ink-soft">Nada por aqui ainda.</p>}
    </div>
  );
}
