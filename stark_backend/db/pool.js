import pg from "pg";
import dotenv from "dotenv";

dotenv.config();

const connectionString = process.env.DATABASE_URL?.trim();

function shouldUseSsl(url) {
  if (!url) return false;
  return !url.includes("localhost") && !url.includes("127.0.0.1");
}

export const pool = connectionString
  ? new pg.Pool({
      connectionString,
      ssl: shouldUseSsl(connectionString) ? { rejectUnauthorized: false } : false,
    })
  : null;

export const hasDatabase = Boolean(pool);
