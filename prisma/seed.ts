/**
 * Dados iniciais DEMONSTRATIVOS. Preços, estoques, serviços, horários e depoimentos
 * devem ser revisados pelo proprietário no painel administrativo.
 * Idempotente: pode ser executado mais de uma vez.
 * Não cria usuários administradores (use `npm run admin:create`).
 */
import "../scripts/load-env";
import { PrismaClient, type PetSize } from "@prisma/client";

const prisma = new PrismaClient();

const categories = [
  { slug: "racoes", name: "Rações", icon: "🍖", description: "Rações secas e úmidas para todas as fases." },
  { slug: "petiscos", name: "Petiscos", icon: "🦴", description: "Mimos e recompensas saudáveis." },
  { slug: "brinquedos", name: "Brinquedos", icon: "🎾", description: "Diversão garantida para gastar energia." },
  { slug: "higiene", name: "Higiene", icon: "🧻", description: "Tapetes, lenços e cuidados do dia a dia." },
  { slug: "acessorios", name: "Acessórios", icon: "🎀", description: "Coleiras, guias, comedouros e mais." },
  { slug: "roupinhas", name: "Roupinhas", icon: "👕", description: "Conforto e estilo para todas as estações." },
  { slug: "camas", name: "Camas", icon: "🛏️", description: "Caminhas macias para sonecas perfeitas." },
  { slug: "banho", name: "Produtos de banho", icon: "🛁", description: "Shampoos, condicionadores e colônias." },
  { slug: "cuidados-especiais", name: "Cuidados especiais", icon: "💗", description: "Suplementos e cuidados específicos." },
];

const img = (cat: string) => `/illustrations/produto-${cat}.svg`;

// [categoria, nome, descrição, preço, promo, estoque, destaque, pesoGramas]
const products: [string, string, string, number, number | null, number, boolean, number | null][] = [
  ["racoes", "Ração Premium Cães Adultos Frango e Arroz 3 kg", "Ração completa e balanceada para cães adultos de pequeno porte, com proteína de frango e arroz.", 11990, 9990, 20, true, 3000],
  ["racoes", "Ração Úmida Sachê Carne 100 g", "Sachê com pedacinhos ao molho, ideal para complementar a alimentação.", 490, null, 80, false, 100],
  ["racoes", "Ração Filhotes Raças Pequenas 1 kg", "Fórmula para filhotes com DHA e grãos menores.", 4990, null, 25, false, 1000],
  ["petiscos", "Bifinho Sabor Carne 60 g", "Petisco macio para recompensar e treinar.", 1290, 990, 60, true, 60],
  ["petiscos", "Osso Natural Mastigável", "Ajuda a limpar os dentes e entreter por horas.", 1990, null, 35, false, 150],
  ["petiscos", "Biscoito Integral Patinha 250 g", "Biscoitos crocantes em formato de patinha.", 1590, null, 40, false, 250],
  ["brinquedos", "Bolinha Mordedor Resistente", "Bolinha de borracha atóxica, resistente e divertida.", 2490, null, 30, true, 120],
  ["brinquedos", "Pelúcia Osso com Apito", "Pelúcia macia com apito interno, ótima para brincadeiras.", 2990, 2490, 18, false, 90],
  ["brinquedos", "Corda Dental Colorida", "Corda trançada que ajuda na higiene bucal.", 1890, null, 3, false, 100],
  ["higiene", "Tapete Higiênico 30 unidades", "Super absorvente, com atrativo para facilitar o treino.", 5990, null, 22, true, 1200],
  ["higiene", "Lenços Umedecidos Pet 100 un.", "Limpeza rápida de patinhas e pelagem, sem álcool.", 1990, null, 45, false, 400],
  ["acessorios", "Coleira Ajustável Rosa com Pingente", "Coleira confortável com fecho de segurança e pingente de patinha.", 3490, null, 15, true, 80],
  ["acessorios", "Comedouro Inox Antiderrapante", "Base de borracha que evita escorregar e derramar.", 3990, null, 12, false, 300],
  ["roupinhas", "Moletom Patinhas Azul", "Moletom quentinho com estampa de patinhas. Tamanho P.", 5990, 4990, 10, true, 150],
  ["roupinhas", "Camiseta Fresquinha Rosa", "Tecido leve e respirável para dias quentes. Tamanho M.", 3990, null, 0, false, 100],
  ["camas", "Cama Nuvem Redonda Média", "Cama macia, com borda elevada e tecido lavável.", 14990, 12990, 6, true, 1500],
  ["camas", "Colchonete Impermeável", "Prático, fácil de limpar e ótimo para viagens.", 8990, null, 8, false, 900],
  ["banho", "Shampoo Neutro Pelos Sensíveis 500 ml", "Limpeza suave, pH balanceado para peles sensíveis.", 3490, null, 28, true, 550],
  ["banho", "Colônia Talco Suave 120 ml", "Aquele cheirinho gostoso de banho tomado.", 2990, null, 24, false, 150],
  ["cuidados-especiais", "Suplemento Pelagem Brilhante 30 caps.", "Ômegas 3 e 6 para pele e pelos saudáveis. Consulte o veterinário.", 6990, null, 9, false, 100],
];

