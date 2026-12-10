import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setSessionToken } from "../lib/session-token";
import { jsonResponse, renderApp } from "../test/render-app";

const NEUTRAL_RESPONSE = {
  message: "If your account still needs confirmation, we sent a new link.",
};
const USER = { id: "user-1", firstName: "Ada", lastName: "Lovelace", email: "ada@example.com" };

async function renderResend() {
  const rendered = renderApp("/auth/resend-confirmation");
  await screen.findByRole("heading", { level: 1, name: "Resend confirmation email" });
  return rendered;
}

const emailField = () => screen.getByLabelText("Email");
const submitButton = () => screen.getByRole("button", { name: /send new link|sending/i });

describe("/auth/resend-confirmation", () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    localStorage.clear();
    vi.stubEnv("VITE_API_URL", "http://api.test");
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("shows the form inside the public layout, with a link back to sign in", async () => {
    await renderResend();

    const main = screen.getByRole("main");
    expect(within(main).getByText("Agents Personas")).toBeInTheDocument();
    expect(document.title).toBe("Resend confirmation · Agents Personas");
    expect(
      screen.getByText(
        "Enter the email you signed up with and we'll send you a new confirmation link.",
      ),
    ).toBeInTheDocument();
    expect(emailField()).toHaveAttribute("type", "email");
    expect(emailField()).toHaveAttribute("autocomplete", "email");
    expect(emailField()).toHaveValue("");
    expect(submitButton()).toHaveTextContent("Send new link");
    expect(screen.getByRole("link", { name: "Back to sign in" })).toHaveAttribute(
      "href",
      "/auth/sign-in",
    );
  });

  it.each([
    ["", "Email is required."],
    ["not-an-email", "Enter a valid email address."],
  ])("shows a field error for %j without calling the API (CA05)", async (value, message) => {
    await renderResend();
    fireEvent.change(emailField(), { target: { value } });

    fireEvent.click(submitButton());

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(emailField()).toHaveAttribute("aria-invalid", "true");
    expect(emailField()).toHaveFocus();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends the normalized email and shows Check your email with it (CA05)", async () => {
    fetchMock.mockResolvedValue(jsonResponse(202, NEUTRAL_RESPONSE));
    await renderResend();
    fireEvent.change(emailField(), { target: { value: " Ada@Example.com " } });

    fireEvent.click(submitButton());

    const heading = await screen.findByRole("heading", { level: 1, name: "Check your email" });
    expect(heading).toHaveFocus();
    expect(heading.nextElementSibling).toHaveTextContent(
      "If ada@example.com still needs confirmation, you'll receive a new link. The link expires in 24 hours.",
    );
    expect(screen.queryByLabelText("Email")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to sign in" })).toHaveAttribute(
      "href",
      "/auth/sign-in",
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe("http://api.test/api/v1/auth/resend-confirmation");
    expect(init?.method).toBe("POST");
    expect(JSON.parse(init?.body as string)).toEqual({ email: "ada@example.com" });
  });

  it("disables the button while sending", async () => {
    let respond: (response: Response) => void = () => undefined;
    fetchMock.mockReturnValue(
      new Promise((resolve) => {
        respond = resolve;
      }),
    );
    await renderResend();
    fireEvent.change(emailField(), { target: { value: "ada@example.com" } });

    fireEvent.click(submitButton());

    await waitFor(() => {
      expect(submitButton()).toHaveTextContent("Sending…");
    });
    expect(submitButton()).toBeDisabled();
    expect(submitButton()).toHaveAttribute("aria-busy", "true");
    respond(jsonResponse(202, NEUTRAL_RESPONSE));
    await screen.findByRole("heading", { level: 1, name: "Check your email" });
  });

  it.each([
    ["a network failure", () => Promise.reject(new TypeError("Failed to fetch"))],
    ["a server error", () => Promise.resolve(jsonResponse(500, { statusCode: 500 }))],
  ])("shows the general error on %s and keeps the email (FA05)", async (_case, respond) => {
    fetchMock.mockImplementation(respond);
    await renderResend();
    fireEvent.change(emailField(), { target: { value: "ada@example.com" } });

    fireEvent.click(submitButton());

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Something went wrong. Please try again.",
    );
    expect(emailField()).toHaveValue("ada@example.com");
  });

  it("shows the API field error of a 400 under the field (FA04)", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(400, {
        statusCode: 400,
        message: "Validation failed",
        errors: [{ field: "email", message: "Enter a valid email address." }],
      }),
    );
    await renderResend();
    fireEvent.change(emailField(), { target: { value: "ada@example.com" } });

    fireEvent.click(submitButton());

    expect(await screen.findByText("Enter a valid email address.")).toBeInTheDocument();
    expect(emailField()).toHaveFocus();
  });

  it("goes to /app with a valid session (CA07, FA06)", async () => {
    setSessionToken("valid-token");
    fetchMock.mockResolvedValue(jsonResponse(200, USER));

    const { router } = renderApp("/auth/resend-confirmation");

    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/app");
    });
  });
});
