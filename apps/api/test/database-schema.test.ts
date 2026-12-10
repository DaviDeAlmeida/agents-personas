import { createTestDatabase, type TestDatabase } from "./support/test-database.js";

interface ColumnRow {
  table_name: string;
  column_name: string;
  data_type: string;
  is_nullable: "YES" | "NO";
  character_maximum_length: number | null;
}

describe("Database schema (migrations applied on PGlite)", () => {
  let database: TestDatabase;

  beforeAll(async () => {
    database = await createTestDatabase();
  });

  afterAll(async () => {
    await database.close();
  });

  async function columnsOf(table: string): Promise<Record<string, ColumnRow>> {
    const { rows } = await database.client.query<ColumnRow>(
      `SELECT table_name, column_name, data_type, is_nullable, character_maximum_length
         FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = $1`,
      [table],
    );
    return Object.fromEntries(rows.map((row) => [row.column_name, row]));
  }

  it("creates the users table with its columns", async () => {
    const columns = await columnsOf("users");

    expect(Object.keys(columns).sort()).toEqual(
      [
        "created_at",
        "email",
        "email_confirmed_at",
        "first_name",
        "id",
        "last_name",
        "password_hash",
        "updated_at",
      ].sort(),
    );
    expect(columns.id).toMatchObject({ data_type: "uuid", is_nullable: "NO" });
    expect(columns.first_name).toMatchObject({
      data_type: "character varying",
      character_maximum_length: 100,
      is_nullable: "NO",
    });
    expect(columns.last_name).toMatchObject({ character_maximum_length: 100, is_nullable: "NO" });
    expect(columns.email).toMatchObject({ character_maximum_length: 254, is_nullable: "NO" });
    expect(columns.password_hash).toMatchObject({ data_type: "text", is_nullable: "NO" });
    expect(columns.email_confirmed_at).toMatchObject({
      data_type: "timestamp with time zone",
      is_nullable: "YES",
    });
    expect(columns.created_at).toMatchObject({
      data_type: "timestamp with time zone",
      is_nullable: "NO",
    });
    expect(columns.updated_at).toMatchObject({
      data_type: "timestamp with time zone",
      is_nullable: "NO",
    });
  });

  it("creates the sessions table with its columns", async () => {
    const columns = await columnsOf("sessions");

    expect(Object.keys(columns).sort()).toEqual(
      ["created_at", "expires_at", "id", "revoked_at", "token_hash", "user_id"].sort(),
    );
    expect(columns.user_id).toMatchObject({ data_type: "uuid", is_nullable: "NO" });
    expect(columns.token_hash).toMatchObject({
      data_type: "character",
      character_maximum_length: 64,
      is_nullable: "NO",
    });
    expect(columns.expires_at).toMatchObject({
      data_type: "timestamp with time zone",
      is_nullable: "NO",
    });
    expect(columns.revoked_at).toMatchObject({ is_nullable: "YES" });
  });

  it("rejects a second account with the same email", async () => {
    const insert = `INSERT INTO users (first_name, last_name, email, password_hash)
                    VALUES ('Ada', 'Lovelace', 'unique@example.com', 'hash')`;
    await database.client.query(insert);

    await expect(database.client.query(insert)).rejects.toThrow(/unique/i);
  });

  it("deletes the sessions of an account when the account is deleted", async () => {
    const { rows } = await database.client.query<{ id: string }>(
      `INSERT INTO users (first_name, last_name, email, password_hash)
       VALUES ('Ada', 'Lovelace', 'cascade@example.com', 'hash') RETURNING id`,
    );
    const userId = rows[0]?.id;
    await database.client.query(
      `INSERT INTO sessions (user_id, token_hash, expires_at)
       VALUES ($1, repeat('a', 64), now() + interval '7 days')`,
      [userId],
    );

    await database.client.query("DELETE FROM users WHERE id = $1", [userId]);

    const sessions = await database.client.query("SELECT 1 FROM sessions WHERE user_id = $1", [
      userId,
    ]);
    expect(sessions.rows).toHaveLength(0);
  });

  it("allows at most one open session per account, but any number of revoked ones", async () => {
    const { rows } = await database.client.query<{ id: string }>(
      `INSERT INTO users (first_name, last_name, email, password_hash)
       VALUES ('Ada', 'Lovelace', 'single-session@example.com', 'hash') RETURNING id`,
    );
    const userId = rows[0]?.id;
    const insertSession = (hashChar: string, revoked: boolean) =>
      database.client.query(
        `INSERT INTO sessions (user_id, token_hash, expires_at, revoked_at)
         VALUES ($1, repeat($2, 64), now() + interval '7 days', $3)`,
        [userId, hashChar, revoked ? new Date() : null],
      );

    await insertSession("b", true);
    await insertSession("c", true);
    await insertSession("d", false);

    await expect(insertSession("e", false)).rejects.toThrow(/unique/i);
  });

  it("creates the user_tokens table with its columns", async () => {
    const columns = await columnsOf("user_tokens");

    expect(Object.keys(columns).sort()).toEqual(
      ["created_at", "expires_at", "id", "purpose", "token_hash", "used_at", "user_id"].sort(),
    );
    expect(columns.id).toMatchObject({ data_type: "uuid", is_nullable: "NO" });
    expect(columns.user_id).toMatchObject({ data_type: "uuid", is_nullable: "NO" });
    expect(columns.purpose).toMatchObject({ data_type: "USER-DEFINED", is_nullable: "NO" });
    expect(columns.token_hash).toMatchObject({
      data_type: "character",
      character_maximum_length: 64,
      is_nullable: "NO",
    });
    expect(columns.expires_at).toMatchObject({
      data_type: "timestamp with time zone",
      is_nullable: "NO",
    });
    expect(columns.used_at).toMatchObject({
      data_type: "timestamp with time zone",
      is_nullable: "YES",
    });
    expect(columns.created_at).toMatchObject({
      data_type: "timestamp with time zone",
      is_nullable: "NO",
    });
  });

  it("limits user_tokens.purpose to email_confirmation and password_reset", async () => {
    const { rows } = await database.client.query<{ value: string }>(
      `SELECT unnest(enum_range(NULL::user_token_purpose))::text AS value`,
    );

    expect(rows.map((row) => row.value)).toEqual(["email_confirmation", "password_reset"]);
  });

  it("deletes the tokens of an account when the account is deleted, and keeps token_hash unique", async () => {
    const { rows } = await database.client.query<{ id: string }>(
      `INSERT INTO users (first_name, last_name, email, password_hash)
       VALUES ('Ada', 'Lovelace', 'tokens@example.com', 'hash') RETURNING id`,
    );
    const userId = rows[0]?.id;
    const insertToken = () =>
      database.client.query(
        `INSERT INTO user_tokens (user_id, purpose, token_hash, expires_at)
         VALUES ($1, 'email_confirmation', repeat('f', 64), now() + interval '24 hours')`,
        [userId],
      );
    await insertToken();
    await expect(insertToken()).rejects.toThrow(/unique/i);

    await database.client.query("DELETE FROM users WHERE id = $1", [userId]);

    const tokens = await database.client.query("SELECT 1 FROM user_tokens WHERE user_id = $1", [
      userId,
    ]);
    expect(tokens.rows).toHaveLength(0);
  });

  it("indexes user_tokens by user_id", async () => {
    const { rows } = await database.client.query<{ indexdef: string }>(
      "SELECT indexdef FROM pg_indexes WHERE tablename = 'user_tokens'",
    );

    expect(
      rows.some((row) => !row.indexdef.includes("UNIQUE") && /\(user_id\)/.test(row.indexdef)),
    ).toBe(true);
  });

  it("indexes sessions by user_id and keeps token_hash unique", async () => {
    const { rows } = await database.client.query<{ indexdef: string }>(
      "SELECT indexdef FROM pg_indexes WHERE tablename = 'sessions'",
    );
    const definitions = rows.map((row) => row.indexdef);

    expect(definitions.some((def) => /UNIQUE.*\(token_hash\)/.test(def))).toBe(true);
    expect(
      definitions.some((def) => /UNIQUE.*\(user_id\).*WHERE \(revoked_at IS NULL\)/.test(def)),
    ).toBe(true);
    expect(definitions.some((def) => !def.includes("UNIQUE") && /\(user_id\)/.test(def))).toBe(
      true,
    );
  });
});
