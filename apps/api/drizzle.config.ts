import { defineConfig } from "drizzle-kit";

const LOCAL_DATABASE_URL = "postgresql://postgres:postgres@127.0.0.1:54322/postgres";

try {
  process.loadEnvFile(".env");
} catch {
  // No .env file: fall back to the local Supabase database.
}

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/modules/shared/infrastructure/database/schema.ts",
  out: "./drizzle",
  dbCredentials: {
    url: process.env.DATABASE_URL ?? LOCAL_DATABASE_URL,
  },
});
