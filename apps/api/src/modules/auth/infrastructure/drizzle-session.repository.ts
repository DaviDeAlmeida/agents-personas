import { Inject, Injectable } from "@nestjs/common";
import { and, eq, isNull } from "drizzle-orm";
import { DATABASE, type Database } from "../../shared/infrastructure/database/database.js";
import { sessions, users } from "../../shared/infrastructure/database/schema.js";
import type { SessionWithAccount } from "../domain/session.js";
import type { NewSession, SessionRepository } from "../domain/session.repository.js";

@Injectable()
export class DrizzleSessionRepository implements SessionRepository {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  async replaceOpenSession(session: NewSession): Promise<{ id: string }> {
    return this.db.transaction(async (tx) => {
      await tx
        .update(sessions)
        .set({ revokedAt: session.createdAt })
        .where(and(eq(sessions.userId, session.userId), isNull(sessions.revokedAt)));
      const [created] = await tx.insert(sessions).values(session).returning({ id: sessions.id });
      if (!created) throw new Error("Session insert returned no row.");
      return created;
    });
  }

  async findByTokenHash(tokenHash: string): Promise<SessionWithAccount | null> {
    const [row] = await this.db
      .select({
        sessionId: sessions.id,
        expiresAt: sessions.expiresAt,
        revokedAt: sessions.revokedAt,
        account: {
          id: users.id,
          firstName: users.firstName,
          lastName: users.lastName,
          email: users.email,
        },
      })
      .from(sessions)
      .innerJoin(users, eq(users.id, sessions.userId))
      .where(eq(sessions.tokenHash, tokenHash))
      .limit(1);
    return row ?? null;
  }
}
