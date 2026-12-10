import { createMemoryHistory } from "@tanstack/react-router";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { App } from "./app";
import { createAppRouter } from "./router";

function renderAt(path: string) {
  const router = createAppRouter({ history: createMemoryHistory({ initialEntries: [path] }) });
  render(<App router={router} />);
  return router;
}

describe("App routing", () => {
  it("redirects / to /app and shows the Home page inside the app layout", async () => {
    const router = renderAt("/");

    const heading = await screen.findByRole("heading", { level: 1, name: "Home" });
    expect(router.state.location.pathname).toBe("/app");
    expect(screen.getByRole("main")).toContainElement(heading);
    expect(within(screen.getByRole("banner")).getByText("Agents Personas")).toBeInTheDocument();
  });

  it("shows Page not found for an unknown route, with a link back to the Home page", async () => {
    const router = renderAt("/foo");

    expect(
      await screen.findByRole("heading", { level: 1, name: "Page not found" }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("link", { name: "Go to home" }));

    expect(await screen.findByRole("heading", { level: 1, name: "Home" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/app");
  });
});
