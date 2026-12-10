import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { fileURLToPath } from "node:url";
import type { Database } from "../../src/modules/shared/infrastructure/database/database.js";
import * as schema from "../../src/modules/shared/infrastructure/database/schema.js";

const MIGRATIONS_FOLDER = fileURLToPath(new URL("../../drizzle", import.meta.url));

export interface TestDatabase {
  /** Drizzle instance to override the DATABASE provider with. */
  db: Database;
  /** Raw PGlite client, for inspecting the schema and arranging data. */
  client: PGlite;
  close: () => Promise<void>;
}

/** In-memory Postgres (PGlite) with every migration in apps/api/drizzle applied. */
export async function createTestDatabase(): Promise<TestDatabase> {
  const client = new PGlite();
  const db = drizzle({ client, schema });
  await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
  return { db, client, close: () => client.close() };
}
