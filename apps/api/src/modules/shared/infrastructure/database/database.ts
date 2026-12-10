import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import type * as schema from "./schema.js";

/** Injection token of the Drizzle instance provided by DatabaseModule. */
export const DATABASE = Symbol("DATABASE");

/**
 * Driver-agnostic Drizzle instance: postgres-js in the app, PGlite in the tests.
 * Repositories depend on this type, never on a specific driver.
 */
export type Database = PgDatabase<PgQueryResultHKT, typeof schema>;
