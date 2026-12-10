import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setSessionToken } from "../lib/session-token";
import { jsonResponse, renderApp } from "../test/render-app";

const NEUTRAL_RESPONSE = {
  message: "If an account exists for this email, we sent a password reset link.",
};
const USER = { id: "user-1", firstName: "Ada", lastName: "Lovelace", email: "ada@example.com" };

async function renderForgotPassword() {
  const rendered = renderApp("/auth/forgot-password");
  await screen.findByRole("heading", { level: 1, name: "Forgot your password?" });
  return rendered;
}

const emailInput = () => screen.getByLabelText("Email");
const submitButton = () => screen.getByRole("button", { name: /send reset link|sending/i });

function submit(email: string) {
  fireEvent.change(emailInput(), { target: { value: email } });
  fireEvent.click(submitButton());
}

describe("/auth/forgot-password", () => {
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

  it("shows the form inside the public layout", async () => {
    await renderForgotPassword();

    const main = screen.getByRole("main");
    expect(within(main).getByText("Agents Personas")).toBeInTheDocument();
    expect(document.title).toBe("Forgot password · Agents Personas");
    expect(
      screen.getByText("Enter your email and we'll send you a link to reset your password."),
    ).toBeInTheDocument();
    expect(emailInput()).toHaveAttribute("type", "email");
    expect(emailInput()).toHaveAttribute("autocomplete", "email");
    expect(submitButton()).toHaveTextContent("Send reset link");
    expect(screen.getByRole("link", { name: "Back to sign in" })).toHaveAttribute(
      "href",
      "/auth/sign-in",
    );
  });

  it.each([
    ["an empty email", "", "Email is required."],
    ["an invalid email", "ada@", "Enter a valid email address."],
  ])("shows the field error for %s and calls no API (CA07)", async (_case, value, message) => {
    await renderForgotPassword();

    submit(value);

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(emailInput()).toHaveAttribute("aria-invalid", "true");
    expect(emailInput()).toHaveAccessibleDescription(message);
    expect(emailInput()).toHaveFocus();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends the normalized email and shows Check your email (CA06)", async () => {
    fetchMock.mockResolvedValue(jsonResponse(202, NEUTRAL_RESPONSE));
    await renderForgotPassword();

    submit(" Ada@Example.com ");

    const heading = await screen.findByRole("heading", { level: 1, name: "Check your email" });
    expect(heading).toHaveFocus();
    expect(heading.nextElementSibling).toHaveTextContent(
      "If an account exists for ada@example.com, you'll receive a password reset link. The link expires in 1 hour.",
    );
    expect(screen.queryByLabelText("Email")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to sign in" })).toHaveAttribute(
      "href",
      "/auth/sign-in",
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe("http://api.test/api/v1/auth/forgot-password");
    expect(init?.method).toBe("POST");
    expect(JSON.parse(init?.body as string)).toEqual({ email: "ada@example.com" });
  });

  it("disables the button while the request is sent", async () => {
    let respond: (response: Response) => void = () => undefined;
    fetchMock.mockReturnValue(
      new Promise((resolve) => {
        respond = resolve;
      }),
    );
    await renderForgotPassword();

    submit("ada@example.com");

    await waitFor(() => {
      expect(submitButton()).toHaveTextContent("Sending…");
    });
    expect(submitButton()).toHaveAttribute("aria-busy", "true");
    expect(submitButton()).toBeDisabled();

    respond(jsonResponse(202, NEUTRAL_RESPONSE));
    expect(await screen.findByRole("heading", { name: "Check your email" })).toBeInTheDocument();
  });

  it.each([
    ["a server error", () => Promise.resolve(jsonResponse(500, { statusCode: 500 }))],
    ["a network error", () => Promise.reject(new TypeError("Failed to fetch"))],
  ])("keeps the email and shows a general error on %s (FA05)", async (_, response) => {
    fetchMock.mockImplementation(response);
    await renderForgotPassword();

    submit("ada@example.com");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Something went wrong. Please try again.",
    );
    expect(emailInput()).toHaveValue("ada@example.com");
    expect(submitButton()).toBeEnabled();
  });

  it("shows the API field error of a 400 under the field", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(400, {
        statusCode: 400,
        message: "Validation failed",
        errors: [{ field: "email", message: "Must be 254 characters or fewer." }],
      }),
    );
    await renderForgotPassword();

    submit("ada@example.com");

    expect(await screen.findByText("Must be 254 characters or fewer.")).toBeInTheDocument();
    expect(emailInput()).toHaveFocus();
    expect(screen.queryByText("Something went wrong. Please try again.")).not.toBeInTheDocument();
  });

  it("goes to /app with a valid session (CA07, FA06)", async () => {
    setSessionToken("valid-token");
    fetchMock.mockResolvedValue(jsonResponse(200, USER));
    const { router } = renderApp("/auth/forgot-password");

    expect(await screen.findByRole("heading", { level: 1, name: "Home" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/app");
  });

  it("is reached from Forgot password? on /auth/sign-in (CA06)", async () => {
    const { router } = renderApp("/auth/sign-in");
    await screen.findByRole("heading", { level: 1, name: "Sign in" });

    fireEvent.click(screen.getByRole("link", { name: "Forgot password?" }));

    expect(
      await screen.findByRole("heading", { level: 1, name: "Forgot your password?" }),
    ).toBeVisible();
    expect(router.state.location.pathname).toBe("/auth/forgot-password");
  });
});
