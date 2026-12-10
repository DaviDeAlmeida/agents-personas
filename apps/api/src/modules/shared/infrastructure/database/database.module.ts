import { Global, Inject, Module, type OnApplicationShutdown } from "@nestjs/common";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { DATABASE } from "./database.js";
import * as schema from "./schema.js";

const LOCAL_DATABASE_URL = "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const POSTGRES_CLIENT = Symbol("POSTGRES_CLIENT");

/**
 * Provides the Drizzle instance (token DATABASE) built from DATABASE_URL to every module.
 * The connection is lazy: nothing connects until the first query.
 * Tests replace DATABASE with PGlite (see test/support/test-database.ts).
 */
@Global()
@Module({
  providers: [
    {
      provide: POSTGRES_CLIENT,
      useFactory: () => postgres(process.env.DATABASE_URL ?? LOCAL_DATABASE_URL),
    },
    {
      provide: DATABASE,
      inject: [POSTGRES_CLIENT],
      useFactory: (client: postgres.Sql) => drizzle({ client, schema }),
    },
  ],
  exports: [DATABASE],
})
export class DatabaseModule implements OnApplicationShutdown {
  constructor(@Inject(POSTGRES_CLIENT) private readonly client: postgres.Sql) {}

  async onApplicationShutdown(): Promise<void> {
    await this.client.end({ timeout: 5 });
  }
}
