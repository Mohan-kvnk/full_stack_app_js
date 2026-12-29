import { useEffect, useState } from "react";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5000";

export function useMoviePosters(movies) {
  const [posters, setPosters] = useState({});

  useEffect(() => {
    if (!movies || movies.length === 0) return;

    let cancelled = false;
    const missing = movies.filter((m) => !m.posterUrl && !posters[m.id]);
    if (missing.length === 0) return;

    async function run() {
      const batchSize = 6;

      for (let i = 0; i < missing.length; i += batchSize) {
        if (cancelled) return;
        const batch = missing.slice(i, i + batchSize);
        const updates = {};

        await Promise.all(
          batch.map(async (movie) => {
            try {
              const res = await fetch(
                `${API_BASE}/api/poster/${encodeURIComponent(movie.id)}`
              );
              if (!res.ok) return;
              const data = await res.json();
              if (data.posterUrl) updates[movie.id] = data.posterUrl;
            } catch {
              // Ignore single failures; MovieCard keeps monogram fallback
            }
          })
        );

        if (!cancelled && Object.keys(updates).length > 0) {
          setPosters((prev) => ({ ...prev, ...updates }));
        }
      }
    }

    run();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [movies]);

  return posters;
}