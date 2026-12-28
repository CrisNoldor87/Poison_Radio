import { useEffect, useRef, useState } from 'react';
import { formatAudioBadge, formatBytes, getStreamUrl } from '../services/radioApi.js';

export function RadioPlayer({
  currentTrack,
  trackIndex,
  totalTracks,
  isPlaying,
  shuffle,
  repeatMode,
  onPlayingChange,
  onNext,
  onPrevious,
  onToggleShuffle,
  onCycleRepeat,
  autoPlaySignal,
}) {
  const audioRef = useRef(null);
  const [streamError, setStreamError] = useState('');
  const [isBuffering, setIsBuffering] = useState(false);

  const streamUrl = currentTrack ? getStreamUrl(currentTrack.id) : '';

  useEffect(() => {
    setStreamError('');
    setIsBuffering(false);

    const audio = audioRef.current;
    if (!audio || !streamUrl) {
      return;
    }

    audio.load();

    if (autoPlaySignal > 0) {
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          onPlayingChange(false);
        });
      }
    }
  }, [streamUrl, autoPlaySignal, onPlayingChange]);

  const handleTogglePlay = () => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) {
      return;
    }

    if (audio.paused) {
      audio.play().catch(() => {
        setStreamError('El navegador bloqueó la reproducción automática. Pulsa Play en el reproductor.');
      });
    } else {
      audio.pause();
    }
  };

  const handleEnded = () => {
    if (repeatMode === 'one' && audioRef.current) {
      audioRef.current.currentTime = 0;
      audioRef.current.play().catch(() => {});
      return;
    }
    onNext();
  };

  const repeatLabel =
    repeatMode === 'one'
      ? 'Repetir: 1'
      : repeatMode === 'all'
        ? 'Repetir: Lista'
        : 'Repetir: Off';

  return (
    <section className="player-deck" aria-label="Reproductor de radio">
      <div className="player-deck__top">
        <div className="now-playing">
          <div className={`visualizer ${isPlaying ? 'visualizer--active' : ''}`} aria-hidden="true">
            <span />
            <span />
            <span />
            <span />
            <span />
          </div>

          <div className="now-playing__meta">
            <span className="now-playing__label">
              {isBuffering
                ? 'CARGANDO STREAM…'
                : currentTrack
                  ? `PISTA ${trackIndex + 1} DE ${totalTracks}`
                  : 'SIN PISTA SELECCIONADA'}
            </span>
            <h2 className="now-playing__title">
              {currentTrack ? currentTrack.title : 'Selecciona una canción de la lista'}
            </h2>
            {currentTrack ? (
              <div className="now-playing__tags">
                {currentTrack.genre && (
                  <span className="tag tag--violet">{currentTrack.genre}</span>
                )}
                <span className="tag tag--accent">
                  {formatAudioBadge(currentTrack.mimeType, currentTrack.name)}
                </span>
                <span className="tag">{formatBytes(currentTrack.size)}</span>
                {currentTrack.folder && currentTrack.folder !== currentTrack.genre && (
                  <span className="tag" title={currentTrack.folder}>
                    {currentTrack.folder}
                  </span>
                )}
              </div>
            ) : (
              <p className="now-playing__hint">
                El audio se transmite en stream desde el backend Express sin exponer URLs de Google Drive.
              </p>
            )}
          </div>
        </div>

        <div className="deck-controls" role="group" aria-label="Controles de transmisión">
          <button
            type="button"
            className={`btn btn--chip ${shuffle ? 'btn--chip-active' : ''}`}
            onClick={onToggleShuffle}
            disabled={totalTracks < 2}
            aria-pressed={shuffle}
          >
            Aleatorio
          </button>

          <button
            type="button"
            className="btn btn--icon"
            onClick={onPrevious}
            disabled={totalTracks === 0}
            aria-label="Canción anterior"
            title="Anterior"
          >
            ⏮
          </button>

          <button
            type="button"
            className="btn btn--primary"
            onClick={handleTogglePlay}
            disabled={!currentTrack}
          >
            {isPlaying ? 'Pausar' : 'Reproducir'}
          </button>

          <button
            type="button"
            className="btn btn--icon"
            onClick={onNext}
            disabled={totalTracks === 0}
            aria-label="Siguiente canción"
            title="Siguiente"
          >
            ⏭
          </button>

          <button
            type="button"
            className={`btn btn--chip ${repeatMode !== 'off' ? 'btn--chip-active' : ''}`}
            onClick={onCycleRepeat}
            disabled={totalTracks === 0}
          >
            {repeatLabel}
          </button>
        </div>
      </div>

      <div className="audio-shell">
        <audio
          ref={audioRef}
          className="native-audio"
          controls
          preload="metadata"
          src={streamUrl || undefined}
          onPlay={() => {
            setStreamError('');
            onPlayingChange(true);
          }}
          onPause={() => onPlayingChange(false)}
          onWaiting={() => setIsBuffering(true)}
          onPlaying={() => setIsBuffering(false)}
          onCanPlay={() => setIsBuffering(false)}
          onEnded={handleEnded}
          onError={() => {
            setIsBuffering(false);
            onPlayingChange(false);
            if (currentTrack) {
              setStreamError('No se pudo reproducir el stream de audio. Verifica que el backend esté activo.');
            }
          }}
        >
          Tu navegador no soporta el elemento de audio HTML5.
        </audio>
      </div>

      {streamError && (
        <p className="inline-alert inline-alert--error" role="alert">
          {streamError}
        </p>
      )}
    </section>
  );
}
