import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CURRENT_USER_QUERY_KEY } from "../hooks/use-current-user";
import { setSessionToken } from "../lib/session-token";
import { jsonResponse, renderApp } from "../test/render-app";

const PASSWORD = "Engine#2026";
const USER = { id: "user-1", firstName: "Ada", lastName: "Lovelace", email: "ada@example.com" };
const RESET_RESPONSE = { message: "Your password has been reset." };
const INVALID_LINK = { statusCode: 400, message: "Invalid or expired link" };
const SUCCESS_MESSAGE = "Your password has been reset. Sign in with your new password.";
const INVALID_HEADING = "This link is invalid or has expired.";

async function renderResetPassword(path = "/auth/reset-password?token=abc") {
  const rendered = renderApp(path);
  await screen.findByRole("heading", { level: 1, name: "Reset your password" });
  return rendered;
}

const passwordInput = () => screen.getByLabelText("New password");
const confirmationInput = () => screen.getByLabelText("Confirm new password");
const submitButton = () => screen.getByRole("button", { name: /reset password|resetting/i });

function submit(password: string, confirmation: string) {
  fireEvent.change(passwordInput(), { target: { value: password } });
  fireEvent.change(confirmationInput(), { target: { value: confirmation } });
  fireEvent.click(submitButton());
}

