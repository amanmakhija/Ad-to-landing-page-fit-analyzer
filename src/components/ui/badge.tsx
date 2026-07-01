import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/utils/cn";

const badgeVariants = cva(
  "inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium font-mono-tabular uppercase tracking-wide",
  {
    variants: {
      variant: {
        default: "border-border-hair bg-surface text-muted",
        high: "border-score-poor/40 bg-score-poor/10 text-score-poor",
        medium: "border-score-fair/40 bg-score-fair/10 text-score-fair",
        low: "border-score-strong/40 bg-score-strong/10 text-score-strong",
        accent: "border-accent/40 bg-accent/10 text-accent",
      },
    },
    defaultVariants: { variant: "default" },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