const services: { slug: string; name: string; description: string; price: number; duration: number; sizes: PetSize[]; note?: string }[] = [
  { slug: "banho", name: "Banho", description: "Banho com shampoo adequado à pelagem, secagem, escovação, perfume e lacinho.", price: 6000, duration: 60, sizes: ["MINI", "PEQUENO", "MEDIO", "GRANDE", "GIGANTE"] },
  { slug: "tosa-completa", name: "Tosa completa", description: "Banho + tosa na tesoura ou máquina conforme a raça ou o estilo escolhido.", price: 11000, duration: 120, sizes: ["MINI", "PEQUENO", "MEDIO", "GRANDE"] },
  { slug: "tosa-higienica", name: "Tosa higiênica", description: "Aparo das regiões íntimas, barriga, patinhas e olhos para mais conforto e higiene.", price: 4500, duration: 30, sizes: ["MINI", "PEQUENO", "MEDIO", "GRANDE", "GIGANTE"] },
  { slug: "hidratacao", name: "Hidratação", description: "Máscara hidratante que deixa os pelos macios, brilhantes e desembaraçados.", price: 3500, duration: 30, sizes: ["MINI", "PEQUENO", "MEDIO", "GRANDE", "GIGANTE"] },
  { slug: "corte-de-unhas", name: "Corte de unhas", description: "Corte cuidadoso com lixamento para evitar desconfortos e arranhões.", price: 2500, duration: 15, sizes: ["MINI", "PEQUENO", "MEDIO", "GRANDE", "GIGANTE"] },
  { slug: "limpeza-de-ouvidos", name: "Limpeza de ouvidos", description: "Higienização delicada com produto específico para prevenir otites.", price: 2000, duration: 15, sizes: ["MINI", "PEQUENO", "MEDIO", "GRANDE", "GIGANTE"] },
  { slug: "pacotes", name: "Pacote Cheirosinho (4 banhos)", description: "Quatro banhos no mês com hidratação inclusa em um deles. Agende o primeiro aqui.", price: 21000, duration: 60, sizes: ["MINI", "PEQUENO", "MEDIO"], note: "pacote mensal" },
];

async function main() {
  for (const [i, c] of categories.entries()) {
    await prisma.category.upsert({ where: { slug: c.slug }, create: { ...c, sortOrder: i }, update: {} });
  }
  const cats = Object.fromEntries((await prisma.category.findMany()).map((c) => [c.slug, c.id]));
  for (const [i, [cat, name, description, price, promo, stock, featured, weight]] of products.entries()) {
    const slug = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const sku = `DEMO-${String(i + 1).padStart(3, "0")}`;
    const exists = await prisma.product.findUnique({ where: { slug } });
    if (exists) continue;
    await prisma.product.create({
      data: {
        name,
        slug,
        description: `${description}\n\n(Produto demonstrativo — revise nome, preço, estoque e fotos no painel.)`,
        priceCents: price,
        promoPriceCents: promo,
        stock,
        sku,
        featured,
        weightGrams: weight,
        categoryId: cats[cat],
        images: { create: [{ url: img(cat), alt: name, position: 0 }] },
        stockMovements: stock ? { create: [{ delta: stock, reason: "Estoque inicial (demonstrativo)" }] } : undefined,
      },
    });
  }
  for (const [i, s] of services.entries()) {
    await prisma.service.upsert({
      where: { slug: s.slug },
      create: {
        slug: s.slug,
        name: s.name,
        description: s.description,
        priceCents: s.price,
        priceNote: s.note ?? "a partir de (demonstrativo)",
        durationMinutes: s.duration,
        sizes: s.sizes,
        imageUrl: `/illustrations/servico-${s.slug}.svg`,
        sortOrder: i,
      },
      update: {},
    });
  }
  // Expediente demonstrativo: seg-sex 9h-18h, sáb 9h-14h, domingo fechado.
  const hours = [
    { weekday: 0, openTime: "09:00", closeTime: "13:00", active: false },
    ...[1, 2, 3, 4, 5].map((weekday) => ({ weekday, openTime: "09:00", closeTime: "18:00", active: true })),
    { weekday: 6, openTime: "09:00", closeTime: "14:00", active: true },
  ];
  for (const h of hours) await prisma.businessHour.upsert({ where: { weekday: h.weekday }, create: h, update: {} });

  if ((await prisma.testimonial.count()) === 0) {
    await prisma.testimonial.createMany({
      data: [
        { name: "Cliente exemplo 1", petName: "Thor", text: "Exemplo de depoimento: o atendimento foi carinhoso e meu cachorro voltou cheirosíssimo!", rating: 5, isDemo: true },
        { name: "Cliente exemplo 2", petName: "Mel", text: "Exemplo de depoimento: agendei pelo site em poucos minutos e fui muito bem atendida.", rating: 5, isDemo: true },
        { name: "Cliente exemplo 3", petName: "Paçoca", text: "Exemplo de depoimento: produtos de qualidade e entrega rapidinha.", rating: 5, isDemo: true },
      ],
    });
  }
  console.log("Seed concluído (dados demonstrativos).");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