describe("/auth/reset-password", () => {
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
    await renderResetPassword();

    expect(within(screen.getByRole("main")).getByText("Agents Personas")).toBeInTheDocument();
    expect(document.title).toBe("Reset password · Agents Personas");
    expect(passwordInput()).toHaveAttribute("type", "password");
    expect(passwordInput()).toHaveAttribute("autocomplete", "new-password");
    expect(passwordInput()).toHaveAccessibleDescription(
      "At least 8 characters, with an uppercase letter, a number and a symbol.",
    );
    expect(confirmationInput()).toHaveAttribute("type", "password");
    expect(confirmationInput()).toHaveAttribute("autocomplete", "new-password");
    expect(submitButton()).toHaveTextContent("Reset password");
  });

  it("shows the field errors of an empty form and calls no API", async () => {
    await renderResetPassword();

    submit("", "");

    expect(await screen.findByText("Password is required.")).toBeInTheDocument();
    expect(screen.getByText("Confirm your new password.")).toBeInTheDocument();
    expect(passwordInput()).toHaveFocus();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("shows the password policy error and calls no API", async () => {
    await renderResetPassword();

    submit("password1", "password1");

    expect(
      await screen.findByText("Password must include an uppercase letter, a number and a symbol."),
    ).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("shows Passwords don't match on the confirmation and calls no API (CA07)", async () => {
    await renderResetPassword();

    submit(PASSWORD, `${PASSWORD}x`);

    expect(await screen.findByText("Passwords don't match.")).toBeInTheDocument();
    expect(confirmationInput()).toHaveAttribute("aria-invalid", "true");
    expect(confirmationInput()).toHaveAccessibleDescription("Passwords don't match.");
    expect(confirmationInput()).toHaveFocus();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("resets, removes the session, clears the cache and goes to sign-in with the message (CA06)", async () => {
    setSessionToken("old-session-token");
    fetchMock.mockImplementation((input) =>
      Promise.resolve(
        (input as string).endsWith("/auth/me")
          ? jsonResponse(401, { statusCode: 401, message: "Unauthorized" })
          : jsonResponse(200, RESET_RESPONSE),
      ),
    );
    const { history, queryClient } = await renderResetPassword();
    queryClient.setQueryData(CURRENT_USER_QUERY_KEY, USER);

    submit(PASSWORD, PASSWORD);

    expect(await screen.findByRole("status")).toHaveTextContent(SUCCESS_MESSAGE);
    expect(screen.getByRole("heading", { level: 1, name: "Sign in" })).toBeInTheDocument();
    expect(history.location.pathname).toBe("/auth/sign-in");
    expect(history.length).toBe(1);
    expect(localStorage.getItem("sessionToken")).toBeNull();
    expect(queryClient.getQueryData(CURRENT_USER_QUERY_KEY)).toBeUndefined();

    const resetCall = fetchMock.mock.calls.find(([url]) =>
      (url as string).endsWith("/auth/reset-password"),
    );
    const [url, init] = resetCall ?? [];
    expect(url).toBe("http://api.test/api/v1/auth/reset-password");
    expect(init?.method).toBe("POST");
    expect(JSON.parse(init?.body as string)).toEqual({
      token: "abc",
      password: PASSWORD,
      passwordConfirmation: PASSWORD,
    });
  });

  it("sends a token made only of digits as a string", async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, RESET_RESPONSE));
    await renderResetPassword("/auth/reset-password?token=12345");

    submit(PASSWORD, PASSWORD);

    await screen.findByRole("status");
    const [, init] = fetchMock.mock.calls[0] ?? [];
    expect(JSON.parse(init?.body as string)).toMatchObject({ token: "12345" });
  });

  it("disables the button while the request is sent", async () => {
    fetchMock.mockReturnValue(new Promise<Response>(() => undefined));
    await renderResetPassword();

    submit(PASSWORD, PASSWORD);

    await waitFor(() => {
      expect(submitButton()).toHaveTextContent("Resetting…");
    });
    expect(submitButton()).toHaveAttribute("aria-busy", "true");
    expect(submitButton()).toBeDisabled();
  });

  it("shows the invalid link state without a form when the URL has no token (FA01, CA07)", async () => {
    renderApp("/auth/reset-password");

    const title = await screen.findByRole("heading", { level: 1, name: INVALID_HEADING });
    expect(title).toBeInTheDocument();
    expect(screen.queryByLabelText("New password")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Request a new link" })).toHaveAttribute(
      "href",
      "/auth/forgot-password",
    );
    expect(document.title).toBe("Reset password · Agents Personas");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("shows the invalid link state when the API refuses the token (FA02, CA07)", async () => {
    fetchMock.mockResolvedValue(jsonResponse(400, INVALID_LINK));
    await renderResetPassword();

    submit(PASSWORD, PASSWORD);

    const title = await screen.findByRole("heading", { level: 1, name: INVALID_HEADING });
    await waitFor(() => {
      expect(title).toHaveFocus();
    });
    expect(screen.queryByLabelText("New password")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Request a new link" })).toHaveAttribute(
      "href",
      "/auth/forgot-password",
    );
  });

  it("shows the API field errors of a 400 under the fields", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(400, {
        statusCode: 400,
        message: "Validation failed",
        errors: [{ field: "passwordConfirmation", message: "Passwords don't match." }],
      }),
    );
    await renderResetPassword();

    submit(PASSWORD, PASSWORD);

    expect(await screen.findByText("Passwords don't match.")).toBeInTheDocument();
    expect(confirmationInput()).toHaveFocus();
  });

  it.each([
    ["a server error", () => Promise.resolve(jsonResponse(500, { statusCode: 500 }))],
    ["a network error", () => Promise.reject(new TypeError("Failed to fetch"))],
  ])("keeps the fields and shows a general error on %s (FA06)", async (_, response) => {
    fetchMock.mockImplementation(response);
    await renderResetPassword();

    submit(PASSWORD, PASSWORD);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Something went wrong. Please try again.",
    );
    expect(passwordInput()).toHaveValue(PASSWORD);
    expect(confirmationInput()).toHaveValue(PASSWORD);
    expect(submitButton()).toBeEnabled();
  });

  it("opens with a valid session instead of going to /app (FA07)", async () => {
    setSessionToken("valid-token");
    fetchMock.mockResolvedValue(jsonResponse(200, USER));
    const { router } = await renderResetPassword();

    expect(router.state.location.pathname).toBe("/auth/reset-password");
  });
});
