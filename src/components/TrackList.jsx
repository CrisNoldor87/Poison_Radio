import { useEffect, useState } from 'react';
import { formatAudioBadge, formatBytes } from '../services/radioApi.js';

const PAGE_SIZE = 80;

export function TrackList({
  tracks,
  totalLibraryCount,
  genres,
  selectedGenre,
  onSelectGenre,
  currentTrackId,
  isPlaying,
  isLoading,
  error,
  searchQuery,
  onSearchChange,
  onSelectTrack,
  onRetry,
}) {
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [selectedGenre, searchQuery]);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredTracks = normalizedQuery
    ? tracks.filter(
        (track) =>
          track.title.toLowerCase().includes(normalizedQuery) ||
          track.name.toLowerCase().includes(normalizedQuery) ||
          (track.folder || '').toLowerCase().includes(normalizedQuery) ||
          (track.genre || '').toLowerCase().includes(normalizedQuery)
      )
    : tracks;

  const visibleTracks = filteredTracks.slice(0, visibleCount);
  const remainingCount = filteredTracks.length - visibleTracks.length;

  return (
    <section className="playlist-panel" aria-label="Lista de canciones">
      <div className="playlist-panel__header">
        <div>
          <h2 className="section-title">Librería de emisión</h2>
          <p className="section-subtitle">
            Mostrando {visibleTracks.length} de {filteredTracks.length}{' '}
            {filteredTracks.length === 1 ? 'canción' : 'canciones'} · <code>GET /api/tracks</code>
          </p>
        </div>

        <label className="search-box">
          <span className="sr-only">Buscar canción</span>
          <input
            type="search"
            value={searchQuery}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Filtrar por canción, artista o género…"
            disabled={isLoading || totalLibraryCount === 0}
          />
        </label>
      </div>

      {!error && genres.length > 0 && (
        <div className="genre-bar" role="tablist" aria-label="Estaciones por género">
          <button
            type="button"
            role="tab"
            aria-selected={selectedGenre === 'ALL'}
            className={`genre-pill ${selectedGenre === 'ALL' ? 'genre-pill--active' : ''}`}
            onClick={() => onSelectGenre('ALL')}
          >
            Todas ({totalLibraryCount})
          </button>

          {genres.map((genre) => (
            <button
              key={genre}
              type="button"
              role="tab"
              aria-selected={selectedGenre === genre}
              className={`genre-pill ${selectedGenre === genre ? 'genre-pill--active' : ''}`}
              onClick={() => onSelectGenre(genre)}
            >
              {genre}
            </button>
          ))}
        </div>
      )}

      {error ? (
        <div className="state-card state-card--error" role="alert">
          <h3>
            {error.code === 'DRIVE_NOT_CONFIGURED'
              ? 'Falta configurar Google Drive en el backend'
              : 'No se pudo cargar la lista de canciones'}
          </h3>
          <p>{error.message}</p>

          {error.code === 'DRIVE_NOT_CONFIGURED' && (
            <ol className="setup-steps">
              <li>Crea un proyecto en Google Cloud y habilita la <strong>Google Drive API</strong>.</li>
              <li>Crea una <strong>cuenta de servicio</strong> y descarga el archivo JSON de credenciales.</li>
              <li>Comparte tu carpeta de música en Drive con el correo de la cuenta de servicio (<strong>Lector</strong>).</li>
              <li>Configura <code>GOOGLE_DRIVE_FOLDER_ID</code> y la ruta del JSON en <code>Poison_Radio_Bknd/.env</code>.</li>
            </ol>
          )}

          <button type="button" className="btn btn--primary" onClick={onRetry}>
            Reintentar conexión
          </button>
        </div>
      ) : isLoading && totalLibraryCount === 0 ? (
        <div className="skeleton-list" aria-busy="true" aria-label="Cargando canciones">
          {Array.from({ length: 5 }).map((_, index) => (
            <div className="skeleton-row" key={index} />
          ))}
        </div>
      ) : totalLibraryCount === 0 ? (
        <div className="state-card">
          <h3>La carpeta de música está vacía</h3>
          <p>
            Sube archivos de audio (<code>.mp3</code>, <code>.ogg</code>, <code>.wav</code>, <code>.m4a</code>, <code>.flac</code>)
            a tu carpeta de Google Drive y pulsa <strong>Actualizar</strong>.
          </p>
        </div>
      ) : filteredTracks.length === 0 ? (
        <div className="state-card">
          <h3>Sin resultados para &ldquo;{searchQuery}&rdquo;</h3>
          <p>Prueba con otro término de búsqueda o selecciona otra estación.</p>
        </div>
      ) : (
        <>
          <ul className="track-list" role="list">
            {visibleTracks.map((track, idx) => {
              const isActive = track.id === currentTrackId;
              return (
                <li key={track.id}>
                  <button
                    type="button"
                    className={`track-row ${isActive ? 'track-row--active' : ''}`}
                    onClick={() => onSelectTrack(track)}
                    aria-current={isActive ? 'true' : undefined}
                  >
                    <span className="track-row__index">
                      {isActive && isPlaying ? '▶' : String(idx + 1).padStart(2, '0')}
                    </span>

                    <span className="track-row__info">
                      <span className="track-row__title">{track.title}</span>
                      <span className="track-row__filename">
                        {track.folder ? `${track.folder} · ${track.name}` : track.name}
                      </span>
                    </span>

                    <span className="track-row__meta">
                      {track.genre && selectedGenre === 'ALL' && (
                        <span className="tag tag--violet">{track.genre}</span>
                      )}
                      <span className="tag">
                        {formatAudioBadge(track.mimeType, track.name)}
                      </span>
                      <span className="track-row__size">{formatBytes(track.size)}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          {remainingCount > 0 && (
            <div className="load-more-wrap">
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
              >
                Mostrar más ({remainingCount} restantes)
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
