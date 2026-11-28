import type { Metadata } from "next";

import { Notice } from "./_components/parts";

export const metadata: Metadata = { title: "Direções visuais" };

interface Swatch {
  name: string;
  value: string;
  use: string;
}

const DIRECTIONS: {
  id: "a" | "b";
  name: string;
  font: string;
  concept: string;
  traits: string[];
  swatches: Swatch[];
}[] = [
  {
    id: "a",
    name: "A. Fiorde",
    font: "Hanken Grotesk",
    concept:
      "Continuidade com o Buy My Volvo. O mesmo clima de manual do proprietário, com o azul um tom mais fundo para o MBS ser a marca-mãe.",
    traits: [
      "Cards brancos com cantos suaves sobre um fundo levemente frio",
      "Foto grande no destaque, título e linha fina lado a lado no computador",
      "Selos de modelo e de garagem nos tópicos do fórum",
      "Os carros do BMV aparecem com a placa do modelo, como no próprio BMV",
    ],
    swatches: [
      { name: "Névoa", value: "oklch(0.985 0.003 240)", use: "Fundo da página" },
      { name: "Papel", value: "oklch(1 0 0)", use: "Cards e painéis" },
      { name: "Grafite", value: "oklch(0.2 0.012 255)", use: "Texto e títulos" },
      { name: "Pedra", value: "oklch(0.47 0.012 255)", use: "Texto secundário" },
      { name: "Geada", value: "oklch(0.955 0.008 240)", use: "Faixas e selos" },
      { name: "Azul-ardósia", value: "oklch(0.42 0.06 250)", use: "Único acento: links e ações" },
    ],
  },
  {
    id: "b",
    name: "B. Granito",
    font: "Albert Sans",
    concept:
      "Revista nórdica. Branco puro, tipografia grande, cantos retos e um verde de pinheiro como único acento, para o MBS ter voz própria ao lado do azul do BMV.",
    traits: [
      "Foto de ponta a ponta no destaque e títulos muito grandes",
      "Notícias só em texto, com a data na margem",
      "Número de respostas em destaque nos tópicos do fórum",
      "Faixa em verde para o Instagram: o único lugar com cor de fundo",
    ],
    swatches: [
      { name: "Branco", value: "oklch(1 0 0)", use: "Fundo da página" },
      { name: "Granito claro", value: "oklch(0.955 0.003 250)", use: "Fotos sem imagem e faixas" },
      { name: "Quase preto", value: "oklch(0.17 0.006 250)", use: "Texto, títulos e rodapé" },
      { name: "Cinza frio", value: "oklch(0.46 0.01 250)", use: "Texto secundário" },
      { name: "Linha", value: "oklch(0.88 0.004 250)", use: "Divisórias" },
      {
        name: "Verde-pinho",
        value: "oklch(0.42 0.06 170)",
        use: "Único acento: links, selos e a faixa",
      },
    ],
  },
];

export default function DirectionsPage() {
  return (
    <main id="conteudo" className="dir-index">
      <header className="ix-head">
        <h1>Duas direções para o Made by Sweden</h1>
        <p className="ix-lead">
          Cada direção tem tipografia, cores, um nome tipográfico provisório no lugar do logo e uma
          home de exemplo com conteúdo fictício. Escolha uma, ou misture: por exemplo, a tipografia
          da B com as cores da A.
        </p>
        <p className="ix-phase">Fase 1 · conteúdo, fotos e anúncios fictícios</p>
      </header>

      <div className="ix-grid">
        {DIRECTIONS.map((d) => (
          <section key={d.id} className={`ix-card ix-${d.id}`} aria-labelledby={`ix-${d.id}-t`}>
            <h2 id={`ix-${d.id}-t`}>{d.name}</h2>
            <p>{d.concept}</p>

            <div className="ix-specimen">
              <p className="ix-wordmark">
                {d.id === "a" ? (
                  <>
                    Made <span>by</span> Sweden
                  </>
                ) : (
                  <>
                    <span>Made by</span> Sweden
                  </>
                )}
              </p>
              <p className="ix-display">Quando trocar o fluido do ERAD nos Volvo T8</p>
              <p className="ix-body">
                Pilot Assist, Google built-in, Drive-E e Recharge ficam com o nome original. O texto
                corrido usa a mesma família, em peso normal, com entrelinha confortável para ler no
                celular.
              </p>
              <p className="ix-fontname">{d.font} · Google Fonts, servida pelo próprio site</p>
            </div>

            <ul className="ix-swatches" aria-label={`Cores da direção ${d.name}`}>
              {d.swatches.map((s) => (
                <li key={s.name}>
                  <span className="ix-chip" style={{ background: s.value }} aria-hidden="true" />
                  <span>
                    <strong>{s.name}</strong>
                    <small>{s.use}</small>
                  </span>
                </li>
              ))}
            </ul>

            <ul className="ix-traits">
              {d.traits.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>

            <a className="ix-link" href={`/direcoes/${d.id}`}>
              Ver a home de exemplo da direção {d.id.toUpperCase()}
            </a>
          </section>
        ))}
      </div>

      <section className="ix-notes" aria-labelledby="ix-notes-t">
        <h2 id="ix-notes-t">Antes de escolher</h2>
        <ul>
          <li>
            As fotos ainda não existem: os blocos com o nome do modelo marcam onde elas entram. As
            fotos de verdade chegam com o conteúdo, na Fase 2.
          </li>
          <li>
            O nome &ldquo;Made by Sweden&rdquo; é só texto, sem logo e sem nenhum elemento da marca
            Volvo, como o plano pede.
          </li>
          <li>
            Os dois usam o mesmo esqueleto de home do plano: destaque, notícias, matérias, fórum,
            carros do BMV e Instagram.
          </li>
        </ul>
      </section>

      <footer className="ix-footer">
        <Notice />
      </footer>
    </main>
  );
}
