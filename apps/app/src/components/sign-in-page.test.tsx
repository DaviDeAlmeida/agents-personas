import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CURRENT_USER_QUERY_KEY } from "../hooks/use-current-user";
import { getSessionToken, setSessionToken } from "../lib/session-token";
import { jsonResponse, renderApp } from "../test/render-app";

const USER = { id: "user-1", firstName: "Ada", lastName: "Lovelace", email: "ada@example.com" };
const SESSION = { sessionToken: "new-session-token", user: USER };
const INVALID_CREDENTIALS = { statusCode: 401, message: "Invalid email or password" };
const NOT_CONFIRMED = { statusCode: 403, message: "Email not confirmed" };
const CONFIRM_NOTICE =
  "Confirm your email before signing in. Check your inbox for the confirmation link.";

async function renderSignIn() {
  const rendered = renderApp("/auth/sign-in");
  await screen.findByRole("heading", { level: 1, name: "Sign in" });
  return rendered;
}

const field = (name: string) => screen.getByLabelText(name);
const submitButton = () => screen.getByRole("button", { name: /sign in|signing in/i });

function fill(email: string, password: string) {
  fireEvent.change(field("Email"), { target: { value: email } });
  fireEvent.change(field("Password"), { target: { value: password } });
}

describe("/auth/sign-in", () => {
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

  it("shows the form inside the public layout, with a link to create an account", async () => {
    await renderSignIn();

    const main = screen.getByRole("main");
    expect(within(main).getByText("Agents Personas")).toBeInTheDocument();
    expect(document.title).toBe("Sign in · Agents Personas");
    expect(field("Email")).toHaveAttribute("type", "email");
    expect(field("Email")).toHaveAttribute("autocomplete", "email");
    expect(field("Password")).toHaveAttribute("type", "password");
    expect(field("Password")).toHaveAttribute("autocomplete", "current-password");
    expect(submitButton()).toHaveTextContent("Sign in");
    expect(screen.getByText("Don't have an account?")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Create one" })).toHaveAttribute(
      "href",
      "/auth/sign-up",
    );
  });

  it("shows field errors, focuses the first one and calls no API (FA08)", async () => {
    await renderSignIn();

    fireEvent.click(submitButton());

    expect(await screen.findByText("Email is required.")).toBeInTheDocument();
    expect(screen.getByText("Password is required.")).toBeInTheDocument();
    expect(field("Email")).toHaveAttribute("aria-invalid", "true");
    expect(field("Email")).toHaveFocus();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects an invalid email without calling the API", async () => {
    await renderSignIn();
    fill("ada@", "anything");

    fireEvent.click(submitButton());

    expect(await screen.findByText("Enter a valid email address.")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("signs in: stores the token, fills the current user and goes to /app (CA06)", async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, SESSION));
    const { router, queryClient } = await renderSignIn();
    fill(" Ada@Example.com ", "Analytical1!");

    fireEvent.click(submitButton());

    expect(await screen.findByRole("heading", { level: 1, name: "Home" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/app");
    expect(getSessionToken()).toBe("new-session-token");
    expect(queryClient.getQueryData(CURRENT_USER_QUERY_KEY)).toEqual(USER);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe("http://api.test/api/v1/auth/sign-in");
    expect(init?.method).toBe("POST");
    expect(JSON.parse(init?.body as string)).toEqual({
      email: "ada@example.com",
      password: "Analytical1!",
    });
  });

  it("shows the loading state while the API answers", async () => {
    fetchMock.mockReturnValue(new Promise<Response>(() => undefined));
    await renderSignIn();
    fill("ada@example.com", "Analytical1!");

    fireEvent.click(submitButton());

    await waitFor(() => {
      expect(submitButton()).toHaveTextContent("Signing in…");
    });
    expect(submitButton()).toBeDisabled();
    expect(submitButton()).toHaveAttribute("aria-busy", "true");
  });

  it("shows Invalid email or password on 401, keeps the email and clears the password (CA06)", async () => {
    fetchMock.mockResolvedValue(jsonResponse(401, INVALID_CREDENTIALS));
    const { router } = await renderSignIn();
    fill("ada@example.com", "wrong-password");

    fireEvent.click(submitButton());

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Invalid email or password.");
    expect(alert).toHaveFocus();
    expect(field("Email")).toHaveValue("ada@example.com");
    expect(field("Password")).toHaveValue("");
    expect(router.state.location.pathname).toBe("/auth/sign-in");
    expect(getSessionToken()).toBeNull();
  });

  it("shows the confirmation notice on 403 (CA06)", async () => {
    fetchMock.mockResolvedValue(jsonResponse(403, NOT_CONFIRMED));
    await renderSignIn();
    fill("ada@example.com", "Analytical1!");

    fireEvent.click(submitButton());

    expect(await screen.findByRole("alert")).toHaveTextContent(CONFIRM_NOTICE);
    expect(field("Email")).toHaveValue("ada@example.com");
  });

  it("links the notice to /auth/resend-confirmation with the typed email, outside the URL (010 CA07)", async () => {
    fetchMock.mockResolvedValue(jsonResponse(403, NOT_CONFIRMED));
    const { router } = await renderSignIn();
    fill("ada@example.com", "Analytical1!");
    fireEvent.click(submitButton());
    const notice = await screen.findByRole("alert");

    fireEvent.click(within(notice).getByRole("link", { name: "Resend confirmation email" }));

    expect(
      await screen.findByRole("heading", { level: 1, name: "Resend confirmation email" }),
    ).toBeInTheDocument();
    expect(field("Email")).toHaveValue("ada@example.com");
    expect(router.state.location.href).toBe("/auth/resend-confirmation");
  });

  it("links the notice with the email as it is typed now", async () => {
    fetchMock.mockResolvedValue(jsonResponse(403, NOT_CONFIRMED));
    await renderSignIn();
    fill("ada@example.com", "Analytical1!");
    fireEvent.click(submitButton());
    const notice = await screen.findByRole("alert");
    fireEvent.change(field("Email"), { target: { value: "grace@example.com" } });

    fireEvent.click(within(notice).getByRole("link", { name: "Resend confirmation email" }));

    await screen.findByRole("heading", { level: 1, name: "Resend confirmation email" });
    expect(field("Email")).toHaveValue("grace@example.com");
  });

  it.each([
    ["a network failure", () => Promise.reject(new TypeError("Failed to fetch"))],
    ["a server error", () => Promise.resolve(jsonResponse(500, { statusCode: 500 }))],
  ])("shows the general error on %s and keeps the email (FA09)", async (_case, respond) => {
    fetchMock.mockImplementation(respond);
    await renderSignIn();
    fill("ada@example.com", "Analytical1!");

    fireEvent.click(submitButton());

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Something went wrong. Please try again.",
    );
    expect(field("Email")).toHaveValue("ada@example.com");
  });

  it("shows the API field errors of a 400 under the fields (FA08)", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(400, {
        statusCode: 400,
        message: "Validation failed",
        errors: [{ field: "email", message: "Enter a valid email address." }],
      }),
    );
    await renderSignIn();
    fill("ada@example.com", "Analytical1!");

    fireEvent.click(submitButton());

    expect(await screen.findByText("Enter a valid email address.")).toBeInTheDocument();
    expect(field("Email")).toHaveFocus();
  });

  it("replaces an earlier error with the new one on the next attempt", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(401, INVALID_CREDENTIALS));
    fetchMock.mockResolvedValueOnce(jsonResponse(403, NOT_CONFIRMED));
    await renderSignIn();
    fill("ada@example.com", "wrong");
    fireEvent.click(submitButton());
    await screen.findByText("Invalid email or password.");

    fill("ada@example.com", "Analytical1!");
    fireEvent.click(submitButton());

    expect(await screen.findByText(CONFIRM_NOTICE)).toBeInTheDocument();
    expect(screen.queryByText("Invalid email or password.")).not.toBeInTheDocument();
    expect(screen.getAllByRole("alert")).toHaveLength(1);
  });

  describe("with a stored session (CA07, RN08)", () => {
    it.each(["/auth/sign-in", "/auth/sign-up"])(
      "goes from %s to /app when /auth/me accepts the token",
      async (path) => {
        setSessionToken("valid-token");
        fetchMock.mockResolvedValue(jsonResponse(200, USER));
        const { router } = renderApp(path);

        expect(await screen.findByRole("heading", { level: 1, name: "Home" })).toBeInTheDocument();
        expect(router.state.location.pathname).toBe("/app");
      },
    );

    it("opens the page and removes the token when /auth/me answers 401", async () => {
      setSessionToken("revoked-token");
      fetchMock.mockResolvedValue(jsonResponse(401, { statusCode: 401, message: "Unauthorized" }));
      const { router } = renderApp("/auth/sign-in");

      expect(await screen.findByRole("heading", { level: 1, name: "Sign in" })).toBeVisible();
      expect(router.state.location.pathname).toBe("/auth/sign-in");
      expect(getSessionToken()).toBeNull();
    });

    it("keeps /auth/confirm-account open with a session", async () => {
      setSessionToken("valid-token");
      fetchMock.mockResolvedValue(jsonResponse(400, { statusCode: 400 }));
      const { router } = renderApp("/auth/confirm-account");

      expect(
        await screen.findByRole("heading", { name: "This link is invalid or has expired." }),
      ).toBeInTheDocument();
      expect(router.state.location.pathname).toBe("/auth/confirm-account");
    });
  });

  it("links /auth/sign-up to /auth/sign-in", async () => {
    const { router } = renderApp("/auth/sign-up");
    await screen.findByRole("heading", { level: 1, name: "Create your account" });
    expect(screen.getByText("Already have an account?")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("link", { name: "Sign in" }));

    expect(await screen.findByRole("heading", { level: 1, name: "Sign in" })).toBeVisible();
    expect(router.state.location.pathname).toBe("/auth/sign-in");
  });

  describe("after a password reset (009-reset-password)", () => {
    const RESET_MESSAGE = "Your password has been reset. Sign in with your new password.";

    it("shows the success status above the form", async () => {
      renderApp("/auth/sign-in?reset=success");

      const status = await screen.findByRole("status");
      expect(status).toHaveTextContent(RESET_MESSAGE);
      expect(status.compareDocumentPosition(field("Email"))).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    });

    it.each([
      ["opened directly", "/auth/sign-in"],
      ["with another reset value", "/auth/sign-in?reset=other"],
    ])("shows no success status when %s", async (_case, path) => {
      renderApp(path);
      await screen.findByRole("heading", { level: 1, name: "Sign in" });

      expect(screen.queryByText(RESET_MESSAGE)).not.toBeInTheDocument();
    });

    it("still goes to /app with a valid session", async () => {
      setSessionToken("valid-token");
      fetchMock.mockResolvedValue(jsonResponse(200, USER));
      const { router } = renderApp("/auth/sign-in?reset=success");

      expect(await screen.findByRole("heading", { level: 1, name: "Home" })).toBeInTheDocument();
      expect(router.state.location.pathname).toBe("/app");
    });
  });
});
