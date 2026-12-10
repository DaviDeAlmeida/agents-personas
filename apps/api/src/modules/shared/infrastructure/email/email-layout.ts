/**
 * Base layout shared by every transactional email: one HTML version and one plain-text version
 * of the same content. Every interpolated value is HTML-escaped here, so templates pass raw strings.
 *
 * Colors come from the palette in .docs/DESIGN.md; dark text keeps WCAG AA contrast on the pastel
 * surfaces. Email clients ignore CSS variables and <style> blocks inconsistently, so styles are inline.
 */

export interface EmailAction {
  label: string;
  url: string;
}

export interface EmailLayoutContent {
  heading: string;
  paragraphs: string[];
  action?: EmailAction;
  footer?: string;
}

export interface RenderedEmail {
  html: string;
  text: string;
}

const COLORS = {
  background: "#f0efeb", // parchment
  surface: "#ffffff",
  border: "#dbe7e4", // mint-cream
  button: "#99c1de", // powder-blue
  text: "#1f2937",
  muted: "#4b5563",
} as const;

const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

const HTML_ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => HTML_ESCAPES[char] ?? char);
}

export function renderEmailLayout(content: EmailLayoutContent): RenderedEmail {
  return { html: renderHtml(content), text: renderText(content) };
}

function renderHtml({ heading, paragraphs, action, footer }: EmailLayoutContent): string {
  const body = paragraphs
    .map(
      (paragraph) =>
        `<p style="margin:0 0 16px;font-size:16px;line-height:24px;color:${COLORS.text};">${escapeHtml(paragraph)}</p>`,
    )
    .join("");

  const button = action
    ? `<p style="margin:24px 0;"><a href="${escapeHtml(action.url)}" style="display:inline-block;padding:12px 20px;border-radius:8px;background:${COLORS.button};color:${COLORS.text};font-size:16px;font-weight:600;text-decoration:none;">${escapeHtml(action.label)}</a></p>` +
      `<p style="margin:0 0 16px;font-size:14px;line-height:20px;color:${COLORS.muted};word-break:break-all;">${escapeHtml(action.url)}</p>`
    : "";

  const footerHtml = footer
    ? `<p style="margin:24px 0 0;font-size:14px;line-height:20px;color:${COLORS.muted};">${escapeHtml(footer)}</p>`
    : "";

  return [
    "<!DOCTYPE html>",
    '<html lang="en">',
    "<head>",
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${escapeHtml(heading)}</title>`,
    "</head>",
    `<body style="margin:0;padding:0;background:${COLORS.background};font-family:${FONT};">`,
    `<div style="width:100%;background:${COLORS.background};padding:24px 0;">`,
    `<main style="box-sizing:border-box;width:100%;max-width:600px;margin:0 auto;padding:32px 24px;background:${COLORS.surface};border:1px solid ${COLORS.border};border-radius:12px;">`,
    `<h1 style="margin:0 0 24px;font-size:24px;line-height:32px;color:${COLORS.text};">${escapeHtml(heading)}</h1>`,
    body,
    button,
    footerHtml,
    "</main>",
    "</div>",
    "</body>",
    "</html>",
  ].join("");
}

function renderText({ heading, paragraphs, action, footer }: EmailLayoutContent): string {
  const blocks = [heading, ...paragraphs];
  if (action) blocks.push(`${action.label}: ${action.url}`);
  if (footer) blocks.push(footer);
  return `${blocks.join("\n\n")}\n`;
}
