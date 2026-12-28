import logoImg from '../assets/image/logo.png';

export function Header({
  isTunedIn,
  isLive,
  listenersCount,
  totalTracks,
  activeView,
  isAdminAuthenticated,
  onToggleView,
}) {
  const statusLabel = isTunedIn
    ? 'ON AIR · SINTONIZADO'
    : isLive
      ? 'SEÑAL EN VIVO'
      : 'FUERA DE LÍNEA';

  const statusClass = isTunedIn
    ? 'status-pill status-pill--live'
    : isLive
      ? 'status-pill status-pill--ready'
      : 'status-pill status-pill--offline';

  return (
    <header className="radio-header">
      <div className="brand-group">
        <div className={`brand-logo-wrap ${isTunedIn ? 'brand-logo-wrap--live' : ''}`}>
          <img
            src={logoImg}
            alt="Logo oficial de Schizoid Radio"
            className="brand-logo"
          />
        </div>
        <div>
          <p className="brand-eyebrow">CONTINUOUS LIVE BROADCASTING</p>
          <h1 className="brand-title">SCHIZOID RADIO</h1>
        </div>
      </div>

      <div className="header-actions">
        <span className={statusClass}>
          <span className="status-pill__dot" aria-hidden="true" />
          {statusLabel}
        </span>

        <span className="meta-pill" title="Oyentes conectados a la transmisión sincronizada">
          {listenersCount} {listenersCount === 1 ? 'oyente' : 'oyentes'}
        </span>

        {totalTracks > 0 && (
          <span className="meta-pill meta-pill--subtle" title="Catálogo activo en rotación">
            {totalTracks} pistas
          </span>
        )}

        <button
          type="button"
          className={`btn ${activeView === 'admin' ? 'btn--primary' : 'btn--ghost'}`}
          onClick={onToggleView}
        >
          {activeView === 'admin'
            ? 'Volver a Radio'
            : isAdminAuthenticated
              ? 'Cabina Admin ●'
              : 'Cabina Admin'}
        </button>
      </div>
    </header>
  );
}
