export function Header({ isPlaying, trackCount, isLoading, isOnline, onRefresh }) {
  const statusLabel = isPlaying
    ? 'ON AIR'
    : isOnline
      ? 'STANDBY'
      : 'SIN CONEXIÓN';

  const statusClass = isPlaying
    ? 'status-pill status-pill--live'
    : isOnline
      ? 'status-pill status-pill--ready'
      : 'status-pill status-pill--offline';

  return (
    <header className="radio-header">
      <div className="brand-group">
        <div className="brand-mark" aria-hidden="true">
          <span className="brand-mark__ring" />
          <span className="brand-mark__core" />
        </div>
        <div>
          <p className="brand-eyebrow">WEB RADIO STREAMING PROXY</p>
          <h1 className="brand-title">POISON RADIO</h1>
        </div>
      </div>

      <div className="header-actions">
        <span className={statusClass}>
          <span className="status-pill__dot" aria-hidden="true" />
          {statusLabel}
        </span>

        <span className="track-counter" title="Pistas disponibles en la librería">
          {trackCount} {trackCount === 1 ? 'pista' : 'pistas'}
        </span>

        <button
          type="button"
          className="btn btn--ghost"
          onClick={onRefresh}
          disabled={isLoading}
          title="Recargar lista de canciones desde Google Drive vía backend"
        >
          {isLoading ? 'Actualizando…' : 'Actualizar'}
        </button>
      </div>
    </header>
  );
}
