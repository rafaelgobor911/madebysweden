import { cars, featured, features, nav, news, topics } from "../_content";
import { EcosystemBar, FOOTER_LINKS, Notice, Photo } from "./parts";

/** Direction B, "Granito": editorial (pine green, square corners, large type, Albert Sans). */
export function HomeB() {
  const [lead, ...more] = features;
  return (
    <div className="dir-b">
      <EcosystemBar home="/direcoes/b" />
      <header className="b-header">
        <div className="b-wrap b-header-row">
          <a href="/direcoes/b" className="b-wordmark" aria-label="Made by Sweden: página inicial">
            <span>Made by</span> Sweden
          </a>
          <nav aria-label="Principal" className="b-nav">
            <ul>
              {nav.map((item) => (
                <li key={item.label}>
                  <a href={item.href}>{item.label}</a>
                </li>
              ))}
            </ul>
          </nav>
          <details className="b-menu">
            <summary>Menu</summary>
            <ul>
              {nav.map((item) => (
                <li key={item.label}>
                  <a href={item.href}>{item.label}</a>
                </li>
              ))}
            </ul>
          </details>
        </div>
      </header>

      <main id="conteudo">
        <article className="b-hero">
          <Photo name={featured.plate} className="b-photo b-hero-photo" />
          <div className="b-wrap b-hero-text">
            <p className="b-label">
              {featured.type} · {featured.category}
            </p>
            <h1>
              <a href="#guias">{featured.title}</a>
            </h1>
            <p className="b-dek">{featured.dek}</p>
            <p className="b-small">
              Para {featured.models?.join(", ")} · revisado em {featured.date}
            </p>
          </div>
        </article>

        <div className="b-wrap b-split">
          <section id="noticias" aria-labelledby="b-noticias" className="b-section">
            <h2 id="b-noticias" className="b-h2">
              Notícias
            </h2>
            <ol className="b-news">
              {news.map((n) => (
                <li key={n.title}>
                  <time>{n.date.slice(0, 5)}</time>
                  <div>
                    <h3>
                      <a href="#noticias">{n.title}</a>
                    </h3>
                    <p className="b-small">
                      {n.type === "Press release" ? "Press release" : n.category}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
            <a className="b-more" href="#noticias">
              Todas as notícias
            </a>
          </section>

          <section id="materias" aria-labelledby="b-materias" className="b-section">
            <h2 id="b-materias" className="b-h2">
              Matérias
            </h2>
            <article className="b-lead">
              <Photo name={lead.plate} className="b-photo b-lead-photo" />
              <p className="b-label">{lead.category}</p>
              <h3>
                <a href="#materias">{lead.title}</a>
              </h3>
              <p className="b-dek">{lead.dek}</p>
            </article>
            <ul className="b-more-features">
              {more.map((f) => (
                <li key={f.title}>
                  <p className="b-label">{f.category}</p>
                  <h3>
                    <a href="#materias">{f.title}</a>
                  </h3>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <section id="forum" aria-labelledby="b-forum" className="b-wrap b-section">
          <h2 id="b-forum" className="b-h2">
            No fórum agora
          </h2>
          <ul className="b-topics">
            {topics.map((t) => (
              <li key={t.title}>
                <div>
                  <h3>
                    <a href="#forum">{t.title}</a>
                  </h3>
                  <p className="b-small">
                    {t.area} · {t.author}, {t.garage}
                    {t.solved && <span className="b-solved"> · Resolvido</span>}
                  </p>
                </div>
                <p className="b-count">
                  <strong>{t.replies}</strong>
                  <span>respostas</span>
                </p>
              </li>
            ))}
          </ul>
          <a className="b-more" href="#forum">
            Ir para o fórum
          </a>
        </section>

        <section id="modelos" aria-labelledby="b-bmv" className="b-wrap b-section">
          <div className="b-section-head">
            <h2 id="b-bmv" className="b-h2">
              À venda no Buy My Volvo
            </h2>
            <span className="b-small">Exemplos fictícios</span>
          </div>
          <div className="b-scroll" role="region" aria-label="Carros à venda" tabIndex={0}>
            <ul className="b-cars">
              {cars.map((c) => (
                <li key={c.title}>
                  <div className="b-plate" aria-hidden="true">
                    {c.plate}
                  </div>
                  <h3>
                    <a href="https://buymyvolvo.com.br">{c.title}</a>
                  </h3>
                  <p className="b-small">
                    {c.year} · {c.km} · {c.place}
                  </p>
                  <p className="b-price">{c.price}</p>
                </li>
              ))}
            </ul>
          </div>
          <a className="b-more" href="https://buymyvolvo.com.br">
            Ver todos os carros à venda
          </a>
        </section>

        <section className="b-band" aria-labelledby="b-insta">
          <div className="b-wrap b-band-row">
            <h2 id="b-insta">
              A comunidade também está no Instagram: <span>@madebysweden.br</span>
            </h2>
            <a className="b-button" href="https://www.instagram.com/madebysweden.br/">
              Seguir no Instagram
            </a>
          </div>
        </section>
      </main>

      <footer className="b-footer">
        <div className="b-wrap b-footer-grid">
          <a href="/direcoes/b" className="b-wordmark">
            <span>Made by</span> Sweden
          </a>
          <ul>
            {FOOTER_LINKS.map((label) => (
              <li key={label}>
                <a href="#conteudo">{label}</a>
              </li>
            ))}
          </ul>
          <Notice />
        </div>
      </footer>
    </div>
  );
}
