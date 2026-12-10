import { SignInPage } from "#components/sign-in-page";
import { createFileRoute } from "@tanstack/react-router";
import { redirectIfSignedIn } from "../../lib/route-guards";

export const Route = createFileRoute("/auth/sign-in")({
  // RN08: a valid session goes to /app.
  beforeLoad: redirectIfSignedIn,
  component: SignInPage,
});
