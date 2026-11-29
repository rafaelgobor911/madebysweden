"use client";

import { cn } from "cn";
import { useFormStatus } from "react-dom";

import { buttonVariants } from "@/components/ui/button";

type Variant = "default" | "outline" | "ghost" | "secondary" | "destructive";

/**
 * Submit button of the small forms of the forum (follow, react, solution,
 * staff tools). Works without JavaScript; with it, shows the pending state and
 * can ask for confirmation first.
 */
export function SubmitButton({
  children,
  pendingLabel,
  confirm,
  variant = "outline",
  pressed,
  className,
  label,
}: {
  children: React.ReactNode;
  pendingLabel?: string;
  confirm?: string;
  variant?: Variant;
  pressed?: boolean;
  className?: string;
  label?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-pressed={pressed}
      aria-label={label}
      onClick={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
      className={cn(buttonVariants({ variant }), className)}
    >
      {pending && pendingLabel ? pendingLabel : children}
    </button>
  );
}
