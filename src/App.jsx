import { useCallback, useEffect, useRef, useState } from 'react';
import {
  fetchAdminMe,
  fetchBroadcastNow,
  getBroadcastEventsUrl,
  resolveApiUrl,
  syncTrackDuration,
} from './services/radioApi.js';
import { useAudioEqualizer } from './hooks/useAudioEqualizer.js';
import { Header } from './components/Header.jsx';
import { LiveBroadcastDeck } from './components/LiveBroadcastDeck.jsx';
import { AdminPanel } from './components/AdminPanel.jsx';

const ADMIN_TOKEN_KEY = 'schizoid_admin_token';
const DRIFT_TOLERANCE_SECONDS = 2.6;

export default function App() {
  const audioRef = useRef(null);
  const clockOffsetRef = useRef(0);
  const currentQueueKeyRef = useRef(null);
  const reportedDurationKeyRef = useRef(null);
  const intentionalDisconnectRef = useRef(false);

  const [broadcastState, setBroadcastState] = useState(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [isTunedIn, setIsTunedIn] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [streamError, setStreamError] = useState('');

  const [volume, setVolume] = useState(0.85);
  const [isMuted, setIsMuted] = useState(false);
  const [activeView, setActiveView] = useState('radio'); // 'radio' | 'admin'

  const [adminToken, setAdminToken] = useState(() => sessionStorage.getItem(ADMIN_TOKEN_KEY) || '');
  const [adminUser, setAdminUser] = useState(null);

  const equalizer = useAudioEqualizer(audioRef);

  const computeLiveOffset = useCallback((state) => {
    if (!state?.currentItem || !state.startedAtMs) {
      return 0;
    }
    const estimatedServerNow = Date.now() + clockOffsetRef.current;
    const elapsed = Math.max(0, (estimatedServerNow - state.startedAtMs) / 1000);
    const maxSafe = Math.max(0, (state.currentItem.durationSeconds || 0) - 0.5);
    return maxSafe > 0 ? Math.min(elapsed, maxSafe) : elapsed;
  }, []);

  const applyBroadcastState = useCallback(
    (incoming) => {
      if (!incoming) {
        return;
      }
      if (typeof incoming.serverTimeMs === 'number') {
        clockOffsetRef.current = incoming.serverTimeMs - Date.now();
      }
      setBroadcastState(incoming);
      setElapsedSeconds(computeLiveOffset(incoming));
      setError(null);
      setIsLoading(false);
    },
    [computeLiveOffset]
  );

  const refreshBroadcastNow = useCallback(async () => {
    try {
      const state = await fetchBroadcastNow();
      applyBroadcastState(state);
      return state;
    } catch (err) {
      setError({
        message: err.message || 'No se pudo conectar con la señal de Schizoid Radio.',
        code: err.code || null,
      });
      setIsLoading(false);
      return null;
    }
  }, [applyBroadcastState]);

  // Validar token admin guardado en sessionStorage
  useEffect(() => {
    if (!adminToken) {
      setAdminUser(null);
      return;
    }
    fetchAdminMe(adminToken)
      .then((res) => {
        setAdminUser(res.user || { username: 'admin72' });
      })
      .catch(() => {
        sessionStorage.removeItem(ADMIN_TOKEN_KEY);
        setAdminToken('');
        setAdminUser(null);
      });
  }, [adminToken]);

  // Carga inicial + suscripción SSE en tiempo real + respaldo periódico
  useEffect(() => {
    refreshBroadcastNow();

    let eventSource = null;
    try {
      eventSource = new EventSource(getBroadcastEventsUrl());

      eventSource.addEventListener('broadcast_update', (event) => {
        try {
          const payload = JSON.parse(event.data);
          applyBroadcastState(payload);
        } catch {
          // noop
        }
      });

      eventSource.addEventListener('listeners', (event) => {
        try {
          const { listenersCount } = JSON.parse(event.data);
          setBroadcastState((prev) => (prev ? { ...prev, listenersCount } : prev));
        } catch {
          // noop
        }
      });

      eventSource.addEventListener('heartbeat', (event) => {
        try {
          const { serverTimeMs, listenersCount } = JSON.parse(event.data);
          if (typeof serverTimeMs === 'number') {
            clockOffsetRef.current = serverTimeMs - Date.now();
          }
          if (typeof listenersCount === 'number') {
            setBroadcastState((prev) => (prev ? { ...prev, listenersCount } : prev));
          }
        } catch {
          // noop
        }
      });
    } catch {
      // fallback polling cubrirá la sincronización
    }

    const fallbackInterval = window.setInterval(() => {
      refreshBroadcastNow();
    }, 20_000);

    return () => {
      window.clearInterval(fallbackInterval);
      if (eventSource) {
        eventSource.close();
      }
    };
  }, [refreshBroadcastNow, applyBroadcastState]);

  // Sincronización del elemento <audio> con la pista activa al aire
  const syncAudioElementToLive = useCallback(
    async (state, { forceReload = false } = {}) => {
      const audio = audioRef.current;
      const item = state?.currentItem;
      if (!audio || !item) {
        return;
      }

      const streamUrl = resolveApiUrl(item.streamUrl);
      const liveOffset = computeLiveOffset(state);
      const isNewQueueItem = currentQueueKeyRef.current !== item.queueKey;

      if (isNewQueueItem || forceReload || !audio.src) {
        currentQueueKeyRef.current = item.queueKey;
        setStreamError('');
        setIsBuffering(true);
        audio.src = streamUrl;
        audio.load();

        const seekAndPlay = () => {
          const freshOffset = computeLiveOffset(state);
          if (Number.isFinite(audio.duration) && audio.duration > 1) {
            audio.currentTime = Math.min(freshOffset, Math.max(0, audio.duration - 0.4));
          } else {
            audio.currentTime = freshOffset;
          }
          audio.play().catch(() => {
            setStreamError('El navegador bloqueó el audio. Pulsa "Sintonizar en vivo" de nuevo.');
            setIsTunedIn(false);
          });
        };

        if (audio.readyState >= 1) {
          seekAndPlay();
        } else {
          audio.addEventListener('loadedmetadata', seekAndPlay, { once: true });
        }
      } else {
        if (Math.abs(audio.currentTime - liveOffset) > DRIFT_TOLERANCE_SECONDS) {
          if (Number.isFinite(audio.duration) && audio.duration > 1) {
            audio.currentTime = Math.min(liveOffset, Math.max(0, audio.duration - 0.4));
          }
        }
        if (audio.paused) {
          audio.play().catch(() => {});
        }
      }
    },
    [computeLiveOffset]
  );

  // Cuando cambia la pista en emisión y el oyente está sintonizado, cambiar automáticamente
  useEffect(() => {
    if (!isTunedIn || !broadcastState?.currentItem) {
      return;
    }
    if (currentQueueKeyRef.current !== broadcastState.currentItem.queueKey) {
      syncAudioElementToLive(broadcastState);
    }
  }, [isTunedIn, broadcastState, syncAudioElementToLive]);

  // Reloj visual en vivo (250 ms) y autocorrección de deriva
  useEffect(() => {
    if (!broadcastState?.currentItem) {
      return undefined;
    }

    const timer = window.setInterval(() => {
      const liveOffset = computeLiveOffset(broadcastState);
      setElapsedSeconds(liveOffset);

      if (isTunedIn && audioRef.current && !audioRef.current.paused && !isBuffering) {
        const audio = audioRef.current;
        if (
          Number.isFinite(audio.duration) &&
          audio.duration > 1 &&
          Math.abs(audio.currentTime - liveOffset) > DRIFT_TOLERANCE_SECONDS
        ) {
          audio.currentTime = Math.min(liveOffset, Math.max(0, audio.duration - 0.4));
        }
      }
    }, 250);

    return () => window.clearInterval(timer);
  }, [broadcastState, isTunedIn, isBuffering, computeLiveOffset]);

  // Aplicar volumen / silencio al elemento <audio>
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) {
      return;
    }
    audio.volume = volume;
    audio.muted = isMuted;
  }, [volume, isMuted]);

  const handleTuneToggle = async () => {
    const audio = audioRef.current;
    if (!audio) {
      return;
    }

    if (isTunedIn) {
      intentionalDisconnectRef.current = true;
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      currentQueueKeyRef.current = null;
      setIsTunedIn(false);
      setIsBuffering(false);
      return;
    }

    intentionalDisconnectRef.current = false;
    setStreamError('');
    equalizer.ensureAudioGraph();
    setIsTunedIn(true);

    const latest = (await refreshBroadcastNow()) || broadcastState;
    if (latest?.currentItem) {
      await syncAudioElementToLive(latest, { forceReload: true });
    }
  };

  const handleResync = async () => {
    const latest = await refreshBroadcastNow();
    if (latest?.currentItem && isTunedIn) {
      await syncAudioElementToLive(latest, { forceReload: true });
    }
  };

  const handleLoadedMetadata = () => {
    const audio = audioRef.current;
    const item = broadcastState?.currentItem;
    if (!audio || !item || !Number.isFinite(audio.duration) || audio.duration < 1) {
      return;
    }

    if (reportedDurationKeyRef.current !== item.queueKey) {
      reportedDurationKeyRef.current = item.queueKey;
      syncTrackDuration(item.id, audio.duration);
    }
  };

  const handleAudioEnded = () => {
    if (!isTunedIn) {
      return;
    }
    const audio = audioRef.current;
    const item = broadcastState?.currentItem;
    if (audio && item && Number.isFinite(audio.duration) && audio.duration > 1) {
      syncTrackDuration(item.id, audio.duration).finally(() => {
        refreshBroadcastNow();
      });
    } else {
      refreshBroadcastNow();
    }
  };

  const handleAudioPause = () => {
    // Si el oyente pausa por teclas multimedia del sistema, desconectamos para mantener señal única en vivo
    if (!intentionalDisconnectRef.current && isTunedIn && audioRef.current && !audioRef.current.ended) {
      currentQueueKeyRef.current = null;
      setIsTunedIn(false);
      setIsBuffering(false);
    }
  };

  const handleLoginSuccess = (session) => {
    sessionStorage.setItem(ADMIN_TOKEN_KEY, session.token);
    setAdminToken(session.token);
    setAdminUser(session.user);
  };

  const handleLogout = () => {
    sessionStorage.removeItem(ADMIN_TOKEN_KEY);
    setAdminToken('');
    setAdminUser(null);
  };

  return (
    <div className="app-shell">
      <div className="bg-glow bg-glow--red" aria-hidden="true" />
      <div className="bg-glow bg-glow--purple" aria-hidden="true" />

      {/* Elemento de audio global montado siempre para que la radio no se corte al entrar a Admin */}
      <audio
        ref={audioRef}
        crossOrigin="anonymous"
        preload="auto"
        onLoadedMetadata={handleLoadedMetadata}
        onWaiting={() => setIsBuffering(true)}
        onPlaying={() => {
          setIsBuffering(false);
          setStreamError('');
        }}
        onCanPlay={() => setIsBuffering(false)}
        onEnded={handleAudioEnded}
        onPause={handleAudioPause}
        onError={() => {
          if (isTunedIn) {
            setIsBuffering(false);
            setStreamError('Interrupción temporal en el stream. Pulsa "Resincronizar" para reconectar.');
          }
        }}
      />

      <div className="app-container">
        <Header
          isTunedIn={isTunedIn}
          isLive={Boolean(broadcastState?.live)}
          listenersCount={broadcastState?.listenersCount || 0}
          totalTracks={broadcastState?.totalTracks || 0}
          activeView={activeView}
          isAdminAuthenticated={Boolean(adminToken)}
          onToggleView={() => setActiveView((view) => (view === 'admin' ? 'radio' : 'admin'))}
        />

        <main className="main-stack">
          {activeView === 'admin' ? (
            <AdminPanel
              token={adminToken}
              adminUser={adminUser}
              broadcastState={broadcastState}
              onLoginSuccess={handleLoginSuccess}
              onLogout={handleLogout}
              onBroadcastStateUpdated={applyBroadcastState}
            />
          ) : (
            <LiveBroadcastDeck
              broadcastState={broadcastState}
              elapsedSeconds={elapsedSeconds}
              isTunedIn={isTunedIn}
              isBuffering={isBuffering}
              isLoading={isLoading}
              error={error}
              streamError={streamError}
              volume={volume}
              isMuted={isMuted}
              onTuneToggle={handleTuneToggle}
              onResync={handleResync}
              onVolumeChange={(nextVol) => {
                setVolume(nextVol);
                if (nextVol > 0 && isMuted) {
                  setIsMuted(false);
                }
              }}
              onToggleMute={() => setIsMuted((prev) => !prev)}
              onRetry={refreshBroadcastNow}
              equalizer={equalizer}
            />
          )}
        </main>

        <footer className="radio-footer">
          <span>Schizoid Radio · Emisión Continua Sincronizada · React + Express + Google Drive API v3</span>
        </footer>
      </div>
    </div>
  );
}
