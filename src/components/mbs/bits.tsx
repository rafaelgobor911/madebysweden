import { cn } from "cn";
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Info,
  XCircle,
} from "lucide-react";
import Link from "next/link";

import type { Media } from "@/lib/content/queries";
import { largest, srcSet } from "@/lib/media/url";

/* ---------- Photo ---------- */

/**
 * Photo frame: a responsive <picture> (AVIF and WebP in several widths) when the
 * post has an image; otherwise the model name stands in for the picture on a
 * granite surface. Press photos always carry the credit (plan, section 3).
 */
export function Photo({
  name,
  media,
  ratio = "3/2",
  size = "md",
  sizes = "(min-width: 1024px) 33vw, 100vw",
  priority = false,
  className,
}: {
  name: string;
  media?: Media | null;
  ratio?: "3/2" | "4/3" | "16/9" | "21/9" | "1/1" | "16/10";
  size?: "sm" | "md" | "lg" | "xl";
  sizes?: string;
  priority?: boolean;
  className?: string;
}) {
  const style = { aspectRatio: ratio.replace("/", " / ") };
  const fallback = media ? largest(media) : null;
  if (media && fallback) {
    return (
      <picture
        className={cn("block max-w-full overflow-hidden bg-granite", className)}
        style={style}
      >
        <source type="image/avif" srcSet={srcSet(media, "avif")} sizes={sizes} />
        <source type="image/webp" srcSet={srcSet(media, "webp")} sizes={sizes} />
        <img
          src={fallback}
          alt={media.alt}
          width={media.width}
          height={media.height}
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : undefined}
          decoding="async"
          className="size-full object-cover"
        />
      </picture>
    );
  }
  const font = {
    sm: "text-[1.75rem]",
    md: "text-[clamp(3rem,12vw,5.5rem)]",
    lg: "text-[clamp(4rem,20vw,11rem)]",
    xl: "text-[min(20vw,18rem)]",
  }[size];
  return (
    <div
      aria-hidden="true"
      style={style}
      className={cn(
        "relative flex max-w-full items-end overflow-hidden bg-granite text-granite-foreground",
        className,
      )}
    >
      <span
        className={cn(
          "-mb-[0.1em] ml-[-0.03em] leading-[0.85] font-extrabold tracking-[-0.045em] whitespace-nowrap",
          font,
        )}
      >
        {name}
      </span>
      {size !== "sm" && (
        <span className="absolute top-3 right-3 text-[0.75rem] font-medium opacity-80">foto</span>
      )}
    </div>
  );
}

export function PhotoCaption({
  caption,
  credit,
  sourceUrl,
}: {
  caption?: string | null;
  credit?: string | null;
  sourceUrl?: string | null;
}) {
  if (!caption && !credit) return null;
  return (
    <figcaption className="mt-2 text-meta text-muted-foreground">
      {caption}
      {credit && (
        <span>
          {caption ? " " : ""}
          {sourceUrl ? (
            <a href={sourceUrl} className="underline underline-offset-4 hover:text-foreground">
              {credit}
            </a>
          ) : (
            credit
          )}
        </span>
      )}
    </figcaption>
  );
}

/* ---------- Labels and badges ---------- */

/** Category or type label: small caps in pine. */
export function Label({ children, className }: { children: React.ReactNode; className?: string }) {
  return <p className={cn("text-label font-bold text-primary uppercase", className)}>{children}</p>;
}

export function ModelBadge({ id, name }: { id: string; name: string }) {
  return (
    <Link
      href={`/modelos/${id}`}
      className="inline-flex min-h-9 items-center border border-foreground px-3 text-sm font-bold hover:bg-granite"
    >
      {name}
    </Link>
  );
}

/** The author's car, from their garage, next to every forum post. */
export function GarageBadge({ car }: { car: string }) {
  return (
    <span className="inline-flex items-center bg-granite px-2 py-0.5 text-[0.8125rem] font-medium text-foreground">
      {car}
    </span>
  );
}

export function SolvedBadge() {
  return (
    <span className="inline-flex items-center gap-1 bg-pine-soft px-2 py-0.5 text-[0.8125rem] font-bold text-primary">
      <Check className="size-3.5" aria-hidden />
      Resolvido
    </span>
  );
}

export function StatusBadge({
  status,
}: {
  status: "ativo" | "vendido" | "expirado" | "rascunho" | "em_revisao" | "agendado";
}) {
  const map = {
    ativo: ["Ativo", "bg-pine-soft text-primary"],
    vendido: ["Vendido", "bg-granite text-foreground"],
    expirado: ["Expirado", "bg-granite text-muted-foreground"],
    rascunho: ["Rascunho", "bg-granite text-muted-foreground"],
    em_revisao: ["Em revisão", "bg-warning-soft text-warning-foreground"],
    agendado: ["Agendado", "bg-pine-soft text-primary"],
  } as const;
  const [label, cls] = map[status];
  return (
    <span className={cn("inline-flex items-center px-2 py-0.5 text-[0.8125rem] font-bold", cls)}>
      {label}
    </span>
  );
}

export function Avatar({ name, size = "md" }: { name: string; size?: "sm" | "md" | "lg" }) {
  const initials = name
    .replace(/[._]/g, " ")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
  const cls = { sm: "size-8 text-xs", md: "size-11 text-sm", lg: "size-20 text-2xl" }[size];
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full bg-ink font-bold text-on-ink",
        cls,
      )}
    >
      {initials}
    </span>
  );
}

/* ---------- Structure ---------- */

export function SectionHeading({
  id,
  title,
  action,
  aside,
}: {
  id: string;
  title: string;
  action?: { label: string; href: string };
  aside?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <h2 id={id} className="text-title">
        {title}
      </h2>
      {aside}
      {action && <MoreLink href={action.href}>{action.label}</MoreLink>}
    </div>
  );
}

