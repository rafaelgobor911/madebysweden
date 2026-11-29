import Link from "next/link";

import { Callout } from "@/components/mbs/bits";

const TABS = [
  { href: "/admin/moderacao", label: "Fila e denúncias" },
  { href: "/admin/moderacao/membros", label: "Membros" },
  { href: "/admin/moderacao/bloqueios", label: "Bloqueios e membros novos" },
];

/** Sub-navigation of the moderation pages and the result of the last action. */
export function ModerationTabs({
  current,
  ok,
  erro,
}: {
  current: string;
  ok?: string | string[];
  erro?: string | string[];
}) {
  return (
    <div className="mb-8 grid gap-4">
      <nav aria-label="Moderação">
        <ul className="flex flex-wrap gap-2">
          {TABS.map((t) => (
            <li key={t.href}>
              <Link
                href={t.href}
                aria-current={t.href === current ? "page" : undefined}
                className="inline-flex min-h-11 items-center border-2 border-foreground px-4 font-bold hover:bg-granite aria-[current=page]:bg-foreground aria-[current=page]:text-background aria-[current=page]:hover:bg-foreground"
              >
                {t.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      {typeof ok === "string" && <Callout tone="success" title={ok} />}
      {typeof erro === "string" && <Callout tone="error" title={erro} />}
    </div>
  );
}
