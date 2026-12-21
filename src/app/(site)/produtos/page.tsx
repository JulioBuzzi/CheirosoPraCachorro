import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { listProducts, SORTS } from "@/server/catalog";
import { ProductCard } from "@/components/ProductCard";

type SP = Promise<Record<string, string | string[] | undefined>>;

function flat(sp: Record<string, string | string[] | undefined>) {
  const out: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(sp)) out[k] = Array.isArray(v) ? v[0] : v;
  return out;
}

export async function generateMetadata({ searchParams }: { searchParams: SP }): Promise<Metadata> {
  const sp = flat(await searchParams);
  const cat = sp.categoria ? await prisma.category.findUnique({ where: { slug: sp.categoria } }) : null;
  const title = cat ? `${cat.name} para pets` : sp.q ? `Busca: ${sp.q}` : "Loja — produtos para pets";
  return {
    title,
    description: cat?.description ?? "Rações, petiscos, brinquedos, higiene, acessórios, roupinhas e camas para o seu pet.",
    alternates: { canonical: cat ? `/produtos?categoria=${cat.slug}` : "/produtos" },
    robots: sp.q || sp.ordem || sp.min || sp.max || sp.pagina ? { index: false, follow: true } : undefined,
  };
}

export default async function ProductsPage({ searchParams }: { searchParams: SP }) {
  const sp = flat(await searchParams);
  const [result, categories] = await Promise.all([
    listProducts(sp),
    prisma.category.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
  ]);
  const { items, total, page, pages, query } = result;
  const current = categories.find((c) => c.slug === query.categoria);
  const qs = (over: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const merged = { ...sp, ...over };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `/produtos?${s}` : "/produtos";
  };

  return (
    <div className="container-page py-10">
      <nav aria-label="Trilha" className="mb-4 text-sm text-ink-soft">
        <Link href="/" className="hover:text-brand-700">Início</Link> / <Link href="/produtos" className="hover:text-brand-700">Loja</Link>
        {current && <> / <span className="text-ink">{current.name}</span></>}
      </nav>
      <h1 className="section-title">{current ? current.name : query.q ? `Resultados para “${query.q}”` : "Loja Cheiroso"}</h1>
      <p className="mt-2 text-ink-soft">{total} {total === 1 ? "produto encontrado" : "produtos encontrados"}</p>

      <div className="mt-8 grid gap-8 lg:grid-cols-[260px_1fr]">
        <aside className="space-y-6">
          <form action="/produtos" className="card space-y-4 p-5" aria-label="Filtros">
            {query.categoria && <input type="hidden" name="categoria" value={query.categoria} />}
            <div>
              <label htmlFor="q" className="label">Buscar</label>
              <input id="q" name="q" defaultValue={query.q ?? ""} className="input" placeholder="Nome do produto" maxLength={80} />
            </div>
            <div>
              <span className="label">Faixa de preço (R$)</span>
              <div className="flex gap-2">
                <input name="min" type="number" min={0} step="1" defaultValue={query.min ?? ""} className="input" placeholder="Mín." aria-label="Preço mínimo" />
                <input name="max" type="number" min={0} step="1" defaultValue={query.max ?? ""} className="input" placeholder="Máx." aria-label="Preço máximo" />
              </div>
            </div>
            <label className="flex items-center gap-2 font-semibold">
              <input type="checkbox" name="promo" value="1" defaultChecked={!!query.promo} className="h-5 w-5 accent-pink-600" /> Só promoções
            </label>
            <div>
              <label htmlFor="ordem" className="label">Ordenar por</label>
              <select id="ordem" name="ordem" defaultValue={query.ordem ?? "relevancia"} className="input">
                {Object.entries(SORTS).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
            </div>
            <button className="btn-secondary w-full">Aplicar filtros</button>
            {(query.q || query.min != null || query.max != null || query.promo) && (
              <Link href={query.categoria ? `/produtos?categoria=${query.categoria}` : "/produtos"} className="link block text-center text-sm">
                Limpar filtros
              </Link>
            )}
          </form>
          <nav className="card p-5" aria-label="Categorias">
            <h2 className="mb-3 font-display text-lg font-bold">Categorias</h2>
            <ul className="space-y-1">
              <li>
                <Link href={qs({ categoria: undefined, pagina: undefined })} className={`block rounded-xl px-3 py-2 ${!query.categoria ? "bg-brand-50 font-bold text-brand-700" : "hover:bg-brand-50"}`}>
                  Todas
                </Link>
              </li>
              {categories.map((c) => (
                <li key={c.id}>
                  <Link
                    href={qs({ categoria: c.slug, pagina: undefined })}
                    className={`block rounded-xl px-3 py-2 ${query.categoria === c.slug ? "bg-brand-50 font-bold text-brand-700" : "hover:bg-brand-50"}`}
                    aria-current={query.categoria === c.slug ? "page" : undefined}
                  >
                    <span aria-hidden="true">{c.icon}</span> {c.name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </aside>

        <section aria-label="Produtos">
          {items.length === 0 ? (
            <div className="card p-10 text-center">
              <p className="text-5xl" aria-hidden="true">🐶</p>
              <p className="mt-3 font-display text-xl font-bold">Nenhum produto encontrado</p>
              <p className="mt-1 text-ink-soft">Tente outros termos ou limpe os filtros.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 md:gap-6 xl:grid-cols-3">
              {items.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          )}
          {pages > 1 && (
            <nav className="mt-10 flex flex-wrap justify-center gap-2" aria-label="Paginação">
              {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
                <Link
                  key={n}
                  href={qs({ pagina: n === 1 ? undefined : String(n) })}
                  aria-current={n === page ? "page" : undefined}
                  className={`flex h-11 w-11 items-center justify-center rounded-full font-bold ${n === page ? "bg-pink text-ink" : "bg-white ring-1 ring-brand-100 hover:bg-brand-50"}`}
                >
                  {n}
                </Link>
              ))}
            </nav>
          )}
        </section>
      </div>
    </div>
  );
}
