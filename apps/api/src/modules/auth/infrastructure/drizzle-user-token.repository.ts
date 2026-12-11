import { Inject, Injectable } from "@nestjs/common";
import { and, eq, gt, isNull } from "drizzle-orm";
import { DATABASE, type Database } from "../../shared/infrastructure/database/database.js";
import { sessions, users, userTokens } from "../../shared/infrastructure/database/schema.js";
import {
  type UserTokenPurpose,
  type UserTokenRejection,
  userTokenRejection,
} from "../domain/user-token.js";
import type {
  EmailConfirmationResult,
  NewUserToken,
  PasswordResetResult,
  UserTokenRepository,
} from "../domain/user-token.repository.js";

type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

type ConsumedToken =
  { consumed: true; userId: string } | { consumed: false; reason: UserTokenRejection };

const ACCOUNT_PROFILE = {
  id: users.id,
  firstName: users.firstName,
  lastName: users.lastName,
  email: users.email,
} as const;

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
      const token = await consume(tx, tokenHash, "email_confirmation", now);
      if (!token.consumed) return { confirmed: false, reason: token.reason };

      // FA03: an account confirmed before keeps its original confirmation date.
      await tx
        .update(users)
        .set({ emailConfirmedAt: now })
        .where(and(eq(users.id, token.userId), isNull(users.emailConfirmedAt)));

      const [account] = await tx
        .select(ACCOUNT_PROFILE)
        .from(users)
        .where(eq(users.id, token.userId))
        .limit(1);
      if (!account) throw new Error("Confirmation token has no account.");
      return { confirmed: true, account };
    });
  }

  async consumePasswordReset(
    tokenHash: string,
    newPasswordHash: string,
    now: Date,
  ): Promise<PasswordResetResult> {
    return this.db.transaction(async (tx): Promise<PasswordResetResult> => {
      const token = await consume(tx, tokenHash, "password_reset", now);
      if (!token.consumed) return { reset: false, reason: token.reason };

      // FA04: resetting through the emailed link proves the email, so it confirms the account; an
      // account confirmed before keeps its original confirmation date.
      const confirmed = await tx
        .update(users)
        .set({ emailConfirmedAt: now })
        .where(and(eq(users.id, token.userId), isNull(users.emailConfirmedAt)))
        .returning({ id: users.id });

      const [account] = await tx
        .update(users)
        .set({ passwordHash: newPasswordHash })
        .where(eq(users.id, token.userId))
        .returning(ACCOUNT_PROFILE);
      if (!account) throw new Error("Password reset token has no account.");

      // RN06: every session of the account ends; RN08: none is created.
      const revoked = await tx
        .update(sessions)
        .set({ revokedAt: now })
        .where(and(eq(sessions.userId, token.userId), isNull(sessions.revokedAt)))
        .returning({ id: sessions.id });

      return {
        reset: true,
        account,
        confirmedEmail: confirmed.length > 0,
        revokedSessions: revoked.length,
      };
    });
  }
}

/**
 * Marks a token of the purpose used if it still works at `now`, inside the caller's transaction.
 * A conditional UPDATE: Postgres locks the row and re-checks the WHERE after the lock, so of two
 * simultaneous calls only one consumes the token. Otherwise returns why it was refused.
 */
async function consume(
  tx: Transaction,
  tokenHash: string,
  purpose: UserTokenPurpose,
  now: Date,
): Promise<ConsumedToken> {
  const [consumed] = await tx
    .update(userTokens)
    .set({ usedAt: now })
    .where(
      and(
        eq(userTokens.tokenHash, tokenHash),
        eq(userTokens.purpose, purpose),
        isNull(userTokens.usedAt),
        gt(userTokens.expiresAt, now),
      ),
    )
    .returning({ userId: userTokens.userId });
  if (consumed) return { consumed: true, userId: consumed.userId };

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
  return { consumed: false, reason: userTokenRejection(token ?? null, purpose, now) ?? "used" };
}
