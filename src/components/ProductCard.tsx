import Link from "next/link";
import { PetImage } from "./PetImage";
import { Price } from "./Price";
import { AddToCartButton } from "./AddToCartButton";

export type ProductCardData = {
  id: string;
  name: string;
  slug: string;
  priceCents: number;
  promoPriceCents: number | null;
  stock: number;
  images: { url: string; alt: string }[];
  category?: { name: string } | null;
};

export function ProductCard({ product }: { product: ProductCardData }) {
  const img = product.images[0];
  return (
    <article className="card group flex flex-col overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:shadow-soft">
      <Link href={`/produtos/${product.slug}`} className="relative block aspect-square overflow-hidden bg-pink-50">
        <PetImage src={img?.url} alt={img?.alt ?? product.name} className="transition-transform duration-500 group-hover:scale-105" />
        {product.promoPriceCents != null && <span className="badge absolute left-3 top-3 bg-pink text-ink shadow">Promoção</span>}
        {product.stock > 0 && product.stock <= 3 && <span className="badge absolute right-3 top-3 bg-white text-ink shadow">Últimas unidades</span>}
      </Link>
      <div className="flex flex-1 flex-col gap-2 p-4">
        {product.category && <span className="text-xs font-bold uppercase tracking-wide text-brand-700">{product.category.name}</span>}
        <h3 className="font-display text-lg font-semibold leading-snug">
          <Link href={`/produtos/${product.slug}`} className="hover:text-brand-700">
            {product.name}
          </Link>
        </h3>
        <div className="mt-auto space-y-3 pt-2">
          <Price priceCents={product.priceCents} promoPriceCents={product.promoPriceCents} />
          <AddToCartButton productId={product.id} stock={product.stock} compact />
        </div>
      </div>
    </article>
  );
}
