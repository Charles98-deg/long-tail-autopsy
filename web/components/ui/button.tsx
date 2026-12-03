import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[calc(var(--radius)*0.65)] text-sm font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-control disabled:pointer-events-none disabled:opacity-50 min-h-11 min-w-11 px-4 cursor-pointer",
  {
    variants: {
      variant: {
        default: "bg-ink text-surface hover:bg-ink/90 border border-ink",
        outline:
          "border border-hairline bg-surface text-ink hover:bg-subtle",
        subtle:
          "border border-hairline bg-subtle text-ink hover:bg-hairline/50",
        trending:
          "border border-trending bg-trending text-surface hover:bg-trending/90",
        control:
          "border border-control bg-control text-surface hover:bg-control/90",
        ghost:
          "border border-transparent bg-transparent text-ink-secondary hover:bg-subtle hover:text-ink",
      },
      size: {
        default: "min-h-11 px-4 py-2",
        sm: "min-h-11 px-3 py-1.5 text-xs",
        lg: "min-h-12 px-5 py-2.5 text-base",
        icon: "min-h-11 min-w-11 p-0",
      },
    },
    defaultVariants: {
      variant: "outline",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

/** Accessible button primitive enforcing a 44px minimum touch target. */
const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        ref={ref}
        className={cn(buttonVariants({ variant, size, className }))}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
