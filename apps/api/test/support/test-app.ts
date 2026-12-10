import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import type { App } from "supertest/types.js";
import { AppModule } from "../../src/app.module.js";
import { DATABASE } from "../../src/modules/shared/infrastructure/database/database.js";
import { users } from "../../src/modules/shared/infrastructure/database/schema.js";
import { configureApp } from "../../src/modules/shared/interface/http/configure-app.js";
import { createTestDatabase, type TestDatabase } from "./test-database.js";

export interface TestApp {
  app: INestApplication<App>;
  database: TestDatabase;
  close: () => Promise<void>;
}

/** The real AppModule, configured like main.ts, on an in-memory PGlite database. */
export async function createTestApp(): Promise<TestApp> {
  const database = await createTestDatabase();
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(DATABASE)
    .useValue(database.db)
    .compile();
  const app = moduleRef.createNestApplication<INestApplication<App>>();
  configureApp(app);
  await app.init();

  return {
    app,
    database,
    close: async () => {
      await app.close();
      await database.close();
    },
  };
}

let accountCounter = 0;

/** Inserts an account and returns it. Each call gets a distinct email. */
export async function createAccount(
  database: TestDatabase,
  overrides: Partial<typeof users.$inferInsert> = {},
): Promise<typeof users.$inferSelect> {
  accountCounter += 1;
  const [account] = await database.db
    .insert(users)
    .values({
      firstName: "Ada",
      lastName: "Lovelace",
      email: `ada${String(accountCounter)}@example.com`,
      passwordHash: "$2b$12$notarealhashnotarealhashnotarealhashnotarealhashnot",
      ...overrides,
    })
    .returning();
  if (!account) throw new Error("Account not inserted.");
  return account;
}
