import { Inject, Injectable } from "@nestjs/common";
import { eq } from "drizzle-orm";
import { DATABASE, type Database } from "../../shared/infrastructure/database/database.js";
import { users } from "../../shared/infrastructure/database/schema.js";
import type { Account, NewAccount } from "../domain/account.js";
import type { AccountCredentials, UserRepository } from "../domain/user.repository.js";

const accountColumns = {
  id: users.id,
  firstName: users.firstName,
  lastName: users.lastName,
  email: users.email,
  emailConfirmedAt: users.emailConfirmedAt,
};

@Injectable()
export class DrizzleUserRepository implements UserRepository {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  async findByEmail(email: string): Promise<Account | null> {
    const [row] = await this.db
      .select(accountColumns)
      .from(users)
      .where(eq(users.email, email))
      .limit(1);
    return row ?? null;
  }

  async findCredentialsByEmail(email: string): Promise<AccountCredentials | null> {
    const [row] = await this.db
      .select({ account: accountColumns, passwordHash: users.passwordHash })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);
    return row ?? null;
  }

  async createIfEmailFree(account: NewAccount): Promise<Account | null> {
    const [row] = await this.db
      .insert(users)
      .values(account)
      .onConflictDoNothing({ target: users.email })
      .returning(accountColumns);
    return row ?? null;
  }
}
