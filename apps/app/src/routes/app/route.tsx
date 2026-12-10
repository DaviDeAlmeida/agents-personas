import { AppLayout } from "#components/app-layout";
import { SessionCheckError, SessionCheckPending } from "#components/session-check";
import { createFileRoute } from "@tanstack/react-router";
import { requireSession } from "../../lib/route-guards";

/** Layout of the private area: every /app/* route requires a valid session (006-sign-in RN07). */
export const Route = createFileRoute("/app")({
  beforeLoad: requireSession,
  // Show the indicator as soon as the session check starts, instead of a blank page.
  pendingMs: 0,
  pendingComponent: SessionCheckPending,
  errorComponent: SessionCheckError,
  component: AppLayout,
});
