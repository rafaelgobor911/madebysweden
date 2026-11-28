import { site } from "@/lib/site";

/** Photo placeholder: the model name stands in for the picture until real photos arrive. */
export function Photo({ name, className = "" }: { name: string; className?: string }) {
  return (
    <div className={`photo ${className}`} aria-hidden="true">
      <span className="photo-name">{name}</span>
      <span className="photo-tag">foto</span>
    </div>
  );
}

const ECOSYSTEM = [
  { id: "mbs", label: "Made by Sweden" },
  { id: "forum", label: "Fórum" },
  { id: "bmv", label: "Buy My Volvo" },
] as const;

/** The ecosystem's global menu, identical on every site of the family. */
export function EcosystemBar({ home }: { home: string }) {
  const href = { mbs: home, forum: "#forum", bmv: "https://buymyvolvo.com.br" } as const;
  return (
    <nav className="eco" aria-label="Ecossistema">
      <ul>
        {ECOSYSTEM.map((item) => (
          <li key={item.id}>
            <a href={href[item.id]} aria-current={item.id === "mbs" ? "page" : undefined}>
              {item.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function Notice() {
  return <p className="notice">{site.independenceNotice}</p>;
}

export const FOOTER_LINKS = [
  "Sobre",
  "Contato",
  "Regras do fórum",
  "Privacidade",
  "Termos de uso",
] as const;
