import { useCallback, useEffect, useState } from 'react';
import { fetchTracks } from './services/radioApi.js';
import { Header } from './components/Header.jsx';
import { RadioPlayer } from './components/RadioPlayer.jsx';
import { TrackList } from './components/TrackList.jsx';

const REPEAT_CYCLE = ['all', 'one', 'off'];

export default function App() {
  const [tracks, setTracks] = useState([]);
  const [currentTrackId, setCurrentTrackId] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [shuffle, setShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState('all');
  const [autoPlaySignal, setAutoPlaySignal] = useState(0);

  const loadLibrary = useCallback(async ({ refresh = false } = {}) => {
    setIsLoading(true);
    setError(null);

    try {
      const data = await fetchTracks({ refresh });
      const list = Array.isArray(data.tracks) ? data.tracks : [];
      setTracks(list);
      setCurrentTrackId((prevId) => {
        if (prevId && list.some((track) => track.id === prevId)) {
          return prevId;
        }
        return list.length > 0 ? list[0].id : null;
      });
    } catch (err) {
      setError({
        message: err.message || 'No se pudo conectar con el backend de Poison Radio.',
        code: err.code || null,
        missing: err.missing || [],
      });
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLibrary();
  }, [loadLibrary]);

  const currentIndex = tracks.findIndex((track) => track.id === currentTrackId);
  const currentTrack = currentIndex >= 0 ? tracks[currentIndex] : null;

  const selectTrackByIndex = useCallback(
    (nextIndex) => {
      if (tracks.length === 0) {
        return;
      }
      const safeIndex = ((nextIndex % tracks.length) + tracks.length) % tracks.length;
      setCurrentTrackId(tracks[safeIndex].id);
      setAutoPlaySignal((value) => value + 1);
    },
    [tracks]
  );

  const handleSelectTrack = useCallback((track) => {
    setCurrentTrackId(track.id);
    setAutoPlaySignal((value) => value + 1);
  }, []);

  const handleNext = useCallback(() => {
    if (tracks.length === 0) {
      return;
    }

    if (shuffle && tracks.length > 1) {
      let randomIndex = currentIndex;
      while (randomIndex === currentIndex) {
        randomIndex = Math.floor(Math.random() * tracks.length);
      }
      selectTrackByIndex(randomIndex);
      return;
    }

    if (currentIndex + 1 >= tracks.length && repeatMode === 'off') {
      setIsPlaying(false);
      return;
    }

    selectTrackByIndex(currentIndex + 1);
  }, [tracks.length, shuffle, currentIndex, repeatMode, selectTrackByIndex]);

  const handlePrevious = useCallback(() => {
    if (tracks.length === 0) {
      return;
    }
    selectTrackByIndex(currentIndex - 1);
  }, [tracks.length, currentIndex, selectTrackByIndex]);

  const handleCycleRepeat = useCallback(() => {
    setRepeatMode((prev) => {
      const nextIdx = (REPEAT_CYCLE.indexOf(prev) + 1) % REPEAT_CYCLE.length;
      return REPEAT_CYCLE[nextIdx];
    });
  }, []);

  return (
    <div className="app-shell">
      <div className="bg-glow bg-glow--green" aria-hidden="true" />
      <div className="bg-glow bg-glow--violet" aria-hidden="true" />

      <div className="app-container">
        <Header
          isPlaying={isPlaying}
          trackCount={tracks.length}
          isLoading={isLoading}
          isOnline={!error}
          onRefresh={() => loadLibrary({ refresh: true })}
        />

        <main className="main-stack">
          <RadioPlayer
            currentTrack={currentTrack}
            trackIndex={currentIndex}
            totalTracks={tracks.length}
            isPlaying={isPlaying}
            shuffle={shuffle}
            repeatMode={repeatMode}
            onPlayingChange={setIsPlaying}
            onNext={handleNext}
            onPrevious={handlePrevious}
            onToggleShuffle={() => setShuffle((prev) => !prev)}
            onCycleRepeat={handleCycleRepeat}
            autoPlaySignal={autoPlaySignal}
          />

          <TrackList
            tracks={tracks}
            currentTrackId={currentTrackId}
            isPlaying={isPlaying}
            isLoading={isLoading}
            error={error}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onSelectTrack={handleSelectTrack}
            onRetry={() => loadLibrary({ refresh: true })}
          />
        </main>

        <footer className="radio-footer">
          <span>Poison Radio · React + Vite → Express Stream Proxy → Google Drive API v3</span>
        </footer>
      </div>
    </div>
  );
}
