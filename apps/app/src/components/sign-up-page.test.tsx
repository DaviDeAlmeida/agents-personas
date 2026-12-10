import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory } from "@tanstack/react-router";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../app";
import { createAppRouter } from "../router";

const NEUTRAL_RESPONSE = { message: "Check your email to confirm your account." };

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

async function renderSignUp() {
  const router = createAppRouter({
    history: createMemoryHistory({ initialEntries: ["/auth/sign-up"] }),
  });
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <App router={router} />
    </QueryClientProvider>,
  );
  await screen.findByRole("heading", { level: 1, name: "Create your account" });
}

const field = (name: string) => screen.getByLabelText(name);
const submitButton = () => screen.getByRole("button", { name: /create account|creating account/i });

function fillValidForm(overrides: Partial<Record<string, string>> = {}) {
  const values = {
    "First name": " Ada ",
    "Last name": "Lovelace",
    Email: " Ada@Example.com ",
    Password: "Analytical1!",
    ...overrides,
  };
  for (const [label, value] of Object.entries(values)) {
    fireEvent.change(field(label), { target: { value } });
  }
}

describe("/auth/sign-up", () => {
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

  it("shows the form inside the public layout, with labelled fields in order", async () => {
    await renderSignUp();

    const main = screen.getByRole("main");
    expect(within(main).getByText("Agents Personas")).toBeInTheDocument();
    expect(document.title).toBe("Create your account · Agents Personas");

    const inputs = within(main).getAllByRole("textbox");
    expect(inputs.map((input) => input.getAttribute("autocomplete"))).toEqual([
      "given-name",
      "family-name",
      "email",
    ]);
    expect(field("First name")).toBe(inputs[0]);
    expect(field("Last name")).toBe(inputs[1]);
    expect(field("Email")).toHaveAttribute("type", "email");
    expect(field("Password")).toHaveAttribute("type", "password");
    expect(field("Password")).toHaveAttribute("autocomplete", "new-password");
    expect(field("Password")).toHaveAccessibleDescription(
      "At least 8 characters, with an uppercase letter, a number and a symbol.",
    );
    expect(submitButton()).toHaveTextContent("Create account");
  });

  it("shows an error under each empty field, focuses the first one and calls no API (CA07)", async () => {
    await renderSignUp();

    fireEvent.click(submitButton());

    expect(await screen.findByText("First name is required.")).toBeInTheDocument();
    expect(screen.getByText("Last name is required.")).toBeInTheDocument();
    expect(screen.getByText("Email is required.")).toBeInTheDocument();
    expect(screen.getByText("Password must be at least 8 characters.")).toBeInTheDocument();
    expect(field("First name")).toHaveAttribute("aria-invalid", "true");
    expect(field("First name")).toHaveAccessibleDescription("First name is required.");
    expect(field("First name")).toHaveFocus();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects a weak password without calling the API (CA07)", async () => {
    await renderSignUp();
    fillValidForm({ Password: "password1" });

    fireEvent.click(submitButton());

    expect(
      await screen.findByText("Password must include an uppercase letter, a number and a symbol."),
    ).toBeInTheDocument();
    expect(field("Password")).toHaveFocus();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends the normalized data and shows Check your email with the email (CA07)", async () => {
    fetchMock.mockResolvedValue(jsonResponse(202, NEUTRAL_RESPONSE));
    await renderSignUp();
    fillValidForm();

    fireEvent.click(submitButton());

    const heading = await screen.findByRole("heading", { level: 1, name: "Check your email" });
    expect(heading).toHaveFocus();
    expect(heading.nextElementSibling).toHaveTextContent(
      "We sent a confirmation link to ada@example.com. The link expires in 24 hours.",
    );
    expect(screen.queryByLabelText("Email")).not.toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe("http://api.test/api/v1/auth/sign-up");
    expect(init?.method).toBe("POST");
    expect(JSON.parse(init?.body as string)).toEqual({
      firstName: "Ada",
      lastName: "Lovelace",
      email: "ada@example.com",
      password: "Analytical1!",
    });
  });

  it("disables the button while the account is being created", async () => {
    let respond: (response: Response) => void = () => undefined;
    fetchMock.mockReturnValue(
      new Promise((resolve) => {
        respond = resolve;
      }),
    );
    await renderSignUp();
    fillValidForm();

    fireEvent.click(submitButton());

    await waitFor(() => {
      expect(submitButton()).toHaveTextContent("Creating account…");
    });
    expect(submitButton()).toHaveAttribute("aria-busy", "true");
    expect(submitButton()).toBeDisabled();

    respond(jsonResponse(202, NEUTRAL_RESPONSE));
    expect(await screen.findByRole("heading", { name: "Check your email" })).toBeInTheDocument();
  });

  it.each([
    ["a server error", () => Promise.resolve(jsonResponse(500, { statusCode: 500 }))],
    ["a network error", () => Promise.reject(new TypeError("Failed to fetch"))],
  ])("keeps the data and shows a general error on %s (FA05)", async (_, response) => {
    fetchMock.mockImplementation(response);
    await renderSignUp();
    fillValidForm();

    fireEvent.click(submitButton());

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Something went wrong. Please try again.",
    );
    // type="email" inputs drop the spaces at the ends of their value.
    expect(field("Email")).toHaveValue("Ada@Example.com");
    expect(field("Password")).toHaveValue("Analytical1!");
    expect(submitButton()).toBeEnabled();
  });

  it("shows the API validation errors under the fields (RN10)", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(400, {
        statusCode: 400,
        message: "Validation failed",
        errors: [{ field: "email", message: "Enter a valid email address." }],
      }),
    );
    await renderSignUp();
    fillValidForm();

    fireEvent.click(submitButton());

    expect(await screen.findByText("Enter a valid email address.")).toBeInTheDocument();
    expect(field("Email")).toHaveAttribute("aria-invalid", "true");
    expect(field("Email")).toHaveFocus();
  });
});
