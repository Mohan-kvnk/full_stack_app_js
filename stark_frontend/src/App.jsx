import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import MovieCard from "./components/MovieCard";
import MovieModal from "./components/MovieModal";
import { useMoviePosters } from "./hooks/useMoviePosters";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5000";
const WATCHLIST_KEY = "marvel-vault-watchlist";
const WATCHED_KEY = "marvel-vault-watched";

function loadList(key) {
  try {
    const saved = localStorage.getItem(key);
    return saved ? JSON.parse(saved) : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [phases, setPhases] = useState([]);
  const [movies, setMovies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState("");

  const [query, setQuery] = useState("");
  const [selectedPhase, setSelectedPhase] = useState("all");
  const [sortBy, setSortBy] = useState("chronological");
  const [listFilter, setListFilter] = useState("all"); // "all" | "watchlist" | "watched"
  const [activeMovie, setActiveMovie] = useState(null);
  const [watchlist, setWatchlist] = useState(() => loadList(WATCHLIST_KEY));
  const [watched, setWatched] = useState(() => loadList(WATCHED_KEY));

  const searchInputRef = useRef(null);
  const posters = useMoviePosters(movies);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    setApiError("");
    try {
      const [phasesRes, moviesRes] = await Promise.all([
        fetch(`${API_BASE}/api/phases`),
        fetch(`${API_BASE}/api/movies`),
      ]);
      if (!phasesRes.ok || !moviesRes.ok) {
        throw new Error("Backend returned an error response.");
      }
      const [phasesData, moviesData] = await Promise.all([
        phasesRes.json(),
        moviesRes.json(),
      ]);
      setPhases(phasesData);
      setMovies(moviesData);
    } catch {
      setApiError(
        `Could not connect to backend at ${API_BASE}. Make sure that stark_backend is running.`
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  useEffect(() => {
    try {
      localStorage.setItem(WATCHLIST_KEY, JSON.stringify(watchlist));
    } catch {
      // Ignore storage errors
    }
  }, [watchlist]);

  useEffect(() => {
    try {
      localStorage.setItem(WATCHED_KEY, JSON.stringify(watched));
    } catch {
      // Ignore storage errors
    }
  }, [watched]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "/" && document.activeElement !== searchInputRef.current) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const toggleWatchlist = (movieId) => {
    setWatchlist((prev) =>
      prev.includes(movieId) ? prev.filter((id) => id !== movieId) : [...prev, movieId]
    );
  };

  const toggleWatched = (movieId) => {
    setWatched((prev) =>
      prev.includes(movieId) ? prev.filter((id) => id !== movieId) : [...prev, movieId]
    );
  };

  const filteredMovies = useMemo(() => {
    const q = query.trim().toLowerCase();

    const list = movies.filter((movie) => {
      if (listFilter === "watchlist" && !watchlist.includes(movie.id)) return false;
      if (listFilter === "watched" && !watched.includes(movie.id)) return false;
      if (selectedPhase !== "all" && movie.phase !== selectedPhase) return false;
      if (!q) return true;

      const phase = phases.find((p) => p.id === movie.phase);
      const haystack = [
        movie.title,
        movie.director,
        movie.year,
        movie.synopsis,
        phase?.name,
        phase?.saga,
        ...movie.heroes,
        ...movie.cast,
      ]
        .join(" ")
        .toLowerCase();

      return haystack.includes(q);
    });

    return [...list].sort((a, b) => {
      if (sortBy === "newest") return b.releaseDate.localeCompare(a.releaseDate);
      if (sortBy === "title") return a.title.localeCompare(b.title);
      return a.releaseDate.localeCompare(b.releaseDate);
    });
  }, [movies, phases, query, selectedPhase, sortBy, listFilter, watchlist, watched]);

  const groupedByPhase = useMemo(() => {
    return phases
      .map((phase) => {
        const allInPhase = movies.filter((m) => m.phase === phase.id);
        const watchedInPhase = allInPhase.filter((m) => watched.includes(m.id)).length;
        return {
          ...phase,
          totalCount: allInPhase.length,
          watchedCount: watchedInPhase,
          progress: allInPhase.length
            ? Math.round((watchedInPhase / allInPhase.length) * 100)
            : 0,
          movies: filteredMovies.filter((m) => m.phase === phase.id),
        };
      })
      .filter((group) => group.movies.length > 0);
  }, [phases, movies, filteredMovies, watched]);

  const isGrouped = sortBy === "chronological" && selectedPhase === "all" && !query.trim();

  const phaseCounts = useMemo(() => {
    const counts = { all: movies.length };
    for (const p of phases) counts[p.id] = movies.filter((m) => m.phase === p.id).length;
    return counts;
  }, [movies, phases]);

  const overallPercent = movies.length
    ? Math.round((watched.length / movies.length) * 100)
    : 0;

  const resetFilters = () => {
    setQuery("");
    setSelectedPhase("all");
    setSortBy("chronological");
    setListFilter("all");
  };

  const handleFilterFromModal = (term) => {
    setActiveMovie(null);
    setSelectedPhase("all");
    setListFilter("all");
    setQuery(term);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="app">
      <div className="video-bg-wrapper" aria-hidden="true">
        <video
          className="video-bg"
          src="/bg.mp4"
          autoPlay
          loop
          muted
          playsInline
          preload="auto"
        />
        <div className="video-bg-overlay" />
      </div>

      <header className="hero">
        <div className="hero-inner">
          <div className="brand-badge">MCU LEGACY CATALOG</div>
          <h1 className="hero-title">
            MARVEL <span>VAULT</span>
          </h1>
          <p className="hero-subtitle">
            Explore every Marvel movie organized phase by phase — from <em>Iron Man</em> through{" "}
            <em>Avengers: Doomsday</em>, upcoming <em>Secret Wars</em>, and Legacy classics.
          </p>

          <div className="stats-row">
            <div className="stat-box">
              <strong>{movies.length}</strong>
              <span>Movies</span>
            </div>
            <div className="stat-box">
              <strong>6</strong>
              <span>MCU Phases</span>
            </div>
            <div className="stat-box">
              <strong>
                {watched.length}/{movies.length}
              </strong>
              <span>Watched ({overallPercent}%)</span>
            </div>
            <div className="stat-box">
              <strong>{watchlist.length}</strong>
              <span>Watchlist</span>
            </div>
          </div>
        </div>
      </header>

      <nav className="controls-bar" aria-label="Movie search and filters">
        <div className="controls-inner">
          <div className="search-row">
            <div className="search-box">
              <svg
                className="search-icon"
                viewBox="0 0 24 24"
                width="18"
                height="18"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.3-4.3" />
              </svg>
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search title, hero, actor, director, phase, or year..."
                aria-label="Search Marvel movies"
              />
              {query ? (
                <button
                  type="button"
                  className="clear-btn"
                  onClick={() => setQuery("")}
                  aria-label="Clear search"
                >
                  ✕
                </button>
              ) : (
                <kbd className="search-kbd">/</kbd>
              )}
            </div>

            <select
              className="sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort movies"
            >
              <option value="chronological">Sort: Release Order</option>
              <option value="newest">Sort: Newest First</option>
              <option value="title">Sort: A–Z</option>
            </select>

            <button
              type="button"
              className={`watchlist-toggle watched-toggle ${
                listFilter === "watched" ? "active" : ""
              }`}
              onClick={() => setListFilter((prev) => (prev === "watched" ? "all" : "watched"))}
            >
              ✓ Watched ({watched.length})
            </button>

            <button
              type="button"
              className={`watchlist-toggle ${listFilter === "watchlist" ? "active" : ""}`}
              onClick={() =>
                setListFilter((prev) => (prev === "watchlist" ? "all" : "watchlist"))
              }
            >
              ★ Watchlist ({watchlist.length})
            </button>
          </div>

          <div className="phase-pills">
            <button
              type="button"
              className={`filter-pill ${selectedPhase === "all" ? "active" : ""}`}
              onClick={() => setSelectedPhase("all")}
            >
              All <span>{phaseCounts.all}</span>
            </button>
            {phases.map((phase) => (
              <button
                key={phase.id}
                type="button"
                className={`filter-pill ${selectedPhase === phase.id ? "active" : ""}`}
                style={{ "--pill-accent": phase.accent }}
                onClick={() => setSelectedPhase(phase.id)}
              >
                {phase.name} <span>{phaseCounts[phase.id]}</span>
              </button>
            ))}
          </div>
        </div>
      </nav>

      <main className="content">
        {loading ? (
          <div className="empty-state">
            <h2>Loading Marvel Vault...</h2>
            <p>Fetching phases &amp; movies from PostgreSQL backend.</p>
          </div>
        ) : apiError ? (
          <div className="empty-state">
            <h2>Backend Offline</h2>
            <p>{apiError}</p>
            <button type="button" className="primary-btn" onClick={loadCatalog}>
              Retry Connection
            </button>
          </div>
        ) : (
          <>
            <div className="results-bar">
              <p>
                Showing <strong>{filteredMovies.length}</strong>{" "}
                {filteredMovies.length === 1 ? "movie" : "movies"}
                {query.trim() && (
                  <>
                    {" "}
                    for <em>&ldquo;{query.trim()}&rdquo;</em>
                  </>
                )}
              </p>
              {(query ||
                selectedPhase !== "all" ||
                listFilter !== "all" ||
                sortBy !== "chronological") && (
                <button type="button" className="reset-link" onClick={resetFilters}>
                  Reset filters
                </button>
              )}
            </div>

            {filteredMovies.length === 0 ? (
              <div className="empty-state">
                <h2>No Marvel movies matched</h2>
                <p>
                  Try searching for &ldquo;Spider-Man&rdquo;, &ldquo;tony-stark&rdquo;, &ldquo;2026&rdquo;,
                  or clear your filters.
                </p>
                <button type="button" className="primary-btn" onClick={resetFilters}>
                  Show all movies
                </button>
              </div>
            ) : isGrouped ? (
              groupedByPhase.map((group) => (
                <section
                  key={group.id}
                  className="phase-section"
                  style={{ "--phase-accent": group.accent }}
                >
                  <div className="phase-header">
                    <div>
                      <span className="phase-kicker">
                        {group.saga} · {group.years}
                      </span>
                      <h2 className="phase-title">
                        {group.name} <span className="phase-subtitle">— {group.subtitle}</span>
                      </h2>
                    </div>

                    <div className="phase-progress-wrap">
                      <span className="phase-count">
                        {group.watchedCount} / {group.totalCount} watched
                      </span>
                      <div className="phase-progress-bar">
                        <div
                          className="phase-progress-fill"
                          style={{ width: `${group.progress}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="movie-grid">
                    {group.movies.map((movie) => (
                      <MovieCard
                        key={movie.id}
                        movie={movie}
                        posterUrl={movie.posterUrl || posters[movie.id]}
                        isSaved={watchlist.includes(movie.id)}
                        isWatched={watched.includes(movie.id)}
                        onToggleSave={toggleWatchlist}
                        onToggleWatched={toggleWatched}
                        onSelect={setActiveMovie}
                      />
                    ))}
                  </div>
                </section>
              ))
            ) : (
              <div className="movie-grid">
                {filteredMovies.map((movie) => (
                  <MovieCard
                    key={movie.id}
                    movie={movie}
                    posterUrl={movie.posterUrl || posters[movie.id]}
                    isSaved={watchlist.includes(movie.id)}
                    isWatched={watched.includes(movie.id)}
                    onToggleSave={toggleWatchlist}
                    onToggleWatched={toggleWatched}
                    onSelect={setActiveMovie}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </main>

      <footer className="footer">
        <p>Marvel Vault · Full-stack React + Express + PostgreSQL catalog</p>
      </footer>

      {activeMovie && (
        <MovieModal
          movie={activeMovie}
          posterUrl={activeMovie.posterUrl || posters[activeMovie.id]}
          isSaved={watchlist.includes(activeMovie.id)}
          isWatched={watched.includes(activeMovie.id)}
          onToggleSave={toggleWatchlist}
          onToggleWatched={toggleWatched}
          onClose={() => setActiveMovie(null)}
          onFilterBy={handleFilterFromModal}
        />
      )}
    </div>
  );
}