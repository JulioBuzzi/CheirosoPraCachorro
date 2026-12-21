import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { effectivePrice, getProductBySlug, relatedProducts } from "@/server/catalog";
import { getSettings } from "@/server/settings";
import { PetImage } from "@/components/PetImage";
import { Price } from "@/components/Price";
import { AddToCartButton } from "@/components/AddToCartButton";
import { ProductCard } from "@/components/ProductCard";
import { WhatsAppLink } from "@/components/whatsapp";
import { formatBRL } from "@/lib/money";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const p = await getProductBySlug((await params).slug);
  if (!p) return { title: "Produto não encontrado" };
  const desc = p.description.slice(0, 160);
  return {
    title: p.name,
    description: desc,
    alternates: { canonical: `/produtos/${p.slug}` },
    openGraph: { title: p.name, description: desc, type: "website", images: p.images[0] && !p.images[0].url.endsWith(".svg") ? [{ url: p.images[0].url }] : undefined },
  };
}

export default async function ProductPage({ params }: { params: Params }) {
  const product = await getProductBySlug((await params).slug);
  if (!product) notFound();
  const [related, settings] = await Promise.all([relatedProducts(product.id, product.categoryId), getSettings()]);
  const price = effectivePrice(product);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description,
    sku: product.sku,
    category: product.category.name,
    offers: {
      "@type": "Offer",
      priceCurrency: "BRL",
      price: (price / 100).toFixed(2),
      availability: product.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      url: `${process.env.APP_URL ?? ""}/produtos/${product.slug}`,
    },
  };
  const main = product.images[0];

  return (
    <div className="container-page py-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <nav aria-label="Trilha" className="mb-6 text-sm text-ink-soft">
        <Link href="/" className="hover:text-brand-700">Início</Link> / <Link href="/produtos" className="hover:text-brand-700">Loja</Link> /{" "}
        <Link href={`/produtos?categoria=${product.category.slug}`} className="hover:text-brand-700">{product.category.name}</Link>
      </nav>
      <div className="grid gap-10 md:grid-cols-2">
        <div className="space-y-3">
          <div className="card relative aspect-square overflow-hidden bg-pink-50">
            <PetImage src={main?.url} alt={main?.alt ?? product.name} priority sizes="(max-width: 768px) 100vw, 50vw" />
          </div>
          {product.images.length > 1 && (
            <div className="grid grid-cols-4 gap-3">
              {product.images.slice(1).map((img) => (
                <div key={img.id} className="card relative aspect-square overflow-hidden">
                  <PetImage src={img.url} alt={img.alt} sizes="25vw" />
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="space-y-5">
          <span className="badge bg-brand-50 text-brand-700">{product.category.name}</span>
          <h1 className="text-3xl font-bold md:text-4xl">{product.name}</h1>
          <Price priceCents={product.priceCents} promoPriceCents={product.promoPriceCents} size="lg" />
          <p className="text-sm text-ink-soft">
            {product.stock > 0 ? (product.stock <= 5 ? `Apenas ${product.stock} em estoque` : "Em estoque") : "Produto esgotado no momento"}
            {" • "}SKU {product.sku}
          </p>
          <AddToCartButton productId={product.id} stock={product.stock} withQuantity />
          <WhatsAppLink number={settings.whatsappNumber} message={`Olá! Tenho uma dúvida sobre o produto "${product.name}" (${formatBRL(price)}).`}>
            Tirar dúvida no WhatsApp
          </WhatsAppLink>
          <div className="card space-y-3 p-6">
            <h2 className="font-display text-xl font-bold">Descrição</h2>
            <div className="whitespace-pre-line text-ink-soft">{product.description}</div>
            {(product.weightGrams || product.lengthCm) && (
              <dl className="grid grid-cols-2 gap-2 pt-2 text-sm">
                {product.weightGrams && (<><dt className="font-bold">Peso</dt><dd>{product.weightGrams >= 1000 ? `${(product.weightGrams / 1000).toLocaleString("pt-BR")} kg` : `${product.weightGrams} g`}</dd></>)}
                {product.lengthCm && product.widthCm && product.heightCm && (<><dt className="font-bold">Dimensões</dt><dd>{product.lengthCm} × {product.widthCm} × {product.heightCm} cm</dd></>)}
              </dl>
            )}
          </div>
        </div>
      </div>
      {related.length > 0 && (
        <section className="mt-16">
          <h2 className="section-title mb-6">Você também pode gostar</h2>
          <div className="grid grid-cols-2 gap-4 md:gap-6 lg:grid-cols-4">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
