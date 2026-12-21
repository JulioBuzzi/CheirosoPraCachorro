export type CartLine = {
  productId: string;
  name: string;
  slug: string;
  imageUrl: string | null;
  unitPriceCents: number;
  listPriceCents: number;
  quantity: number;
  totalCents: number;
  stock: number;
};

export type CartData = {
  lines: CartLine[];
  subtotalCents: number;
  discountCents: number;
  shippingCents: number;
  totalCents: number;
  coupon: { code: string; freeShipping: boolean } | null;
  couponError: string | null;
  shipping: { label: string; priceCents: number; estimatedDays: string | null } | null;
  shippingError: string | null;
  problems: string[];
  count: number;
};
