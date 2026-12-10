import { cn } from "@repo/ui/lib/utils";
import { Link, type LinkComponentProps } from "@tanstack/react-router";

/** Inline router link of the public pages: underlined in powder blue, with a visible focus ring. */
export function TextLink({ className, ...props }: LinkComponentProps<"a">) {
  return (
    <Link
      className={cn(
        "rounded-sm font-medium text-foreground underline decoration-powder-blue decoration-2 underline-offset-4 transition-colors hover:decoration-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        className,
      )}
      {...props}
    />
  );
}
