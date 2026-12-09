import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { App } from "./app";

describe("App home page", () => {
  it("shows the Hello World title as the main heading", () => {
    render(<App />);

    expect(screen.getByRole("heading", { level: 1, name: "Hello World" })).toBeInTheDocument();
  });
});
