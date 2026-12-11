import { ResendConfirmationPage } from "#components/resend-confirmation-page";
import { createFileRoute } from "@tanstack/react-router";
import { redirectIfSignedIn } from "../../lib/route-guards";

export const Route = createFileRoute("/auth/resend-confirmation")({
  // FA06: a valid session goes to /app.
  beforeLoad: redirectIfSignedIn,
  component: ResendConfirmationPage,
});
