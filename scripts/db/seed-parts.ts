/**
 * Phase 7 seed: parts classifieds by the sample members, so Rafa can review
 * every state of an ad (up, about to expire, sold, expired, held by reports).
 * Everything is fictitious: sellers, prices and contacts (the phone numbers
 * use the 0000 range and the e-mails example.com). No part numbers, since a
 * made-up number could match a real part.
 */
import { slugify } from "../../src/lib/content/body";

import type postgres from "postgres";

type Tx = postgres.TransactionSql;

interface SeedPart {
  seller: string;
  category: string;
  title: string;
  description: string;
  condition: "new" | "used" | "refurbished";
  price: number | null;
  city: string;
  uf: string;
  whatsapp?: string;
  email?: string;
  fits: [model: string, from?: number, to?: number][];
  /** days since it was posted */
  age: number;
  status?: "active" | "sold" | "expired" | "pending";
  views: number;
}

const PARTS: SeedPart[] = [
  {
    seller: "tecnico.ricardo",
    category: "rodas-e-pneus",
    title: 'Rodas 20" originais com pneus, XC90 2ª geração',
    description:
      "Jogo com quatro rodas originais, tiradas do carro na troca por rodas menores. Pneus com cerca de metade da vida útil.\n\nSem empenos nem trincas. Pequenos riscos de meio-fio em uma delas. Retirada em São Paulo (zona sul) ou envio por conta do comprador.",
    condition: "used",
    price: 780000,
    city: "São Paulo",
    uf: "SP",
    whatsapp: "+5511900000101",
    fits: [["xc90", 2016]],
    age: 3,
    views: 48,
  },
  {
    seller: "rodrigo.s60",
    category: "iluminacao",
    title: "Lanterna traseira esquerda, S60 2011 a 2013",
    description:
      "Lanterna do lado do motorista, sem trincas, com todos os encaixes inteiros. Saiu do meu carro quando troquei pelo modelo da linha 2014. Funciona perfeitamente.",
    condition: "used",
    price: 45000,
    city: "Belo Horizonte",
    uf: "MG",
    whatsapp: "+5531900000202",
    email: "rodrigo.s60@example.com",
    fits: [["s60", 2011, 2013]],
    // posted 55 days ago: expires in 5 days, the warning goes out with the next job run
    age: 55,
    views: 112,
  },
  {
    seller: "joao_eletrico",
    category: "acessorios",
    title: "Tapetes de borracha originais, EX30",
    description:
      "Jogo completo (dianteiros e traseiros), na caixa. Comprei junto com o carro e acabei ficando com os de carpete. Envio para todo o Brasil.",
    condition: "new",
    price: null,
    city: "Florianópolis",
    uf: "SC",
    email: "joao.eletrico@example.com",
    fits: [["ex30"]],
    age: 6,
    views: 31,
  },
  {
    seller: "joao_eletrico",
    category: "eletrica-e-eletronica",
    title: "Cabo de recarga Tipo 2, 5 metros",
    description:
      "Cabo para carregadores públicos e de parede (modo 3), usado poucas vezes. Acompanha a bolsa. Serve em qualquer elétrico ou híbrido plug-in com tomada Tipo 2.",
    condition: "used",
    price: 90000,
    city: "Florianópolis",
    uf: "SC",
    whatsapp: "+5548900000303",
    fits: [["ex30"], ["xc40", 2021], ["ex40"], ["xc60", 2018], ["xc90", 2016]],
    age: 12,
    views: 64,
  },
  {
    seller: "seu.ademir",
    category: "manuais-e-literatura",
    title: "Manual do proprietário original, Volvo 240",
    description:
      "Manual em português, com a capa original e o livreto de revisões. Algumas marcas de uso, todas as páginas presentes. Para quem quer deixar o 240 completo.",
    condition: "used",
    price: 18000,
    city: "Porto Alegre",
    uf: "RS",
    whatsapp: "+5551900000404",
    fits: [["240", 1985, 1993]],
    age: 20,
    views: 27,
  },
  {
    seller: "clube.pr",
    category: "acessorios",
    title: "Bagageiro de teto com travas, XC90",
    description:
      "Par de barras transversais com travas e chave, para as longarinas do XC90 da 2ª geração. Doação de um sócio para o caixa do clube; retirada nos encontros em Curitiba.",
    condition: "used",
    price: 120000,
    city: "Curitiba",
    uf: "PR",
    email: "clube.pr@example.com",
    fits: [["xc90", 2016]],
    age: 9,
    views: 40,
  },
  {
    seller: "tecnico.ricardo",
    category: "suspensao-e-freios",
    title: "Jogo de pastilhas dianteiras, XC90 T8",
    description: "Pastilhas novas, na caixa. Comprei a mais na última revisão.",
    condition: "new",
    price: 69000,
    city: "São Paulo",
    uf: "SP",
    whatsapp: "+5511900000101",
    fits: [["xc90", 2016]],
    age: 30,
    status: "sold",
    views: 89,
  },
  {
    seller: "seu.ademir",
    category: "carroceria",
    title: "Grade dianteira do 240, linha 1986 a 1993",
    description:
      "Grade original, com o emblema. Uma aleta colada (quase não aparece). Fica para quem vier buscar em Porto Alegre.",
    condition: "used",
    price: 35000,
    city: "Porto Alegre",
    uf: "RS",
    whatsapp: "+5551900000404",
    fits: [["240", 1986, 1993]],
    age: 75,
    status: "expired",
    views: 58,
  },
  {
    seller: "ofertas.farois",
    category: "iluminacao",
    title: "Kit faróis full LED para qualquer Volvo",
    description:
      "Kit universal com instalação fácil. Pagamento adiantado por Pix para garantir o desconto, envio em até 30 dias.",
    condition: "new",
    price: 30000,
    city: "São Paulo",
    uf: "SP",
    whatsapp: "+5511900000909",
    fits: [["xc60"], ["xc40"], ["s60"]],
    age: 1,
    status: "pending",
    views: 4,
  },
];

