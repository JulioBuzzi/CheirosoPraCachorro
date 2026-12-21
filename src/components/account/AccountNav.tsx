import Link from "next/link";
import { LogoutButton } from "./AccountActions";

export function AccountNav({ active }: { active: "dados" | "pedidos" | "agendamentos" }) {
  const items = [
    { key: "dados", href: "/conta", label: "Meus dados" },
    { key: "pedidos", href: "/conta/pedidos", label: "Meus pedidos" },
    { key: "agendamentos", href: "/conta/agendamentos", label: "Meus agendamentos" },
  ] as const;
  return (
    <nav className="card flex flex-row flex-wrap gap-1 p-3 lg:flex-col" aria-label="Minha conta">
      {items.map((i) => (
        <Link key={i.key} href={i.href} aria-current={active === i.key ? "page" : undefined} className={`rounded-2xl px-4 py-2.5 font-semibold ${active === i.key ? "bg-pink-50 text-pink-700" : "hover:bg-brand-50"}`}>
          {i.label}
        </Link>
      ))}
      <LogoutButton />
    </nav>
  );
}

export function AccountShell({ active, title, children }: { active: "dados" | "pedidos" | "agendamentos"; title: string; children: React.ReactNode }) {
  return (
    <div className="container-page py-10">
      <h1 className="section-title mb-8">{title}</h1>
      <div className="grid gap-8 lg:grid-cols-[240px_1fr]">
        <aside>
          <AccountNav active={active} />
        </aside>
        <div>{children}</div>
      </div>
    </div>
  );
}