/** Text link with a thick underline, used for "see all" actions. */
export function MoreLink({ href, children }: { href: string; children: React.ReactNode }) {
  const cls =
    "inline-flex min-h-11 items-center self-start border-b-2 border-current font-bold text-primary hover:border-transparent";
  return href.startsWith("http") ? (
    <a href={href} className={cls}>
      {children}
    </a>
  ) : (
    <Link href={href} className={cls}>
      {children}
    </Link>
  );
}

export function Breadcrumbs({ items }: { items: { label: string; href?: string }[] }) {
  return (
    <nav aria-label="Trilha de navegação" className="text-meta text-muted-foreground">
      <ol className="flex flex-wrap items-center gap-x-2">
        {items.map((item, i) => (
          <li key={item.label} className="flex items-center gap-2">
            {i > 0 && <span aria-hidden>/</span>}
            {item.href ? (
              <Link
                href={item.href}
                className="inline-flex min-h-11 items-center hover:text-foreground sm:min-h-0"
              >
                {item.label}
              </Link>
            ) : (
              <span aria-current="page" className="text-foreground">
                {item.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function Pagination({
  page,
  pages,
  hrefFor,
}: {
  page: number;
  pages: number;
  hrefFor: (n: number) => string;
}) {
  const item = "inline-flex size-11 items-center justify-center border-2 font-bold tabular-nums";
  return (
    <nav aria-label="Paginação">
      <ul className="flex flex-wrap items-center gap-2">
        <li>
          {page > 1 ? (
            <Link
              href={hrefFor(page - 1)}
              className={cn(item, "border-foreground hover:bg-granite")}
              aria-label="Página anterior"
            >
              <ChevronLeft className="size-5" aria-hidden />
            </Link>
          ) : (
            <span className={cn(item, "border-border text-muted-foreground")} aria-hidden>
              <ChevronLeft className="size-5" />
            </span>
          )}
        </li>
        {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
          <li key={n}>
            <Link
              href={hrefFor(n)}
              aria-current={n === page ? "page" : undefined}
              aria-label={`Página ${n}`}
              className={cn(
                item,
                n === page
                  ? "border-foreground bg-foreground text-background"
                  : "border-transparent hover:border-foreground",
              )}
            >
              {n}
            </Link>
          </li>
        ))}
        <li>
          {page < pages ? (
            <Link
              href={hrefFor(page + 1)}
              className={cn(item, "border-foreground hover:bg-granite")}
              aria-label="Próxima página"
            >
              <ChevronRight className="size-5" aria-hidden />
            </Link>
          ) : (
            <span className={cn(item, "border-border text-muted-foreground")} aria-hidden>
              <ChevronRight className="size-5" />
            </span>
          )}
        </li>
      </ul>
    </nav>
  );
}

/* ---------- Notices and states ---------- */

const CALLOUT = {
  info: { icon: Info, cls: "border-foreground", title: "text-foreground" },
  success: { icon: CircleCheck, cls: "border-primary bg-pine-soft", title: "text-primary" },
  warning: {
    icon: AlertTriangle,
    cls: "border-warning bg-warning-soft",
    title: "text-warning-foreground",
  },
  error: { icon: XCircle, cls: "border-destructive bg-destructive/10", title: "text-destructive" },
} as const;

export function Callout({
  tone = "info",
  title,
  children,
  className,
}: {
  tone?: keyof typeof CALLOUT;
  title: string;
  children?: React.ReactNode;
  className?: string;
}) {
  const { icon: Icon, cls, title: titleCls } = CALLOUT[tone];
  return (
    <div
      role={tone === "error" ? "alert" : undefined}
      className={cn("grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 border-l-4 p-4", cls, className)}
    >
      <Icon className={cn("mt-0.5 size-5", titleCls)} aria-hidden />
      <p className={cn("font-bold", titleCls)}>{title}</p>
      {children && <div className="col-start-2 text-meta text-foreground/90">{children}</div>}
    </div>
  );
}

export function EmptyState({
  title,
  children,
  action,
}: {
  title: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="grid justify-items-start gap-3 border-2 border-dashed border-border p-8">
      <p className="text-heading">{title}</p>
      {children && <p className="max-w-md text-muted-foreground">{children}</p>}
      {action}
    </div>
  );
}

/* ---------- Ads (prepared, off: D-20) ---------- */

const AD_SIZES = {
  leaderboard: {
    label: "Faixa",
    w: "728 × 90 no computador, 320 × 100 no celular",
    cls: "h-[100px] md:h-[90px]",
  },
  rectangle: { label: "Retângulo", w: "300 × 250", cls: "h-[250px] max-w-[300px]" },
  inline: { label: "No meio do texto", w: "336 × 280", cls: "h-[280px] max-w-[336px]" },
} as const;

/**
 * Ad slot. Renders nothing unless enabled (setting in the admin panel from Phase 2).
 * `preview` shows the reserved space, only in the style guide.
 */
export function AdSlot({
  format,
  enabled = false,
  preview = false,
}: {
  format: keyof typeof AD_SIZES;
  enabled?: boolean;
  preview?: boolean;
}) {
  if (!enabled && !preview) return null;
  const size = AD_SIZES[format];
  return (
    <aside aria-label="Publicidade" className="grid gap-1">
      <span className="text-label font-bold text-muted-foreground uppercase">Publicidade</span>
      <div
        className={cn(
          "flex w-full items-center justify-center border border-dashed border-input bg-granite text-meta text-muted-foreground",
          size.cls,
        )}
      >
        {preview ? `${size.label}: ${size.w}` : null}
      </div>
    </aside>
  );
}
