import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

/**
 * Granito buttons: square, firm, one primary action per block.
 * Heights: sm 36px, default 44px (touch), lg 48px (main action of public pages).
 */
const buttonStyles = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 border-2 border-transparent text-[0.9375rem] font-bold whitespace-nowrap transition-colors outline-none select-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring active:translate-y-px disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground hover:bg-[color-mix(in_oklch,var(--primary),var(--foreground)_18%)]",
        outline: "border-foreground bg-background text-foreground hover:bg-granite",
        secondary:
          "bg-granite text-foreground hover:bg-[color-mix(in_oklch,var(--granite),var(--foreground)_8%)]",
        ghost: "text-foreground hover:bg-granite",
        destructive:
          "bg-destructive/10 text-destructive hover:bg-destructive hover:text-background",
        link: "border-0 px-0 text-primary underline-offset-4 hover:underline",
      },
      size: {
        sm: "h-9 px-3 text-sm",
        default: "h-11 px-4",
        lg: "h-12 px-6 text-base",
        icon: "size-11",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

/**
 * Button classes for links and plain buttons. Merged (cn), so the variant's
 * border color wins over the base `border-transparent`.
 */
const buttonVariants = (...args: Parameters<typeof buttonStyles>) => cn(buttonStyles(...args));

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonStyles>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
