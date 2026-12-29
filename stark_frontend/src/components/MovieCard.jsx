import { useState } from "react";
import { PHASE_MAP } from "../data/marvelMovies";

function getInitials(title) {
  return title
    .replace(/[:*()-]/g, " ")
    .split(/\s+/)
    .filter((w) => w && !["the", "of", "and", "in"].includes(w.toLowerCase()))
    .slice(0, 3)
    .map((w) => w[0].toUpperCase())
    .join("");
}

export default function MovieCard({
  movie,
  posterUrl,
  isSaved,
  isWatched,
  onToggleSave,
  onToggleWatched,
  onSelect,
}) {
  const phase = PHASE_MAP[movie.phase];
  const [imgError, setImgError] = useState(false);

  const finalPoster = posterUrl || movie.posterUrl;
  const showImage = Boolean(finalPoster && !imgError);

  return (
    <article
      className={`movie-card ${isWatched ? "is-watched" : ""}`}
      style={{ "--phase-accent": phase.accent }}
      onClick={() => onSelect(movie)}
      tabIndex={0}
      role="button"
      aria-label={`View details for ${movie.title}`}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect(movie);
        }
      }}
    >
      <div
        className="poster"
        style={{ background: showImage ? "#0b0d13" : phase.gradient }}
      >
        {showImage ? (
          <img
            src={finalPoster}
            alt={`${movie.title} poster`}
            className="poster-img"
            loading="lazy"
            onError={() => setImgError(true)}
          />
        ) : (
          <div className="poster-art">
            <span className="poster-monogram">{getInitials(movie.title)}</span>
            <div className="poster-glow" />
          </div>
        )}

        <div className="poster-scrim" />

        <div className="poster-top">
          <span className="phase-pill">{phase.name}</span>
          <div className="card-actions">
            <button
              type="button"
              className={`save-btn watch-btn ${isWatched ? "watched" : ""}`}
              aria-label={isWatched ? "Mark as unwatched" : "Mark as watched"}
              title={isWatched ? "Watched" : "Mark as Watched"}
              onClick={(e) => {
                e.stopPropagation();
                onToggleWatched(movie.id);
              }}
            >
              <svg
                viewBox="0 0 24 24"
                width="15"
                height="15"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
              >
                <path d="M20 6 9 17l-5-5" />
              </svg>
            </button>
            <button
              type="button"
              className={`save-btn ${isSaved ? "saved" : ""}`}
              aria-label={isSaved ? "Remove from watchlist" : "Add to watchlist"}
              title={isSaved ? "Saved in Watchlist" : "Add to Watchlist"}
              onClick={(e) => {
                e.stopPropagation();
                onToggleSave(movie.id);
              }}
            >
              <svg
                viewBox="0 0 24 24"
                width="15"
                height="15"
                fill={isSaved ? "currentColor" : "none"}
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
              </svg>
            </button>
          </div>
        </div>

        <div className="poster-bottom">
          {isWatched && <span className="watched-badge">✓ Watched</span>}
          {movie.status === "Upcoming" && <span className="status-badge">Upcoming</span>}
          <span className="poster-year">{movie.year}</span>
        </div>
      </div>

      <div className="card-body">
        <h3 className="card-title">{movie.title}</h3>
        <p className="card-meta">{movie.director}</p>
        <div className="hero-tags">
          {movie.heroes.slice(0, 2).map((hero) => (
            <span key={hero} className="hero-tag">
              {hero}
            </span>
          ))}
          {movie.heroes.length > 2 && (
            <span className="hero-tag muted">+{movie.heroes.length - 2}</span>
          )}
        </div>
      </div>
    </article>
  );
}
