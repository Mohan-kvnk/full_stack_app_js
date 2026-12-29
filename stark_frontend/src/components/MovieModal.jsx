import { useEffect, useState } from "react";
import { PHASE_MAP } from "../data/marvelMovies";

export default function MovieModal({
  movie,
  posterUrl,
  isSaved,
  isWatched,
  onToggleSave,
  onToggleWatched,
  onClose,
  onFilterBy,
}) {
  const phase = PHASE_MAP[movie.phase];
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  useEffect(() => {
    setImgError(false);
  }, [movie.id]);

  const formattedDate = new Date(`${movie.releaseDate}T00:00:00`).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const finalPoster = posterUrl || movie.posterUrl;
  const showPoster = Boolean(finalPoster && !imgError);

  const trailerUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(
    `${movie.title} ${movie.year} official trailer`
  )}`;

  return (
    <div
      className="modal-backdrop"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={movie.title}
    >
      <div
        className="modal-panel"
        style={{ "--phase-accent": phase.accent }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header" style={{ background: phase.gradient }}>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close modal">
            ✕
          </button>

          <div className="modal-header-row">
            {showPoster && (
              <img
                src={finalPoster}
                alt={`${movie.title} poster`}
                className="modal-poster"
                onError={() => setImgError(true)}
              />
            )}
            <div className="modal-header-text">
              <div className="modal-badges">
                <span className="phase-pill">{phase.name}</span>
                <span className="saga-pill">{phase.saga}</span>
                {isWatched && <span className="watched-badge">✓ Watched</span>}
                {movie.status === "Upcoming" && <span className="status-badge">Upcoming</span>}
              </div>
              <h2 className="modal-title">{movie.title}</h2>
              <p className="modal-date">Release Date: {formattedDate}</p>
            </div>
          </div>
        </div>

        <div className="modal-content">
          <p className="modal-synopsis">{movie.synopsis}</p>

          <div className="detail-grid">
            <div>
              <span className="detail-label">Director</span>
              <button
                type="button"
                className="detail-link"
                onClick={() => onFilterBy(movie.director)}
              >
                {movie.director}
              </button>
            </div>
            <div>
              <span className="detail-label">Phase</span>
              <p className="detail-value">
                {phase.name} ({phase.years})
              </p>
            </div>
          </div>

          <div className="detail-section">
            <span className="detail-label">Featured Heroes / Characters</span>
            <div className="tag-list">
              {movie.heroes.map((hero) => (
                <button
                  key={hero}
                  type="button"
                  className="chip-btn"
                  onClick={() => onFilterBy(hero)}
                >
                  {hero}
                </button>
              ))}
            </div>
          </div>

          <div className="detail-section">
            <span className="detail-label">Main Cast</span>
            <div className="tag-list">
              {movie.cast.map((actor) => (
                <button
                  key={actor}
                  type="button"
                  className="chip-btn subtle"
                  onClick={() => onFilterBy(actor)}
                >
                  {actor}
                </button>
              ))}
            </div>
          </div>

          <div className="modal-actions">
            <button
              type="button"
              className={`primary-btn ${isWatched ? "active" : ""}`}
              onClick={() => onToggleWatched(movie.id)}
            >
              {isWatched ? "✓ Watched" : "○ Mark Watched"}
            </button>
            <button
              type="button"
              className={`secondary-btn ${isSaved ? "saved-btn-modal" : ""}`}
              onClick={() => onToggleSave(movie.id)}
            >
              {isSaved ? "★ In Watchlist" : "+ Watchlist"}
            </button>
            <a
              href={trailerUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="trailer-btn"
            >
              ▶ Watch Trailer
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
