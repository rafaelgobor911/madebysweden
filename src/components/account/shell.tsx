/** Narrow column for the account pages (sign-in, sign-up, settings). */
export function AccountShell({
  title,
  lead,
  children,
  wide = false,
}: {
  title: string;
  lead?: React.ReactNode;
  children: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <div
      className={`mx-auto grid w-full ${wide ? "max-w-[56rem]" : "max-w-[34rem]"} content-start gap-8 px-4 py-10 sm:px-8 sm:py-14`}
    >
      <header className="grid gap-2">
        <h1 className="text-headline">{title}</h1>
        {lead && <p className="text-lead text-muted-foreground">{lead}</p>}
      </header>
      {children}
    </div>
  );
}
