import { cn } from "cn";

/** Page container: 76rem, 16px gutter on phones, 32px from 640px. */
export function Wrap({
  className,
  children,
  as: As = "div",
}: {
  className?: string;
  children: React.ReactNode;
  as?: "div" | "section" | "header";
}) {
  return <As className={cn("mx-auto w-full max-w-[76rem] px-4 sm:px-8", className)}>{children}</As>;
}

/** Page section opened by a hairline. */
export function Section({
  id,
  labelledBy,
  className,
  children,
}: {
  id?: string;
  labelledBy: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={labelledBy}
      className={cn(
        "mx-auto grid w-full max-w-[76rem] content-start gap-6 border-t border-border px-4 py-12 sm:px-8",
        className,
      )}
    >
      {children}
    </section>
  );
}

/** Title block of inner pages. */
export function PageHeader({
  title,
  lead,
  children,
}: {
  title: string;
  lead?: string;
  children?: React.ReactNode;
}) {
  return (
    <Wrap as="header" className="grid gap-4 pt-10 pb-8">
      {children}
      <h1 className="text-headline">{title}</h1>
      {lead && <p className="max-w-[40rem] text-lead text-muted-foreground">{lead}</p>}
    </Wrap>
  );
}
