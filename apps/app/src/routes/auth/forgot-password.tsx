import { ForgotPasswordPage } from "#components/forgot-password-page";
import { createFileRoute } from "@tanstack/react-router";
import { redirectIfSignedIn } from "../../lib/route-guards";

export const Route = createFileRoute("/auth/forgot-password")({
  // FA06: a valid session goes to /app.
  beforeLoad: redirectIfSignedIn,
  component: ForgotPasswordPage,
});
