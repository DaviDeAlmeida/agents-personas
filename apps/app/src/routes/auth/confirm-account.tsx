import { ConfirmAccountPage } from "#components/confirm-account-page";
import { createFileRoute } from "@tanstack/react-router";
import { linkTokenSearchSchema } from "../../lib/link-token-search";

export const Route = createFileRoute("/auth/confirm-account")({
  // `?token=` of the confirmation link; without one the page shows the invalid link state (FA01).
  validateSearch: linkTokenSearchSchema,
  component: ConfirmAccountPage,
});
