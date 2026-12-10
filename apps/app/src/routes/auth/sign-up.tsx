import { SignUpPage } from "#components/sign-up-page";
import { createFileRoute } from "@tanstack/react-router";
import { redirectIfSignedIn } from "../../lib/route-guards";

export const Route = createFileRoute("/auth/sign-up")({
  // 006-sign-in RN08: a valid session goes to /app.
  beforeLoad: redirectIfSignedIn,
  component: SignUpPage,
});
