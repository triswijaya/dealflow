import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

// Runs once before any test file. Every file also calls migrate() in its own beforeAll, and on an
// empty database several files doing that at the same moment race on CREATE TABLE IF NOT EXISTS
// (error 42P07). With the migrations already applied, those calls find nothing to do.
export default async function setup() {
  const url = process.env.DATABASE_MIGRATION_URL;
  if (!url) {
    throw new Error("DATABASE_MIGRATION_URL must be set to run integration tests");
  }
  const client = postgres(url, { max: 1 });
  try {
    await migrate(drizzle(client), { migrationsFolder: "./drizzle" });
  } finally {
    await client.end();
  }
}
