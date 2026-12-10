import { Button } from "@repo/ui/components/button";
import { useRouter } from "@tanstack/react-router";
import { useEffect, useRef } from "react";

/**
 * Shown by the /app route while GET /api/v1/auth/me checks the session (006-sign-in RN07):
 * a progress indicator, without any private content.
 */
export function SessionCheckPending() {
  return (
    <main className="flex min-h-dvh items-center justify-center px-4">
      <span role="status" className="flex">
        <span
          aria-hidden="true"
          className="size-9 rounded-full border-[3px] border-mint-cream border-t-powder-blue motion-safe:animate-spin"
        />
        <span className="sr-only">Loading…</span>
      </span>
    </main>
  );
}

/**
 * Shown by the /app route when the session check fails for a reason other than 401 (network or
 * 5xx). Try again repeats the check; the session token is kept.
 */
export function SessionCheckError() {
  const router = useRouter();
  const messageRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    messageRef.current?.focus();
  }, []);

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 px-4 text-center">
      <p
        ref={messageRef}
        tabIndex={-1}
        role="alert"
        className="text-base font-medium text-pretty outline-none"
      >
        Something went wrong. Please try again.
      </p>
      <Button
        type="button"
        size="lg"
        className="h-10"
        onClick={() => {
          void router.invalidate();
        }}
      >
        Try again
      </Button>
    </main>
  );
}
