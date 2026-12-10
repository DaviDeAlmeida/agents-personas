import { createFileRoute, redirect } from "@tanstack/react-router";

// "/" has no content of its own: it always sends the visitor to the app area.
export const Route = createFileRoute("/")({
  beforeLoad: () => {
    throw redirect({ to: "/app", replace: true });
  },
});
