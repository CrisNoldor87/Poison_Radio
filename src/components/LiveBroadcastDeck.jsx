import { formatAudioBadge, formatBytes, formatDuration } from '../services/radioApi.js';
import { CometDialLoader } from './CometDialLoader.jsx';
import { DigitalEqualizer } from './DigitalEqualizer.jsx';
import { ElectricLogoVisualizer } from './ElectricLogoVisualizer.jsx';
import { ReflectiveGlassCard } from './ReflectiveGlassCard.jsx';

function formatSubtitleLine(item) {
  if (!item) return '';
  if (item.type === 'clip') {
    return item.album || item.categoryLabel || 'Schizoid Radio Studio';
  }
  const parts = [];
  if (item.artist) parts.push(item.artist);
  if (item.album) {
    parts.push(item.year ? `${item.album} (${item.year})` : item.album);
  } else if (item.year) {
    parts.push(String(item.year));
  }
  return parts.join(' · ') || item.genre || 'Schizoid Radio';
}

export function LiveBroadcastDeck({
  broadcastState,
  elapsedSeconds,
  isTunedIn,
  isBuffering,
  isLoading,
  error,
  streamError,
  volume,
  isMuted,
  onTuneToggle,
  onResync,
  onVolumeChange,
  onToggleMute,
  onRetry,
  equalizer,
}) {
  const current = broadcastState?.currentItem || null;
  const next = broadcastState?.nextItem || null;
  const history = broadcastState?.history || [];
  const duration = current?.durationSeconds || 0;
  const progressPct =
    duration > 0 ? Math.min(100, Math.max(0, (elapsedSeconds / duration) * 100)) : 0;

  const isClipOnAir = current?.type === 'clip';
  const hasVerifiedTags =
    current &&
    current.type === 'track' &&
    current.metadataSource &&
    current.metadataSource !== 'filename';

  if (error) {
    return (
      <ReflectiveGlassCard
        badge="SCHIZOID UNIT // SIGNAL LOST"
        status="OFFLINE"
        isActive={false}
      >
        <div className="state-card state-card--error" role="alert">
          <h3>
            {error.code === 'DRIVE_NOT_CONFIGURED'
              ? 'Falta configurar Google Drive en el backend'
              : 'No se pudo sincronizar la señal de Schizoid Radio'}
          </h3>
          <p>{error.message}</p>
          <button type="button" className="btn btn--primary" onClick={onRetry}>
            Reintentar sintonía
          </button>
        </div>
      </ReflectiveGlassCard>
    );
  }

  return (
    <div className="broadcast-layout">
      <ReflectiveGlassCard
        badge="SCHIZOID RADIO // MASTER RECEIVER"
        status={isTunedIn ? (isBuffering ? 'BUFFERING' : 'ON AIR · SYNC') : 'READY · LIVE'}
        isActive={isTunedIn}
      >
        {isLoading && !current ? (
          <div className="broadcast-loader-stage">
            <CometDialLoader
              size={118}
              ticks={36}
              label="Sintonizando Schizoid Radio…"
              sublabel="Sincronizando reloj maestro y transmisión continua"
            />
          </div>
        ) : (
          <div className="broadcast-hero">
            <ElectricLogoVisualizer
              analyserRef={equalizer.analyserRef}
              isTunedIn={isTunedIn}
              isBuffering={isBuffering}
              isLoading={isLoading}
            />

            <div className="broadcast-info">
              <div className="broadcast-info__topline">
                <span className={`type-chip ${isClipOnAir ? 'type-chip--studio' : 'type-chip--music'}`}>
                  {isClipOnAir ? `CABINA · ${current.categoryLabel}` : 'AL AIRE AHORA · SEÑAL ÚNICA'}
                </span>
                {current?.genre && !isClipOnAir && (
                  <span className="tag tag--purple">{current.genre}</span>
                )}
                {hasVerifiedTags && (
                  <span
                    className="tag tag--verified"
                    title={`Metadatos leídos directamente del archivo (${current.metadataSource})`}
                  >
                    {current.metadataSource}
                  </span>
                )}
                {broadcastState?.broadcastSettings?.activeGenre &&
                  broadcastState.broadcastSettings.activeGenre !== 'ALL' && (
                    <span className="tag tag--red">
                      Bloque: {broadcastState.broadcastSettings.activeGenre}
                    </span>
                  )}
              </div>

              <div className="track-identity">
                <h2 className="broadcast-title">
                  {current ? current.title : 'Esperando señal de emisión'}
                </h2>
                {current && (
                  <p className="broadcast-artist">
                    {isClipOnAir
                      ? current.artist || 'Schizoid Radio Studio'
                      : current.artist || 'Artista desconocido'}
                  </p>
                )}
              </div>

              {current ? (
                <div className="track-credits" aria-label="Ficha técnica de la pista">
                  {current.album && (
                    <span className="credit-pill">
                      <span className="credit-pill__k">Álbum</span>
                      <span className="credit-pill__v">{current.album}</span>
                    </span>
                  )}
                  {current.year && (
                    <span className="credit-pill">
                      <span className="credit-pill__k">Año</span>
                      <span className="credit-pill__v">{current.year}</span>
                    </span>
                  )}
                  {current.trackNumber && !isClipOnAir && (
                    <span className="credit-pill">
                      <span className="credit-pill__k">Pista</span>
                      <span className="credit-pill__v">#{current.trackNumber}</span>
                    </span>
                  )}
                  <span className="credit-pill credit-pill--audio">
                    <span className="credit-pill__k">Audio</span>
                    <span className="credit-pill__v">
                      {current.quality ||
                        `${current.format || formatAudioBadge(current.mimeType, current.name)} · ${formatBytes(current.size)}`}
                    </span>
                  </span>
                </div>
              ) : (
                <p className="broadcast-hint">
                  Emisión continua sincronizada en tiempo real para todos los oyentes.
                </p>
              )}

              {/* Barra de progreso SOLO LECTURA (el oyente no controla ni adelanta la transmisión) */}
              <div className="live-timeline" aria-label="Progreso en vivo de la emisión">
                <div className="live-timeline__bar-wrap">
                  <div className="live-timeline__bar">
                    <div
                      className="live-timeline__fill"
                      style={{ width: `${progressPct}%` }}
                    />
                    <span
                      className="live-timeline__cursor"
                      style={{ left: `${progressPct}%` }}
                      aria-hidden="true"
                    />
                  </div>
                </div>
                <div className="live-timeline__meta">
                  <span>{formatDuration(elapsedSeconds)}</span>
                  <span className="live-timeline__sync-label live-timeline__sync-label--full">
                    ● TRANSMISIÓN CONTINUA SINCRONIZADA
                  </span>
                  <span className="live-timeline__sync-label live-timeline__sync-label--short">
                    ● EN VIVO · SYNC
                  </span>
                  <span>{duration > 0 ? formatDuration(duration) : '--:--'}</span>
                </div>
              </div>

              {/* Controles del receptor de radio (Sintonizar + Volumen + Resincronizar) */}
              <div className="receiver-controls">
                <button
                  type="button"
                  className={`btn btn--tune ${isTunedIn ? 'btn--tune-live' : ''}`}
                  onClick={onTuneToggle}
                  disabled={!current}
                >
                  <span className="btn--tune__dot" aria-hidden="true" />
                  {isTunedIn ? 'Desconectar señal' : 'Sintonizar en vivo'}
                </button>

                <div className="volume-dock">
                  <button
                    type="button"
                    className="btn btn--icon"
                    onClick={onToggleMute}
                    aria-label={isMuted ? 'Activar sonido' : 'Silenciar'}
                    title={isMuted ? 'Activar sonido' : 'Silenciar'}
                  >
                    {isMuted || volume === 0 ? '🔇' : volume < 0.5 ? '🔉' : '🔊'}
                  </button>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.01"
                    value={isMuted ? 0 : volume}
                    onChange={(event) => onVolumeChange(Number(event.target.value))}
                    aria-label="Volumen del receptor"
                    className="volume-slider"
                  />
                  <span className="volume-readout">
                    {Math.round((isMuted ? 0 : volume) * 100)}%
                  </span>
                </div>

                {isTunedIn && (
                  <button
                    type="button"
                    className="btn btn--ghost btn--compact"
                    onClick={onResync}
                    title="Resincronizar al segundo exacto del servidor"
                  >
                    Resincronizar
                  </button>
                )}
              </div>

              {streamError && (
                <p className="inline-alert inline-alert--error" role="alert">
                  {streamError}
                </p>
              )}
            </div>
          </div>
        )}

        <DigitalEqualizer
          isTunedIn={isTunedIn}
          gains={equalizer.gains}
          eqEnabled={equalizer.eqEnabled}
          activePreset={equalizer.activePreset}
          analyserRef={equalizer.analyserRef}
          onBandChange={equalizer.setBandGain}
          onApplyPreset={equalizer.applyPreset}
          onToggleEq={equalizer.toggleEq}
          onResetEq={equalizer.resetEq}
        />
      </ReflectiveGlassCard>

      <section className="schedule-grid" aria-label="Programación de la emisora">
        <div className="schedule-card">
          <div className="schedule-card__header">
            <span className="schedule-card__eyebrow">PRÓXIMO EN ANTENA</span>
            <h3>A continuación</h3>
          </div>

          {next ? (
            <div className="up-next-box">
              <div className="up-next-box__badges">
                <span className={`tag ${next.type === 'clip' ? 'tag--red' : 'tag--purple'}`}>
                  {next.type === 'clip' ? next.categoryLabel : next.genre}
                </span>
                {next.year && <span className="tag">{next.year}</span>}
                <span className="tag">{formatDuration(next.durationSeconds)}</span>
              </div>
              <p className="up-next-box__title">{next.title}</p>
              <p className="up-next-box__artist">
                {next.artist || (next.type === 'clip' ? 'Schizoid Radio Studio' : 'Artista desconocido')}
              </p>
              {next.album && (
                <p className="up-next-box__sub">Álbum: {next.album}</p>
              )}
            </div>
          ) : (
            <p className="muted-copy">Preparando siguiente pista en rotación…</p>
          )}

          <div className="broadcast-notice">
            <strong>Modo Broadcasting:</strong> todos los oyentes escuchan exactamente la misma
            señal continua en tiempo real. No es posible pausar, adelantar ni elegir pistas
            individuales.
          </div>
        </div>

        <div className="schedule-card">
          <div className="schedule-card__header">
            <span className="schedule-card__eyebrow">BITÁCORA DE EMISIÓN</span>
            <h3>Recién sonó</h3>
          </div>

          {history.length === 0 ? (
            <p className="muted-copy">
              El historial aparecerá conforme avancen las pistas y conectores al aire.
            </p>
          ) : (
            <ul className="history-list" role="list">
              {history.slice(0, 8).map((item, idx) => (
                <li className="history-row" key={`${item.queueKey || item.id}-${idx}`}>
                  <span className="history-row__idx">{String(idx + 1).padStart(2, '0')}</span>
                  <div className="history-row__info">
                    <span className="history-row__title">{item.title}</span>
                    <span className="history-row__sub">{formatSubtitleLine(item)}</span>
                  </div>
                  <span className={`tag ${item.type === 'clip' ? 'tag--red' : 'tag--purple'}`}>
                    {item.type === 'clip' ? item.categoryLabel : item.genre}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
