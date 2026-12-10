import { RouterProvider } from "@tanstack/react-router";
import type { AppRouter } from "./router";

interface AppProps {
  router: AppRouter;
}

export function App({ router }: AppProps) {
  return <RouterProvider router={router} />;
}
