import "@repo/ui/globals.css";
import { QueryClient } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app";
import { createAppRouter } from "./router";

const queryClient = new QueryClient();
const router = createAppRouter({ queryClient });

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("Element #root not found in index.html.");
}

createRoot(rootElement).render(
  <StrictMode>
    <App router={router} queryClient={queryClient} />
  </StrictMode>,
);
