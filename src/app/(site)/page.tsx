import Link from "next/link";
import { prisma } from "@/lib/db";
import { featuredProducts } from "@/server/catalog";
import { ProductCard } from "@/components/ProductCard";
import { ServiceCard } from "@/components/ServiceCard";
import { Stars } from "@/components/Stars";
import { Paw } from "@/components/Paw";
import { CalendarIcon, HeartIcon, ShieldIcon, TruckIcon } from "@/components/icons";
import { getSettings } from "@/server/settings";

export default async function HomePage() {
  const [products, categories, services, testimonials, settings] = await Promise.all([
    featuredProducts(8),
    prisma.category.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    prisma.service.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" }, take: 3 }),
    prisma.testimonial.findMany({ where: { active: true }, orderBy: { createdAt: "desc" }, take: 3 }),
    getSettings(),
  ]);
  const demoTestimonials = testimonials.some((t) => t.isDemo);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "PetStore",
    name: settings.storeName,
    url: process.env.APP_URL,
    ...(settings.storeAddress ? { address: settings.storeAddress } : {}),
    ...(settings.whatsappNumber ? { telephone: `+${settings.whatsappNumber}` } : {}),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />

      {/* Banner principal */}
      <section className="paw-bg relative overflow-hidden bg-gradient-to-br from-pink-50 via-white to-brand-50">
        <div className="container-page grid items-center gap-10 py-14 md:grid-cols-2 md:py-20">
          <div className="space-y-6">
            <span className="badge bg-white text-brand-700 shadow-sm ring-1 ring-brand-100">
              <Paw className="h-4 w-4 text-pink" /> Pet shop • Banho & Tosa
            </span>
            <h1 className="text-4xl font-bold leading-tight text-ink sm:text-5xl lg:text-6xl">
              Seu pet merece <span className="text-brand-600">todo carinho</span> do <span className="text-pink-700">mundo!</span>
            </h1>
            <p className="max-w-xl text-lg text-ink-soft">
              No Cheiroso pra Cachorro, seu melhor amigo encontra produtos especiais e cuidados cheios de amor.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link href="/produtos" className="btn-primary">Comprar produtos</Link>
              <Link href="/servicos" className="btn-secondary">Conhecer serviços</Link>
              <Link href="/agendar" className="btn-outline">
                <CalendarIcon className="h-5 w-5" /> Agendar atendimento
              </Link>
            </div>
          </div>
          <div className="relative mx-auto w-full max-w-lg">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/illustrations/hero-dog.svg" alt="Cachorro feliz e cheiroso tomando banho de espuma" className="w-full animate-float drop-shadow-xl" width={520} height={460} fetchPriority="high" />
          </div>
        </div>
      </section>

      {/* Apresentação da marca + diferenciais */}
      <section className="container-page py-16">
        <div className="mx-auto max-w-3xl text-center">
          <h2 className="section-title">Cuidado de verdade, do focinho ao rabinho</h2>
          <p className="mt-4 text-lg text-ink-soft">
            Somos um pet shop feito por quem ama animais. Selecionamos produtos com carinho e cuidamos do banho e da tosa do seu pet com
            calma, segurança e muito chamego.
          </p>
        </div>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: <HeartIcon />, title: "Atendimento carinhoso", text: "Respeitamos o tempo e o jeitinho de cada pet." },
            { icon: <CalendarIcon />, title: "Hora marcada", text: "Agende online e escolha o melhor horário." },
            { icon: <ShieldIcon />, title: "Compra segura", text: "Pagamento pelo Mercado Pago com Pix ou cartão." },
            { icon: <TruckIcon />, title: "Retire ou receba", text: "Retirada na loja ou entrega na sua região." },
          ].map((d) => (
            <div key={d.title} className="card flex flex-col items-center gap-3 p-6 text-center transition-transform hover:-translate-y-1">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">{d.icon}</span>
              <h3 className="font-display text-lg font-bold">{d.title}</h3>
              <p className="text-sm text-ink-soft">{d.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Categorias */}
      {categories.length > 0 && (
        <section className="bg-brand-50/60 py-16">
          <div className="container-page">
            <h2 className="section-title text-center">Compre por categoria</h2>
            <div className="mt-8 grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-9">
              {categories.map((c) => (
                <Link
                  key={c.id}
                  href={`/produtos?categoria=${c.slug}`}
                  className="group flex flex-col items-center gap-2 rounded-3xl bg-white p-4 text-center shadow-sm ring-1 ring-ink/5 transition-all hover:-translate-y-1 hover:ring-pink"
                >
                  <span className="text-3xl transition-transform group-hover:animate-wiggle" aria-hidden="true">{c.icon ?? "🐾"}</span>
                  <span className="text-sm font-bold">{c.name}</span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Produtos em destaque */}
      <section className="container-page py-16">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="section-title">Queridinhos da semana</h2>
            <p className="mt-2 text-ink-soft">Produtos que os pets (e os tutores) amam.</p>
          </div>
          <Link href="/produtos" className="link">Ver todos os produtos →</Link>
        </div>
        {products.length ? (
          <div className="grid grid-cols-2 gap-4 md:gap-6 lg:grid-cols-4">
            {products.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        ) : (
          <p className="card p-8 text-center text-ink-soft">Em breve, novidades por aqui! 🐶</p>
        )}
      </section>

      {/* Serviços */}
      {services.length > 0 && (
        <section className="bg-pink-50 py-16">
          <div className="container-page">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="section-title">Banho, tosa e muito chamego</h2>
                <p className="mt-2 text-ink-soft">Profissionais cuidadosos e produtos de qualidade.</p>
              </div>
              <Link href="/servicos" className="link">Ver todos os serviços →</Link>
            </div>
            <div className="grid gap-6 md:grid-cols-3">
              {services.map((s) => (
                <ServiceCard key={s.id} service={s} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Avaliações */}
      {testimonials.length > 0 && (
        <section className="container-page py-16">
          <h2 className="section-title text-center">Quem cheira, aprova!</h2>
          {demoTestimonials && (
            <p className="mx-auto mt-3 max-w-xl rounded-2xl bg-yellow-50 px-4 py-2 text-center text-sm text-yellow-900 ring-1 ring-yellow-200">
              Depoimentos ilustrativos de demonstração — substitua por avaliações reais no painel administrativo.
            </p>
          )}
          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {testimonials.map((t) => (
              <figure key={t.id} className="card relative flex flex-col gap-3 p-6">
                <Paw className="absolute right-5 top-5 h-8 w-8 text-pink/40" />
                <Stars rating={t.rating} />
                <blockquote className="text-ink">“{t.text}”</blockquote>
                <figcaption className="mt-auto text-sm font-bold text-brand-700">
                  {t.name}
                  {t.petName ? <span className="font-normal text-ink-soft"> — tutor(a) de {t.petName}</span> : null}
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}

      {/* Chamada para agendamento */}
      <section className="container-page">
        <div className="relative overflow-hidden rounded-[2.5rem] bg-gradient-to-r from-brand to-brand-600 p-8 text-ink md:p-14">
          <Paw className="absolute -right-6 -top-6 h-40 w-40 rotate-12 text-white/20" />
          <Paw className="absolute bottom-4 right-1/3 h-16 w-16 -rotate-12 text-white/20" />
          <div className="relative max-w-2xl space-y-4">
            <h2 className="font-display text-3xl font-bold md:text-4xl">Hora do banho? A gente cuida!</h2>
            <p className="text-lg font-semibold">Escolha o serviço, o dia e o horário em poucos cliques. Confirmamos tudo rapidinho.</p>
            <Link href="/agendar" className="btn bg-white text-brand-700 shadow-lg hover:-translate-y-0.5">
              <CalendarIcon className="h-5 w-5" /> Agendar agora
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
