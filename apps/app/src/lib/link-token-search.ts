import { z } from "zod";

/**
 * `validateSearch` of the pages opened from an emailed single-use link (`?token=`), e.g.
 * /auth/confirm-account and /auth/reset-password. The router parses search values as JSON, so a
 * token made only of digits arrives as a number; anything else that is not a non-empty string
 * counts as no token, and the page shows its invalid link state.
 */
export const linkTokenSearchSchema = z.object({
  token: z
    .union([z.string(), z.number()])
    .transform((value) => String(value))
    .refine((value) => value.length > 0)
    .optional()
    .catch(undefined),
});
