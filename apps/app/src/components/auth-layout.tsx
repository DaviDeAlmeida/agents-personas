import { Card } from "@repo/ui/components/card";
import { Outlet } from "@tanstack/react-router";

/**
 * Public layout of /auth/* (sign-up, sign-in, confirm-account, ...): the product name above a
 * centered card, at most 400 px wide, inside <main>. Each page renders its content into the card
 * (CardHeader, CardContent, ...).
 */
export function AuthLayout() {
  return (
    <div className="flex min-h-dvh flex-col items-center px-4 py-10 sm:justify-center sm:py-16">
      <main className="flex w-full max-w-[400px] flex-col gap-6">
        <p
          translate="no"
          className="flex items-center justify-center gap-3 text-lg font-semibold tracking-tight"
        >
          <PersonasMark />
          Agents Personas
        </p>
        <Card className="gap-6 py-6 shadow-sm [--card-spacing:--spacing(6)]">
          <Outlet />
        </Card>
      </main>
    </div>
  );
}

/** Three overlapping pastel circles: one per persona. Decorative. */
function PersonasMark() {
  return (
    <span aria-hidden="true" className="flex">
      <span className="size-4 rounded-full bg-petal-frost ring-2 ring-background" />
      <span className="-ml-1.5 size-4 rounded-full bg-light-cyan ring-2 ring-background" />
      <span className="-ml-1.5 size-4 rounded-full bg-powder-blue ring-2 ring-background" />
    </span>
  );
}
