import { ConfirmAccountPage } from "#components/confirm-account-page";
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

/**
 * `?token=` of the confirmation link. The router parses search values as JSON, so a token made
 * only of digits arrives as a number; anything else that is not a non-empty string counts as no
 * token (FA01).
 */
const confirmAccountSearchSchema = z.object({
  token: z
    .union([z.string(), z.number()])
    .transform((value) => String(value))
    .refine((value) => value.length > 0)
    .optional()
    .catch(undefined),
});

export const Route = createFileRoute("/auth/confirm-account")({
  validateSearch: confirmAccountSearchSchema,
  component: ConfirmAccountPage,
});
