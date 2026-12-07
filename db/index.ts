import { AsyncLocalStorage } from "node:async_hooks";
import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

type Database = PostgresJsDatabase<typeof schema>;
type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

function connect(url: string) {
  const client = postgres(url, {
    max: 1,
    prepare: false,
    ssl: { rejectUnauthorized: true },
  });
  return { client, database: drizzle(client, { schema }) };
}

type Connection = ReturnType<typeof connect>;
type DatabaseRequest = { url?: string; connection?: Connection };

const requests = new AsyncLocalStorage<DatabaseRequest>();
let nodeConnection: Connection | undefined;

export function runWithDatabase<T>(url: string | undefined, run: () => Promise<T>): Promise<T> {
  const request: DatabaseRequest = { url };
  return requests.run(request, async () => {
    try {
      return await run();
    } finally {
      await request.connection?.client.end({ timeout: 1 });
    }
  });
}

export function getDb(): Database {
  const request = requests.getStore();
  const url = request ? request.url : process.env.DATABASE_URL;
  if (!url) throw new Error("The Quotation Studio database is not configured.");

  if (request) {
    request.connection ??= connect(url);
    return request.connection.database;
  }

  nodeConnection ??= connect(url);
  return nodeConnection.database;
}

export async function runBatch(
  db: Database,
  statements: (transaction: Transaction) => readonly PromiseLike<unknown>[],
): Promise<void> {
  await db.transaction(async (transaction) => {
    for (const statement of statements(transaction)) await statement;
  });
}
