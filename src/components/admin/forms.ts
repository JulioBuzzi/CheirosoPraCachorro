import type { Field } from "./EntityForm";

export const PET_SIZE_OPTIONS = [
  { value: "MINI", label: "Mini" },
  { value: "PEQUENO", label: "Pequeno" },
  { value: "MEDIO", label: "Médio" },
  { value: "GRANDE", label: "Grande" },
  { value: "GIGANTE", label: "Gigante" },
];

export function productFields(categories: { id: string; name: string }[], opts: { isNew: boolean; canEditPrices: boolean }): Field[] {
  return [
    { name: "name", label: "Nome", type: "text", required: true, span: 2 },
    { name: "description", label: "Descrição", type: "textarea", required: true },
    { name: "categoryId", label: "Categoria", type: "select", options: categories.map((c) => ({ value: c.id, label: c.name })) },
    { name: "sku", label: "SKU", type: "text", required: true, help: "Código único do produto" },
    { name: "priceCents", label: "Preço", type: "money", required: true, disabled: !opts.isNew && !opts.canEditPrices, help: !opts.canEditPrices && !opts.isNew ? "Somente administradores alteram preços" : undefined },
    { name: "promoPriceCents", label: "Preço promocional", type: "money", nullable: true, disabled: !opts.canEditPrices, help: "Deixe em branco para sem promoção" },
    ...(opts.isNew ? [{ name: "stock", label: "Estoque inicial", type: "int" } as Field] : []),
    { name: "slug", label: "Endereço (slug)", type: "text", help: "Gerado a partir do nome se vazio" },
    { name: "weightGrams", label: "Peso (g)", type: "int", nullable: true },
    { name: "lengthCm", label: "Comprimento (cm)", type: "int", nullable: true },
    { name: "widthCm", label: "Largura (cm)", type: "int", nullable: true },
    { name: "heightCm", label: "Altura (cm)", type: "int", nullable: true },
    { name: "active", label: "Ativo (visível na loja)", type: "bool" },
    { name: "featured", label: "Destaque na página inicial", type: "bool" },
    { name: "images", label: "Imagens", type: "images", max: 8 },
  ];
}

export const serviceFields = (canEditPrices: boolean): Field[] => [
  { name: "name", label: "Nome", type: "text", required: true },
  { name: "slug", label: "Endereço (slug)", type: "text" },
  { name: "description", label: "Descrição", type: "textarea", required: true },
  { name: "priceCents", label: "Preço", type: "money", disabled: !canEditPrices, help: canEditPrices ? undefined : "Somente administradores alteram preços" },
  { name: "priceNote", label: "Observação do preço", type: "text", placeholder: "a partir de" },
  { name: "durationMinutes", label: "Duração estimada (min)", type: "int" },
  { name: "sortOrder", label: "Ordem de exibição", type: "int" },
  { name: "sizes", label: "Portes atendidos", type: "multi", options: PET_SIZE_OPTIONS },
  { name: "imageUrl", label: "Imagem", type: "image", span: 2 },
  { name: "active", label: "Ativo", type: "bool" },
];
