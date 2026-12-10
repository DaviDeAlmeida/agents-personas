import { Inject, Injectable } from "@nestjs/common";
import { and, eq, isNull } from "drizzle-orm";
import { DATABASE, type Database } from "../../shared/infrastructure/database/database.js";
import { userTokens } from "../../shared/infrastructure/database/schema.js";
import type { NewUserToken, UserTokenRepository } from "../domain/user-token.repository.js";

@Injectable()
export class DrizzleUserTokenRepository implements UserTokenRepository {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  async replaceUnused(token: NewUserToken): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx
        .delete(userTokens)
        .where(
          and(
            eq(userTokens.userId, token.userId),
            eq(userTokens.purpose, token.purpose),
            isNull(userTokens.usedAt),
          ),
        );
      await tx.insert(userTokens).values(token);
    });
  }
}
