import Link from "next/link";
import { Logo } from "./Logo";
import { Paw } from "./Paw";
import type { Settings } from "@/server/settings";
import { whatsappLink } from "./whatsapp";

export function Footer({ settings, categories }: { settings: Settings; categories: { name: string; slug: string }[] }) {
  const phone = settings.whatsappNumber;
  return (
    <footer id="contato" className="mt-24 bg-pink-50">
      <div className="paw-bg">
        <div className="container-page grid gap-10 py-14 md:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-4">
            <Logo />
            <p className="text-ink-soft">Produtos especiais e cuidados cheios de amor para o seu melhor amigo.</p>
            {settings.instagramUrl && (
              <a href={settings.instagramUrl} target="_blank" rel="noopener noreferrer" className="link">
                Siga no Instagram
              </a>
            )}
          </div>
          <div>
            <h2 className="mb-3 font-display text-lg font-bold">Loja</h2>
            <ul className="space-y-2">
              {categories.slice(0, 6).map((c) => (
                <li key={c.slug}>
                  <Link href={`/produtos?categoria=${c.slug}`} className="text-ink-soft hover:text-brand-700">
                    {c.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="mb-3 font-display text-lg font-bold">Atendimento</h2>
            <ul className="space-y-2 text-ink-soft">
              <li><Link href="/servicos" className="hover:text-brand-700">Banho & Tosa</Link></li>
              <li><Link href="/agendar" className="hover:text-brand-700">Agendar horário</Link></li>
              <li><Link href="/conta/pedidos" className="hover:text-brand-700">Meus pedidos</Link></li>
              <li><Link href="/conta/agendamentos" className="hover:text-brand-700">Meus agendamentos</Link></li>
            </ul>
          </div>
          <div>
            <h2 className="mb-3 font-display text-lg font-bold">Contato</h2>
            <ul className="space-y-2 text-ink-soft">
              {phone && (
                <li>
                  <a className="link" href={whatsappLink(phone, "Olá! Vim pelo site do Cheiroso pra Cachorro.")} target="_blank" rel="noopener noreferrer">
                    WhatsApp: +{phone.slice(0, 2)} ({phone.slice(2, 4)}) {phone.slice(4, -4)}-{phone.slice(-4)}
                  </a>
                </li>
              )}
              {settings.contactEmail && <li>{settings.contactEmail}</li>}
              {settings.storeAddress && <li>{settings.storeAddress}</li>}
              {settings.storeHoursText && <li>{settings.storeHoursText}</li>}
            </ul>
          </div>
        </div>
      </div>
      <div className="border-t border-pink/30">
        <div className="container-page flex flex-col items-center justify-between gap-2 py-5 text-sm text-ink-soft md:flex-row">
          <p>© {new Date().getFullYear()} {settings.storeName}. Todos os direitos reservados.</p>
          <p className="flex items-center gap-1">
            Feito com <Paw className="h-4 w-4 text-pink" /> para pets e tutores
          </p>
        </div>
      </div>
    </footer>
  );
}
