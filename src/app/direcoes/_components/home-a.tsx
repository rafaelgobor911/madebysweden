import { cars, featured, features, nav, news, topics } from "../_content";
import { EcosystemBar, FOOTER_LINKS, Notice, Photo } from "./parts";

/** Direction A, "Fiorde": continuity with Buy My Volvo (slate blue, soft cards, Hanken Grotesk). */
export function HomeA() {
  return (
    <div className="dir-a">
      <EcosystemBar home="/direcoes/a" />
      <header className="a-header">
        <div className="a-wrap a-header-row">
          <a href="/direcoes/a" className="a-wordmark" aria-label="Made by Sweden: página inicial">
            Made <span>by</span> Sweden
          </a>
          <nav aria-label="Principal" className="a-nav">
            <ul>
              {nav.map((item) => (
                <li key={item.label}>
                  <a href={item.href}>{item.label}</a>
                </li>
              ))}
            </ul>
          </nav>
          <details className="a-menu">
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
        <article className="a-wrap a-hero">
          <Photo name={featured.plate} className="a-photo a-hero-photo" />
          <div className="a-hero-text">
            <div>
              <p className="a-meta">
                <span className="a-type">{featured.type}</span> · {featured.category}
              </p>
              <h1>
                <a href="#guias">{featured.title}</a>
              </h1>
            </div>
            <div className="a-hero-side">
              <p className="a-dek">{featured.dek}</p>
              <ul className="a-chips" aria-label="Modelos">
                {featured.models?.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
              <p className="a-small">Revisado em {featured.date}</p>
            </div>
          </div>
        </article>

        <section className="a-wrap a-section" id="noticias" aria-labelledby="a-noticias">
          <div className="a-section-head">
            <h2 id="a-noticias">Últimas notícias</h2>
            <a href="#noticias">Ver todas</a>
          </div>
          <ul className="a-news">
            {news.map((n) => (
              <li key={n.title}>
                <Photo name={n.plate} className="a-photo a-thumb" />
                <div>
                  <h3>
                    <a href="#noticias">{n.title}</a>
                  </h3>
                  <p className="a-meta">
                    {n.type === "Press release" ? (
                      <span className="a-type">Press release</span>
                    ) : (
                      n.category
                    )}{" "}
                    · {n.date}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="a-wrap a-section" id="materias" aria-labelledby="a-materias">
          <div className="a-section-head">
            <h2 id="a-materias">Matérias</h2>
            <a href="#materias">Ver todas</a>
          </div>
          <ul className="a-cards">
            {features.map((f) => (
              <li key={f.title} className="a-card">
                <Photo name={f.plate} className="a-photo a-card-photo" />
                <div className="a-card-body">
                  <p className="a-meta">{f.category}</p>
                  <h3>
                    <a href="#materias">{f.title}</a>
                  </h3>
                  <p className="a-card-dek">{f.dek}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="a-wrap a-section" id="forum" aria-labelledby="a-forum">
          <div className="a-section-head">
            <h2 id="a-forum">Em alta no fórum</h2>
            <a href="#forum">Ir para o fórum</a>
          </div>
          <ul className="a-topics">
            {topics.map((t) => (
              <li key={t.title}>
                <div className="a-topic-main">
                  <h3>
                    <a href="#forum">{t.title}</a>
                  </h3>
                  <p className="a-meta">
                    {t.area} · {t.author} <span className="a-garage">{t.garage}</span>
                  </p>
                </div>
                <div className="a-topic-side">
                  {t.solved && <span className="a-solved">Resolvido</span>}
                  <span className="a-small">
                    {t.replies} respostas · {t.lastActivity}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="a-wrap a-section" id="modelos" aria-labelledby="a-bmv">
          <div className="a-section-head">
            <h2 id="a-bmv">À venda no Buy My Volvo</h2>
            <span className="a-small">Exemplos fictícios</span>
          </div>
          <ul className="a-cars">
            {cars.map((c) => (
              <li key={c.title} className="a-card">
                <div className="a-plate" aria-hidden="true">
                  <span>{c.plate}</span>
                  <small>{c.line}</small>
                </div>
                <div className="a-card-body">
                  <h3>
                    <a href="https://buymyvolvo.com.br">{c.title}</a>
                  </h3>
                  <p className="a-meta">
                    {c.year} · {c.km}
                  </p>
                  <p className="a-price">{c.price}</p>
                  <p className="a-small">{c.place}</p>
                </div>
              </li>
            ))}
          </ul>
          <p>
            <a className="a-button a-button-outline" href="https://buymyvolvo.com.br">
              Ver todos os carros à venda
            </a>
          </p>
        </section>

        <section className="a-band" aria-labelledby="a-insta">
          <div className="a-wrap a-band-row">
            <div>
              <h2 id="a-insta">A comunidade também está no Instagram</h2>
              <p className="a-dek">
                Fotos dos leitores, bastidores dos encontros e as novidades do dia.
              </p>
            </div>
            <a className="a-button" href="https://www.instagram.com/madebysweden.br/">
              Seguir @madebysweden.br
            </a>
          </div>
        </section>
      </main>

      <footer className="a-footer">
        <div className="a-wrap a-footer-grid">
          <a href="/direcoes/a" className="a-wordmark">
            Made <span>by</span> Sweden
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
