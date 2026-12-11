import { ResetPasswordPage } from "#components/reset-password-page";
import { createFileRoute } from "@tanstack/react-router";
import { linkTokenSearchSchema } from "../../lib/link-token-search";

/**
 * `?token=` of the reset link; without one the page shows the invalid link state (FA01). No
 * redirectIfSignedIn: the page also works with a session (FA07).
 */
export const Route = createFileRoute("/auth/reset-password")({
  validateSearch: linkTokenSearchSchema,
  component: ResetPasswordPage,
});
