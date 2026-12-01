import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Slot } from "radix-ui"

const badgeVariants = cva(
  "inline-flex w-fit shrink-0 items-center justify-center gap-1 overflow-hidden h-[22px] rounded-full border border-transparent px-2 ty-xs font-medium whitespace-nowrap transition-colors aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&>svg]:pointer-events-none [&>svg]:size-3",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground",
        secondary: "bg-muted text-foreground-2",
        quiet: "bg-muted text-foreground-2",
        ok: "border-ok-border bg-ok-bg text-ok",
        warn: "border-warn-border bg-warn-bg text-warn",
        info: "border-info-border bg-info-bg text-info",
        destructive: "border-danger-border bg-danger-bg text-danger",
        outline: "border-border text-foreground",
        ghost: "",
        link: "text-foreground underline-offset-4",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Badge({
  className,
  variant = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"span"> &
  VariantProps<typeof badgeVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "span"

  return (
    <Comp
      data-slot="badge"
      data-variant={variant}
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  )
}

export { Badge, badgeVariants }
