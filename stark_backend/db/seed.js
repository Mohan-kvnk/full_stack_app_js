import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { pool, hasDatabase } from "./pool.js";
import { MOVIES, PHASES } from "../src/data/marvelMovies.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function seed() {
  if (!hasDatabase) {
    console.error("DATABASE_URL is not set in .env — add your PostgreSQL/Supabase URL first.");
    process.exit(1);
  }

  const schemaSql = await fs.readFile(path.join(__dirname, "schema.sql"), "utf8");
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    await client.query(schemaSql);

    for (let i = 0; i < PHASES.length; i += 1) {
      const p = PHASES[i];
      await client.query(
        `INSERT INTO phases (id, name, saga, years, subtitle, accent, gradient, sort_order)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (id) DO UPDATE SET
           name = EXCLUDED.name,
           saga = EXCLUDED.saga,
           years = EXCLUDED.years,
           subtitle = EXCLUDED.subtitle,
           accent = EXCLUDED.accent,
           gradient = EXCLUDED.gradient,
           sort_order = EXCLUDED.sort_order`,
        [p.id, p.name, p.saga, p.years, p.subtitle, p.accent, p.gradient, i]
      );
    }

    for (const m of MOVIES) {
      await client.query(
        `INSERT INTO movies (
           id, title, year, release_date, phase_id, director,
           heroes, cast_members, synopsis, status, poster_url
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
         ON CONFLICT (id) DO UPDATE SET
           title = EXCLUDED.title,
           year = EXCLUDED.year,
           release_date = EXCLUDED.release_date,
           phase_id = EXCLUDED.phase_id,
           director = EXCLUDED.director,
           heroes = EXCLUDED.heroes,
           cast_members = EXCLUDED.cast_members,
           synopsis = EXCLUDED.synopsis,
           status = EXCLUDED.status,
           poster_url = CASE
             WHEN EXCLUDED.poster_url <> '' THEN EXCLUDED.poster_url
             ELSE movies.poster_url
           END`,
        [
          m.id,
          m.title,
          m.year,
          m.releaseDate,
          m.phase,
          m.director,
          m.heroes,
          m.cast,
          m.synopsis,
          m.status,
          m.posterUrl || "",
        ]
      );
    }

    await client.query("COMMIT");
    console.log(`Seeded ${PHASES.length} phases and ${MOVIES.length} Marvel movies into PostgreSQL.`);
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("Seed failed:", err.message);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

seed();
