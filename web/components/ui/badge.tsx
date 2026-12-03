import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-[calc(var(--radius)*0.5)] border px-2.5 py-1 text-xs font-medium leading-none",
  {
    variants: {
      variant: {
        trending:
          "border-trending/35 bg-trending-soft text-trending",
        control:
          "border-control/35 bg-control-soft text-control",
        verified:
          "border-verified/35 bg-verified-soft text-verified",
        neutral:
          "border-hairline bg-subtle text-ink-secondary",
        dashed:
          "border-dashed border-ink-muted bg-surface text-ink",
      },
    },
    defaultVariants: {
      variant: "neutral",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

/** Text-labelled status badge with hairline border and paired soft surface. */
function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
