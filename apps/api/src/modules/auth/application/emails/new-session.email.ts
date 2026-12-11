import type { EmailMessage } from "../../../shared/domain/email-service.js";
import { renderEmailLayout } from "../../../shared/infrastructure/email/email-layout.js";

export interface NewSessionEmailInput {
  to: string;
  firstName: string;
  signedInAt: Date;
  /** `User-Agent` of the sign-in request. Goes only into the email, never into logs. */
  userAgent: string | undefined;
}

const UNKNOWN_DEVICE = "Unknown device";

/** First match wins: Edge and Opera also announce Chrome, and Chrome also announces Safari. */
const BROWSERS: readonly (readonly [name: string, pattern: RegExp])[] = [
  ["Edge", /\bEdg(?:e|A|iOS)?\//],
  ["Opera", /\b(?:OPR|Opera)\//],
  ["Firefox", /\b(?:Firefox|FxiOS)\//],
  ["Chrome", /\b(?:Chrome|CriOS)\//],
  ["Safari", /\bVersion\/[\d.]+.*\bSafari\//],
];

/** First match wins: iOS announces "like Mac OS X" and Android announces Linux. */
const SYSTEMS: readonly (readonly [name: string, pattern: RegExp])[] = [
  ["iOS", /\b(?:iPhone|iPad|iPod)\b/],
  ["Android", /\bAndroid\b/],
  ["Windows", /\bWindows\b/],
  ["ChromeOS", /\bCrOS\b/],
  ["macOS", /\bMac OS X\b|\bMacintosh\b/],
  ["Linux", /\bLinux\b/],
];

function firstMatch(
  entries: readonly (readonly [string, RegExp])[],
  userAgent: string,
): string | undefined {
  return entries.find(([, pattern]) => pattern.test(userAgent))?.[0];
}

/** "Chrome on Windows", "Firefox", "Android"..., or "Unknown device" (006-sign-in, e-mail). */
export function describeDevice(userAgent: string | undefined): string {
  if (!userAgent) return UNKNOWN_DEVICE;
  const browser = firstMatch(BROWSERS, userAgent);
  const system = firstMatch(SYSTEMS, userAgent);
  if (browser && system) return `${browser} on ${system}`;
  return browser ?? system ?? UNKNOWN_DEVICE;
}

const DATE_FORMAT = new Intl.DateTimeFormat("en-US", {
  timeZone: "UTC",
  month: "long",
  day: "numeric",
  year: "numeric",
});
const TIME_FORMAT = new Intl.DateTimeFormat("en-US", {
  timeZone: "UTC",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** "December 9, 2026 at 14:32 UTC": the time of an account event in the auth emails. */
export function formatUtcDateTime(date: Date): string {
  return `${DATE_FORMAT.format(date)} at ${TIME_FORMAT.format(date)} UTC`;
}

/**
 * `new-session`: tells the owner that their account was signed in and that the other sessions
 * were closed. No links with tokens.
 */
export function newSessionEmail({
  to,
  firstName,
  signedInAt,
  userAgent,
}: NewSessionEmailInput): EmailMessage {
  const { html, text } = renderEmailLayout({
    heading: "New sign-in to your account",
    paragraphs: [
      `Hi ${firstName},`,
      `Your Agents Personas account was signed in on ${formatUtcDateTime(signedInAt)}.`,
      `Device: ${describeDevice(userAgent)}.`,
      "Any other sessions were signed out.",
    ],
    footer: "If this wasn't you, reset your password from the sign-in page.",
  });
  return {
    to,
    subject: "New sign-in to your Agents Personas account",
    html,
    text,
    template: "new-session",
  };
}
