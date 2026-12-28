const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

export function getStreamUrl(fileId) {
  if (!fileId) {
    return '';
  }
  return `${API_BASE}/api/stream/${encodeURIComponent(fileId)}`;
}

export async function fetchTracks({ refresh = false } = {}) {
  const query = refresh ? '?refresh=true' : '';
  const response = await fetch(`${API_BASE}/api/tracks${query}`, {
    headers: { Accept: 'application/json' },
  });

  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(payload.error || `Error del servidor (${response.status})`);
    error.status = response.status;
    error.code = payload.code || null;
    error.missing = payload.missing || [];
    throw error;
  }

  return payload;
}

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return '—';
  }
  const units = ['B', 'KB', 'MB', 'GB'];
  const exp = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** exp;
  return `${value.toFixed(exp === 0 ? 0 : 1)} ${units[exp]}`;
}

export function formatAudioBadge(mimeType = '', fileName = '') {
  const extMatch = /\.([a-zA-Z0-9]+)$/.exec(fileName);
  if (extMatch) {
    return extMatch[1].toUpperCase();
  }
  if (mimeType.includes('/')) {
    return mimeType.split('/')[1].replace('mpeg', 'MP3').toUpperCase();
  }
  return 'AUDIO';
}
