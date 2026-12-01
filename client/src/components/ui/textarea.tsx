import * as React from "react"

import { cn } from "@/lib/utils"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "flex field-sizing-content min-h-16 w-full resize-none rounded-2xl border border-input-border bg-card px-3 py-3 text-base transition-[color,border-color,box-shadow,background-color] outline-none placeholder:text-muted-foreground hover:border-foreground/55 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/25 md:text-sm motion-reduce:transition-none",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
