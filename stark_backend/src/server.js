import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { pool, hasDatabase } from "../db/pool.js";
import { MOVIES, PHASES } from "./data/marvelMovies.js";

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CACHE_FILE = path.join(__dirname, "..", "poster-cache.json");

const PORT = Number(process.env.PORT) || 5000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || "http://localhost:5173";
const OMDB_API_KEY = process.env.OMDB_API_KEY?.trim() || "";

const app = express();
app.use(cors({ origin: CLIENT_ORIGIN.split(",").map((s) => s.trim()) }));
app.use(express.json());

// ---------- Local poster cache fallback (when DATABASE_URL is empty) ----------
async function readLocalPosterCache() {
  try {
    const raw = await fs.readFile(CACHE_FILE, "utf8");
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

async function writeLocalPosterCache(cache) {
  await fs.writeFile(CACHE_FILE, JSON.stringify(cache, null, 2), "utf8");
}

// ---------- OMDb helper (server-side only; key never leaves server) ----------
function extractPoster(data) {
  if (!data || data.Response === "False") return "";
  if (data.Poster && data.Poster !== "N/A") {
    return data.Poster.replace("http://", "https://");
  }
  return "";
}

async function fetchPosterFromOmdb(movie) {
  if (!OMDB_API_KEY) return "";

  const cleanTitle = movie.title.replace(/\s*\(\d{4}\)$/, "").trim();
  const base = `https://www.omdbapi.com/?apikey=${OMDB_API_KEY}&type=movie`;

  let res = await fetch(`${base}&t=${encodeURIComponent(cleanTitle)}&y=${movie.year}`);
  let data = res.ok ? await res.json() : null;
  let poster = extractPoster(data);
  if (poster) return poster;

  res = await fetch(`${base}&t=${encodeURIComponent(cleanTitle)}`);
  data = res.ok ? await res.json() : null;
  poster = extractPoster(data);
  if (poster) return poster;

  res = await fetch(`${base}&s=${encodeURIComponent(cleanTitle)}&y=${movie.year}`);
  data = res.ok ? await res.json() : null;
  const hit = data?.Search?.find((item) => item.Poster && item.Poster !== "N/A");
  return hit ? hit.Poster.replace("http://", "https://") : "";
}

function mapDbMovie(row) {
  return {
    id: row.id,
    title: row.title,
    year: row.year,
    releaseDate:
      row.release_date instanceof Date
        ? row.release_date.toISOString().slice(0, 10)
        : String(row.release_date).slice(0, 10),
    phase: row.phase_id,
    director: row.director,
    heroes: row.heroes || [],
    cast: row.cast_members || [],
    synopsis: row.synopsis,
    status: row.status,
    posterUrl: row.cached_poster || row.poster_url || "",
  };
}

// ---------- Routes ----------
app.get("/api/health", async (_req, res) => {
  if (!hasDatabase) {
    return res.json({
      status: "ok",
      database: "fallback-local-data",
      omdbConfigured: Boolean(OMDB_API_KEY),
    });
  }

  try {
    await pool.query("SELECT 1");
    res.json({
      status: "ok",
      database: "postgresql",
      omdbConfigured: Boolean(OMDB_API_KEY),
    });
  } catch (err) {
    res.status(500).json({ status: "error", message: err.message });
  }
});

app.get("/api/phases", async (_req, res, next) => {
  try {
    if (hasDatabase) {
      const { rows } = await pool.query(
        `SELECT p.*, COUNT(m.id)::int AS movie_count
         FROM phases p
         LEFT JOIN movies m ON m.phase_id = p.id
         GROUP BY p.id
         ORDER BY p.sort_order ASC`
      );
      return res.json(rows);
    }

    res.json(
      PHASES.map((phase) => ({
        ...phase,
        movie_count: MOVIES.filter((m) => m.phase === phase.id).length,
      }))
    );
  } catch (err) {
    next(err);
  }
});

app.get("/api/movies", async (req, res, next) => {
  try {
    const phase = String(req.query.phase || "").trim();
    const q = String(req.query.q || "").trim().toLowerCase();
    const sort = String(req.query.sort || "chronological");

    if (hasDatabase) {
      const conditions = [];
      const values = [];

      if (phase && phase !== "all") {
        values.push(phase);
        conditions.push(`m.phase_id = $${values.length}`);
      }

      if (q) {
        values.push(`%${q}%`);
        const idx = values.length;
        conditions.push(`(
          LOWER(m.title) LIKE $${idx}
          OR LOWER(m.director) LIKE $${idx}
          OR LOWER(m.synopsis) LIKE $${idx}
          OR CAST(m.year AS TEXT) LIKE $${idx}
          OR LOWER(p.name) LIKE $${idx}
          OR LOWER(p.saga) LIKE $${idx}
          OR EXISTS (SELECT 1 FROM unnest(m.heroes) h WHERE LOWER(h) LIKE $${idx})
          OR EXISTS (SELECT 1 FROM unnest(m.cast_members) c WHERE LOWER(c) LIKE $${idx})
        )`);
      }

      const orderBy =
        sort === "newest"
          ? "m.release_date DESC"
          : sort === "title"
            ? "m.title ASC"
            : "m.release_date ASC";

      const whereSql = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
      const { rows } = await pool.query(
        `SELECT m.*, pc.poster_url AS cached_poster
         FROM movies m
         JOIN phases p ON p.id = m.phase_id
         LEFT JOIN poster_cache pc ON pc.movie_id = m.id
         ${whereSql}
         ORDER BY ${orderBy}`,
        values
      );

      return res.json(rows.map(mapDbMovie));
    }

    // Fallback: serve directly from src/data/marvelMovies.js + poster-cache.json
    const localCache = await readLocalPosterCache();
    const list = MOVIES.filter((movie) => {
      if (phase && phase !== "all" && movie.phase !== phase) return false;
      if (!q) return true;
      const p = PHASES.find((item) => item.id === movie.phase);
      const haystack = [
        movie.title,
        movie.director,
        movie.year,
        movie.synopsis,
        p?.name,
        p?.saga,
        ...movie.heroes,
        ...movie.cast,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    })
      .map((movie) => ({
        ...movie,
        posterUrl: movie.posterUrl || localCache[movie.id] || "",
      }))
      .sort((a, b) => {
        if (sort === "newest") return b.releaseDate.localeCompare(a.releaseDate);
        if (sort === "title") return a.title.localeCompare(b.title);
        return a.releaseDate.localeCompare(b.releaseDate);
      });

    res.json(list);
  } catch (err) {
    next(err);
  }
});

app.get("/api/movies/:id", async (req, res, next) => {
  try {
    const movieId = req.params.id;

    if (hasDatabase) {
      const { rows } = await pool.query(
        `SELECT m.*, pc.poster_url AS cached_poster
         FROM movies m
         LEFT JOIN poster_cache pc ON pc.movie_id = m.id
         WHERE m.id = $1`,
        [movieId]
      );
      if (rows.length === 0) return res.status(404).json({ error: "Movie not found" });
      return res.json(mapDbMovie(rows[0]));
    }

    const movie = MOVIES.find((m) => m.id === movieId);
    if (!movie) return res.status(404).json({ error: "Movie not found" });
    const localCache = await readLocalPosterCache();
    res.json({ ...movie, posterUrl: movie.posterUrl || localCache[movie.id] || "" });
  } catch (err) {
    next(err);
  }
});

app.get("/api/poster/:id", async (req, res, next) => {
  try {
    const movieId = req.params.id;
    let movie = null;

    if (hasDatabase) {
      const cached = await pool.query(
        "SELECT poster_url FROM poster_cache WHERE movie_id = $1",
        [movieId]
      );
      if (cached.rows.length > 0) {
        return res.json({ id: movieId, posterUrl: cached.rows[0].poster_url, cached: true });
      }

      const found = await pool.query("SELECT * FROM movies WHERE id = $1", [movieId]);
      if (found.rows.length === 0) return res.status(404).json({ error: "Movie not found" });
      movie = mapDbMovie(found.rows[0]);
    } else {
      const localCache = await readLocalPosterCache();
      if (localCache[movieId]) {
        return res.json({ id: movieId, posterUrl: localCache[movieId], cached: true });
      }
      movie = MOVIES.find((m) => m.id === movieId);
      if (!movie) return res.status(404).json({ error: "Movie not found" });
    }

    if (movie.posterUrl) {
      return res.json({ id: movieId, posterUrl: movie.posterUrl, cached: true });
    }

    const posterUrl = await fetchPosterFromOmdb(movie);
    if (!posterUrl) {
      return res.json({ id: movieId, posterUrl: "", cached: false });
    }

    if (hasDatabase) {
      await pool.query(
        `INSERT INTO poster_cache (movie_id, poster_url, source)
         VALUES ($1, $2, 'omdb')
         ON CONFLICT (movie_id) DO UPDATE SET
           poster_url = EXCLUDED.poster_url,
           updated_at = NOW()`,
        [movieId, posterUrl]
      );
    } else {
      const localCache = await readLocalPosterCache();
      localCache[movieId] = posterUrl;
      await writeLocalPosterCache(localCache);
    }

    res.json({ id: movieId, posterUrl, cached: false });
  } catch (err) {
    next(err);
  }
});

app.use((_req, res) => {
  res.status(404).json({ error: "Route not found" });
});

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: "Internal server error" });
});

app.listen(PORT, () => {
  console.log(
    `Stark Backend running at http://localhost:${PORT} (db: ${
      hasDatabase ? "postgresql" : "fallback-local-data"
    })`
  );
});