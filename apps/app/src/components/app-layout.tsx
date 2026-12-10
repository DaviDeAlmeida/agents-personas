import { Button } from "@repo/ui/components/button";
import { Outlet } from "@tanstack/react-router";
import { useLeaveOnUnauthorized } from "../hooks/use-leave-on-unauthorized";
import { useSignOut } from "../hooks/use-sign-out";

const MAIN_CONTENT_ID = "main-content";

/**
 * Layout of the private area (/app/*): header with the product name, the Sign out button and the
 * main content. The route only renders it with a valid session (`requireSession`), and it leaves
 * for /auth/sign-in when a request answers 401 (`useLeaveOnUnauthorized`).
 */
export function AppLayout() {
  useLeaveOnUnauthorized();
  const { signOut, isPending } = useSignOut();

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href={`#${MAIN_CONTENT_ID}`}
        className="sr-only rounded-md bg-primary px-4 py-2 font-medium text-primary-foreground focus-visible:not-sr-only focus-visible:absolute focus-visible:top-3 focus-visible:left-3 focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
      >
        Skip to content
      </a>
      <header className="border-b border-border">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-6">
          <span translate="no" className="truncate text-lg font-semibold tracking-tight">
            Agents Personas
          </span>
          <Button
            variant="secondary"
            onClick={signOut}
            disabled={isPending}
            aria-busy={isPending || undefined}
          >
            {isPending ? "Signing out…" : "Sign out"}
          </Button>
        </div>
      </header>
      <main
        id={MAIN_CONTENT_ID}
        tabIndex={-1}
        className="mx-auto w-full max-w-6xl flex-1 px-6 py-10 outline-none"
      >
        <Outlet />
      </main>
    </div>
  );
}
