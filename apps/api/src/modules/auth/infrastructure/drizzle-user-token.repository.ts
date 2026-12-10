import { Inject, Injectable } from "@nestjs/common";
import { and, eq, gt, isNull } from "drizzle-orm";
import { DATABASE, type Database } from "../../shared/infrastructure/database/database.js";
import { users, userTokens } from "../../shared/infrastructure/database/schema.js";
import { userTokenRejection } from "../domain/user-token.js";
import type {
  EmailConfirmationResult,
  NewUserToken,
  UserTokenRepository,
} from "../domain/user-token.repository.js";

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

  async consumeEmailConfirmation(tokenHash: string, now: Date): Promise<EmailConfirmationResult> {
    return this.db.transaction(async (tx): Promise<EmailConfirmationResult> => {
      // A conditional UPDATE: Postgres locks the row and re-checks the WHERE after the lock, so of
      // two simultaneous calls only one consumes the token (RN02).
      const [consumed] = await tx
        .update(userTokens)
        .set({ usedAt: now })
        .where(
          and(
            eq(userTokens.tokenHash, tokenHash),
            eq(userTokens.purpose, "email_confirmation"),
            isNull(userTokens.usedAt),
            gt(userTokens.expiresAt, now),
          ),
        )
        .returning({ userId: userTokens.userId });

      if (!consumed) {
        const [token] = await tx
          .select({
            purpose: userTokens.purpose,
            usedAt: userTokens.usedAt,
            expiresAt: userTokens.expiresAt,
          })
          .from(userTokens)
          .where(eq(userTokens.tokenHash, tokenHash))
          .limit(1);
        // A token that looks valid here lost the race to a simultaneous call: it is used.
        const reason = userTokenRejection(token ?? null, "email_confirmation", now) ?? "used";
        return { confirmed: false, reason };
      }

      // FA03: an account confirmed before keeps its original confirmation date.
      await tx
        .update(users)
        .set({ emailConfirmedAt: now })
        .where(and(eq(users.id, consumed.userId), isNull(users.emailConfirmedAt)));

      const [account] = await tx
        .select({
          id: users.id,
          firstName: users.firstName,
          lastName: users.lastName,
          email: users.email,
        })
        .from(users)
        .where(eq(users.id, consumed.userId))
        .limit(1);
      if (!account) throw new Error("Confirmation token has no account.");
      return { confirmed: true, account };
    });
  }
}
