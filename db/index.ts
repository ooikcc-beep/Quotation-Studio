import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

type Database = PostgresJsDatabase<typeof schema>;
type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

let database: Database | undefined;

export function getDb(): Database {
  if (database) return database;

  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("The Quotation Studio database is not configured.");

  const client = postgres(url, {
    max: 1,
    prepare: false,
    ssl: { rejectUnauthorized: true },
  });
  database = drizzle(client, { schema });
  return database;
}

export async function runBatch(
  db: Database,
  statements: (transaction: Transaction) => readonly PromiseLike<unknown>[],
): Promise<void> {
  await db.transaction(async (transaction) => {
    for (const statement of statements(transaction)) await statement;
  });
}