const DAY = 86_400_000;

export async function seedParts(tx: Tx) {
  const now = Date.now();
  const id = async (handle: string) =>
    (await tx<{ id: string }[]>`select id from mbs.profiles where handle = ${handle}`)[0]?.id;
  const [{ days } = { days: 60 }] = await tx<{ days: number }[]>`
    select coalesce((select value::text::int from mbs.app_settings where key = 'parts_days'), 60) as days`;

  // The seller of the held ad: an account opened two days ago.
  if (!(await id("ofertas.farois"))) {
    const since = new Date(now - 2 * DAY);
    const [row] = await tx<{ id: string }[]>`
      insert into mbs.profiles (handle, display_name, role, onboarded_at, created_at)
      values ('ofertas.farois', 'Ofertas Faróis', 'user', ${since}, ${since}) returning id`;
    await tx`insert into mbs.email_preferences (profile_id) values (${row!.id})`;
  }

  for (const p of PARTS) {
    const seller = await id(p.seller);
    if (!seller) continue;
    const created = new Date(now - p.age * DAY);
    const status = p.status ?? "active";
    const [row] = await tx<{ id: string }[]>`
      insert into mbs.part_listings (seller_id, category_id, title, slug, description, condition,
        price_cents, city, uf, contact_whatsapp, contact_email, status, held_reason, expires_at,
        sold_at, views_count, created_at, updated_at)
      values (${seller}, ${p.category}, ${p.title}, ${slugify(p.title)}, ${p.description},
        ${p.condition}, ${p.price}, ${p.city}, ${p.uf}, ${p.whatsapp ?? null}, ${p.email ?? null},
        ${status}, ${status === "pending" ? "reports" : null}, ${new Date(created.getTime() + days * DAY)},
        ${status === "sold" ? new Date(now - 4 * DAY) : null}, ${p.views}, ${created}, ${created})
      returning id`;
    for (const [model, from, to] of p.fits) {
      await tx`
        insert into mbs.part_listing_models (listing_id, model_id, year_from, year_to)
        values (${row!.id}, ${model}, ${from ?? null}, ${to ?? null})`;
    }
    // The held ad: three members reported it (scam pattern: payment up front).
    if (status === "pending") {
      const reporters = await Promise.all(["tecnico.ricardo", "rodrigo.s60", "seu.ademir"].map(id));
      for (const [i, reporter] of reporters.entries()) {
        if (!reporter) continue;
        await tx`
          insert into mbs.reports (target_kind, target_id, reporter_id, reason, details, created_at)
          values ('listing', ${row!.id}, ${reporter}, ${i === 0 ? "other" : "spam"},
            ${i === 0 ? "Pede pagamento adiantado por Pix e diz que serve em qualquer Volvo." : null},
            ${new Date(now - (300 - i * 40) * 60_000)})`;
      }
    }
  }
}
