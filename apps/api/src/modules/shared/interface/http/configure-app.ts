import type { INestApplication } from "@nestjs/common";
import { resolveAppUrl } from "../../infrastructure/config/app-url.js";

/** Every endpoint lives under this prefix (see .docs/DEVELOPMENT.md, API versioning). */
export const API_PREFIX = "api/v1";

/**
 * HTTP configuration shared by the real bootstrap (main.ts) and the integration tests,
 * so tests exercise the same prefix and CORS policy that production serves.
 */
export function configureApp(app: INestApplication): void {
  app.setGlobalPrefix(API_PREFIX);
  app.enableCors({
    // A list (not a plain string): the cors package then only answers matching origins.
    origin: [resolveAppUrl()],
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  });
}
