import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchTracks } from './services/radioApi.js';
import { Header } from './components/Header.jsx';
import { RadioPlayer } from './components/RadioPlayer.jsx';
import { TrackList } from './components/TrackList.jsx';

const REPEAT_CYCLE = ['all', 'one', 'off'];
const ALL_GENRES = 'ALL';

export default function App() {
  const [tracks, setTracks] = useState([]);
  const [genres, setGenres] = useState([]);
  const [selectedGenre, setSelectedGenre] = useState(ALL_GENRES);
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
      const availableGenres = Array.isArray(data.genres) ? data.genres : [];
      setTracks(list);
      setGenres(availableGenres);
      setSelectedGenre((prev) =>
        prev === ALL_GENRES || availableGenres.includes(prev) ? prev : ALL_GENRES
      );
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

  const stationTracks = useMemo(() => {
    if (selectedGenre === ALL_GENRES) {
      return tracks;
    }
    return tracks.filter((track) => track.genre === selectedGenre);
  }, [tracks, selectedGenre]);

  const currentTrack = useMemo(
    () => tracks.find((track) => track.id === currentTrackId) || null,
    [tracks, currentTrackId]
  );

  const activeQueue = stationTracks.length > 0 ? stationTracks : tracks;
  const currentQueueIndex = activeQueue.findIndex((track) => track.id === currentTrackId);

  const selectTrackByIndex = useCallback(
    (nextIndex) => {
      if (activeQueue.length === 0) {
        return;
      }
      const safeIndex = ((nextIndex % activeQueue.length) + activeQueue.length) % activeQueue.length;
      setCurrentTrackId(activeQueue[safeIndex].id);
      setAutoPlaySignal((value) => value + 1);
    },
    [activeQueue]
  );

  const handleSelectTrack = useCallback((track) => {
    setCurrentTrackId(track.id);
    setAutoPlaySignal((value) => value + 1);
  }, []);

  const handleSelectGenre = useCallback((genre) => {
    setSelectedGenre(genre);
  }, []);

  const handleNext = useCallback(() => {
    if (activeQueue.length === 0) {
      return;
    }

    if (shuffle && activeQueue.length > 1) {
      let randomIndex = currentQueueIndex;
      while (randomIndex === currentQueueIndex) {
        randomIndex = Math.floor(Math.random() * activeQueue.length);
      }
      selectTrackByIndex(randomIndex);
      return;
    }

    const baseIndex = currentQueueIndex >= 0 ? currentQueueIndex : -1;
    if (baseIndex + 1 >= activeQueue.length && repeatMode === 'off') {
      setIsPlaying(false);
      return;
    }

    selectTrackByIndex(baseIndex + 1);
  }, [activeQueue.length, shuffle, currentQueueIndex, repeatMode, selectTrackByIndex]);

  const handlePrevious = useCallback(() => {
    if (activeQueue.length === 0) {
      return;
    }
    const baseIndex = currentQueueIndex >= 0 ? currentQueueIndex : 0;
    selectTrackByIndex(baseIndex - 1);
  }, [activeQueue.length, currentQueueIndex, selectTrackByIndex]);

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
            trackIndex={currentQueueIndex >= 0 ? currentQueueIndex : 0}
            totalTracks={activeQueue.length}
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
            tracks={stationTracks}
            totalLibraryCount={tracks.length}
            genres={genres}
            selectedGenre={selectedGenre}
            onSelectGenre={handleSelectGenre}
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
