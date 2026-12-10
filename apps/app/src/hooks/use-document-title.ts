import { useEffect } from "react";

const PRODUCT_NAME = "Agents Personas";

/** Sets the document title to "<title> · Agents Personas" while the page is mounted. */
export function useDocumentTitle(title: string): void {
  useEffect(() => {
    const previous = document.title;
    document.title = `${title} · ${PRODUCT_NAME}`;
    return () => {
      document.title = previous;
    };
  }, [title]);
}
