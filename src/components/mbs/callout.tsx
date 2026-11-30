import { cn } from "cn";
import { AlertTriangle, CircleCheck, Info, XCircle } from "lucide-react";

/*
 * Kept apart from bits.tsx (which re-exports it) so client forms can use it
 * without pulling the media helpers and the environment validation into the
 * browser bundle.
 */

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
