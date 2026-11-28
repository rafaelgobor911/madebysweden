import { cn } from "cn";

/** Page title row of the panel. */
export function AdminHeader({
  title,
  lead,
  children,
}: {
  title: string;
  lead?: string;
  children?: React.ReactNode;
}) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="grid gap-1">
        <h1 className="text-title">{title}</h1>
        {lead && <p className="max-w-[40rem] text-muted-foreground">{lead}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </header>
  );
}

/** Dense table container that scrolls sideways on phones. */
export function AdminTable({
  label,
  children,
  className,
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn("overflow-x-auto border-2 border-foreground", className)}
      role="region"
      aria-label={label}
      tabIndex={0}
    >
      <table className="w-full min-w-[40rem] border-collapse text-left text-meta">{children}</table>
    </div>
  );
}

export const th = "border-b-2 border-foreground bg-granite px-3 py-2 font-bold";
export const td = "border-b border-border px-3 py-2 align-top";
