import { cn } from "@/lib/ui/utils"

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn("rounded-md bg-accent animate-kerangka motion-reduce:animate-kerangka-diam", className)}
      {...props}
    />
  )
}

export { Skeleton }
