import { Link } from "@tanstack/react-router";

export function NotFoundPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-6xl flex-col items-start justify-center gap-4 px-6 py-16">
      <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
        Page not found
      </h1>
      <p className="max-w-prose text-base text-muted-foreground">
        The address you opened doesn’t match any page.
      </p>
      <Link
        to="/app"
        className="mt-2 inline-flex min-h-11 items-center rounded-md bg-primary px-5 font-medium text-primary-foreground transition-colors hover:bg-pale-sky focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
      >
        Go to home
      </Link>
    </main>
  );
}
