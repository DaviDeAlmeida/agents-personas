import { Button } from "@repo/ui/components/button";
import { CardContent, CardDescription, CardHeader } from "@repo/ui/components/card";
import { getRouteApi, Link } from "@tanstack/react-router";
import { type Ref, useCallback, useEffect, useRef } from "react";
import { useConfirmAccount } from "../hooks/use-confirm-account";
import { useDocumentTitle } from "../hooks/use-document-title";
import { useStartSession } from "../hooks/use-start-session";
import { ApiError } from "../lib/api-client";

type ConfirmState = "confirming" | "invalid" | "error";

const HTTP_BAD_REQUEST = 400;

const HEADING_CLASS = "text-2xl font-semibold tracking-tight text-balance outline-none";

const routeApi = getRouteApi("/auth/confirm-account");

/**
 * /auth/confirm-account: confirms the account of the emailed link as soon as the page opens and
 * goes to /app with the new session. Calls the API once per page load, also under StrictMode
 * (RN06). Without `?token=` it shows the invalid link state and calls nothing (FA01).
 */
export function ConfirmAccountPage() {
  useDocumentTitle("Confirm your account");
  const { token } = routeApi.useSearch();
  const { mutate, status, error } = useConfirmAccount();
  const startSession = useStartSession();
  const started = useRef(false);

  const state: ConfirmState = !token
    ? "invalid"
    : status === "error"
      ? error instanceof ApiError && error.status === HTTP_BAD_REQUEST
        ? "invalid"
        : "error"
      : "confirming";

  const confirm = useCallback(
    (value: string) => {
      mutate(value, {
        onSuccess: (session) => {
          void startSession(session);
        },
      });
    },
    [mutate, startSession],
  );

  useEffect(() => {
    // StrictMode mounts effects twice; the ref survives, so the link is used only once.
    if (!token || started.current) return;
    started.current = true;
    confirm(token);
  }, [confirm, token]);

  // Move focus to the new heading when the state changes, so keyboard and screen reader users
  // follow; the first state keeps the default focus.
  const headingRef = useRef<HTMLHeadingElement>(null);
  const shownState = useRef(state);
  useEffect(() => {
    if (shownState.current === state) return;
    shownState.current = state;
    headingRef.current?.focus();
  }, [state]);

  return (
    <div aria-live="polite" className="flex flex-col gap-6">
      {state === "confirming" ? <Confirming headingRef={headingRef} /> : null}
      {state === "invalid" ? <InvalidLink headingRef={headingRef} /> : null}
      {state === "error" && token ? (
        <GeneralError
          headingRef={headingRef}
          onRetry={() => {
            confirm(token);
          }}
        />
      ) : null}
    </div>
  );
}

interface StateProps {
  headingRef: Ref<HTMLHeadingElement>;
}

function Confirming({ headingRef }: StateProps) {
  return (
    <CardHeader className="flex flex-col items-center gap-5 py-4 text-center">
      <span role="status" className="flex">
        <span
          aria-hidden="true"
          className="size-9 rounded-full border-[3px] border-mint-cream border-t-powder-blue motion-safe:animate-spin"
        />
        <span className="sr-only">Loading</span>
      </span>
      <h1 ref={headingRef} tabIndex={-1} className={HEADING_CLASS}>
        Confirming your account…
      </h1>
    </CardHeader>
  );
}

function InvalidLink({ headingRef }: StateProps) {
  return (
    <>
      <CardHeader>
        <h1 ref={headingRef} tabIndex={-1} className={HEADING_CLASS}>
          This link is invalid or has expired.
        </h1>
      </CardHeader>
      <CardContent>
        <Link
          to="/auth/sign-up"
          className="rounded-sm font-medium text-foreground underline decoration-powder-blue decoration-2 underline-offset-4 transition-colors hover:decoration-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Create an account
        </Link>
      </CardContent>
    </>
  );
}

function GeneralError({ headingRef, onRetry }: StateProps & { onRetry: () => void }) {
  return (
    <>
      <CardHeader className="gap-2">
        <h1 ref={headingRef} tabIndex={-1} className={HEADING_CLASS}>
          Something went wrong.
        </h1>
        <CardDescription className="text-base">Please try again.</CardDescription>
      </CardHeader>
      <CardContent>
        <Button type="button" size="lg" className="h-10 w-full" onClick={onRetry}>
          Try again
        </Button>
      </CardContent>
    </>
  );
}
