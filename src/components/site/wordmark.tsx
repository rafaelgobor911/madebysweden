import { cn } from "cn";

/** Provisional typographic wordmark (no logo yet, D-23): "Made by" small, "Sweden" heavy. */
export function Wordmark({ className, size = "md" }: { className?: string; size?: "md" | "lg" }) {
  return (
    <span
      className={cn(
        "inline-flex flex-col leading-[0.95] font-extrabold tracking-[-0.035em]",
        size === "lg" ? "text-[2.25rem]" : "text-[1.625rem]",
        className,
      )}
    >
      <span
        className={cn(
          "font-medium tracking-normal opacity-70",
          size === "lg" ? "text-base" : "text-[0.8125rem]",
        )}
      >
        Made by
      </span>{" "}
      Sweden
    </span>
  );
}
