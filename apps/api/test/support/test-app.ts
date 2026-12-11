import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import type { App } from "supertest/types.js";
import { AppModule } from "../../src/app.module.js";
import { DeferredTasks } from "../../src/modules/shared/domain/deferred-tasks.js";
import { EmailService } from "../../src/modules/shared/domain/email-service.js";
import { DATABASE } from "../../src/modules/shared/infrastructure/database/database.js";
import { users } from "../../src/modules/shared/infrastructure/database/schema.js";
import { configureApp } from "../../src/modules/shared/interface/http/configure-app.js";
import { InMemoryEmailService } from "../../src/modules/shared/testing/in-memory-email-service.js";
import { createTestDatabase, type TestDatabase } from "./test-database.js";

export interface TestAppOptions {
  /**
   * Replaces the DeferredTasks, e.g. with a ManualDeferredTasks to assert on the response before
   * any deferred side effect. Without it, the real one runs the tasks after each response.
   */
  deferredTasks?: DeferredTasks;
}

export interface TestApp {
  app: INestApplication<App>;
  database: TestDatabase;
  /** Fake EmailService that keeps every sent message; no test talks to a real provider. */
  email: InMemoryEmailService;
  close: () => Promise<void>;
}

/**
 * The real AppModule, configured like main.ts, on an in-memory PGlite database and with the
 * in-memory EmailService.
 */
export async function createTestApp(options: TestAppOptions = {}): Promise<TestApp> {
  const database = await createTestDatabase();
  const email = new InMemoryEmailService();
  let builder = Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(DATABASE)
    .useValue(database.db)
    .overrideProvider(EmailService)
    .useValue(email);
  if (options.deferredTasks) {
    builder = builder.overrideProvider(DeferredTasks).useValue(options.deferredTasks);
  }
  const moduleRef = await builder.compile();
  const app = moduleRef.createNestApplication<INestApplication<App>>();
  configureApp(app);
  await app.init();

  return {
    app,
    database,
    email,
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
