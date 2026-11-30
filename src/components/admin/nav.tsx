import Link from "next/link";

import { type Area, canAccess, ROLE_LABEL, type Role } from "@/lib/admin/access";

const ITEMS: { href: string; label: string; area: Area }[] = [
  { href: "/admin", label: "Início", area: "dashboard" },
  { href: "/admin/posts", label: "Posts e páginas", area: "content" },
  { href: "/admin/releases", label: "Press releases", area: "content" },
  { href: "/admin/midia", label: "Mídia", area: "media" },
  { href: "/admin/categorias", label: "Categorias e tags", area: "catalog" },
  { href: "/admin/modelos", label: "Modelos", area: "catalog" },
  { href: "/admin/forum", label: "Áreas do fórum", area: "catalog" },
  { href: "/admin/moderacao", label: "Moderação", area: "moderation" },
  { href: "/admin/usuarios", label: "Pessoas e papéis", area: "users" },
  { href: "/admin/configuracoes", label: "Configurações", area: "settings" },
  { href: "/admin/erros", label: "Erros", area: "settings" },
];

/** Panel navigation: a column on desktop, a scrolling row on phones. Items follow the role. */
export function AdminNav({
  role,
  name,
  signOut,
}: {
  role: Role;
  name: string;
  signOut: () => Promise<void>;
}) {
  const items = ITEMS.filter((i) => canAccess(role, i.area));
  return (
    <aside className="border-b-2 border-foreground lg:min-h-svh lg:border-r-2 lg:border-b-0">
      <div className="flex items-center justify-between gap-4 px-4 py-4 lg:block lg:px-6 lg:py-6">
        <Link
          href="/admin"
          className="inline-flex flex-col leading-[0.95] font-extrabold tracking-[-0.035em]"
        >
          <span className="text-[0.8125rem] font-medium tracking-normal opacity-70">Painel</span>
          <span className="text-[1.375rem] whitespace-nowrap">Made by Sweden</span>
        </Link>
        <p className="text-right text-meta text-muted-foreground lg:mt-4 lg:text-left">
          {name} · {ROLE_LABEL[role]}
        </p>
      </div>
      <nav aria-label="Painel" className="min-w-0">
        <ul className="flex gap-1 overflow-x-auto px-4 pb-3 lg:grid lg:gap-0 lg:px-0 lg:pb-0">
          {items.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                className="flex min-h-11 items-center px-3 font-bold whitespace-nowrap hover:bg-granite lg:px-6"
              >
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <div className="flex gap-6 border-t border-border px-4 lg:grid lg:gap-1 lg:px-6 lg:py-4">
        <Link href="/" className="flex min-h-11 items-center text-meta hover:text-primary">
          Ver o site
        </Link>
        <form action={signOut}>
          <button type="submit" className="flex min-h-11 items-center text-meta hover:text-primary">
            Sair
          </button>
        </form>
      </div>
    </aside>
  );
}
