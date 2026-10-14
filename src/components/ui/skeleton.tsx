import { cn } from "cn"

/** A loading placeholder with a soft light sweeping across it (stops for people who ask for reduced motion). */
function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn(
        "relative overflow-hidden rounded-md bg-muted",
        "after:absolute after:inset-0 after:-translate-x-full after:animate-[shimmer_1.6s_ease-in-out_infinite] after:bg-gradient-to-r after:from-transparent after:via-foreground/[0.06] after:to-transparent after:content-['']",
        className
      )}
      {...props}
    />
  )
}

export { Skeleton }
