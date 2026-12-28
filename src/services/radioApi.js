const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

export function resolveApiUrl(relativeOrAbsolute) {
  if (!relativeOrAbsolute) {
    return '';
  }
  if (/^https?:\/\//i.test(relativeOrAbsolute)) {
    return relativeOrAbsolute;
  }
  const normalized = relativeOrAbsolute.startsWith('/')
    ? relativeOrAbsolute
    : `/${relativeOrAbsolute}`;
  return `${API_BASE}${normalized}`;
}

export function getBroadcastEventsUrl() {
  return resolveApiUrl('/api/broadcast/events');
}

async function parseJsonResponse(response) {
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

export async function fetchBroadcastNow() {
  const response = await fetch(resolveApiUrl('/api/broadcast/now'), {
    headers: { Accept: 'application/json' },
    cache: 'no-store',
  });
  return parseJsonResponse(response);
}

export async function syncTrackDuration(itemId, durationSeconds) {
  if (!itemId || !Number.isFinite(durationSeconds) || durationSeconds < 1) {
    return null;
  }
  try {
    const response = await fetch(resolveApiUrl('/api/broadcast/sync-duration'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ itemId, durationSeconds }),
    });
    if (!response.ok) {
      return null;
    }
    return response.json();
  } catch {
    return null;
  }
}

export async function adminLogin(username, password) {
  const response = await fetch(resolveApiUrl('/api/admin/login'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({ username, password }),
  });
  return parseJsonResponse(response);
}

export async function fetchAdminMe(token) {
  const response = await fetch(resolveApiUrl('/api/admin/me'), {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
    },
  });
  return parseJsonResponse(response);
}

export async function fetchAdminClips(token) {
  const response = await fetch(resolveApiUrl('/api/admin/clips'), {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
    },
  });
  return parseJsonResponse(response);
}

export async function uploadAdminClip(token, { file, title, category, durationSeconds, notes, enabled = true }) {
  const formData = new FormData();
  formData.append('file', file);
  if (title) formData.append('title', title);
  if (category) formData.append('category', category);
  if (Number.isFinite(durationSeconds) && durationSeconds > 0) {
    formData.append('durationSeconds', String(durationSeconds));
  }
  if (notes) formData.append('notes', notes);
  formData.append('enabled', enabled ? 'true' : 'false');

  const response = await fetch(resolveApiUrl('/api/admin/clips'), {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: formData,
  });
  return parseJsonResponse(response);
}

export async function updateAdminClip(token, clipId, patch) {
  const response = await fetch(resolveApiUrl(`/api/admin/clips/${encodeURIComponent(clipId)}`), {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(patch),
  });
  return parseJsonResponse(response);
}

export async function deleteAdminClip(token, clipId) {
  const response = await fetch(resolveApiUrl(`/api/admin/clips/${encodeURIComponent(clipId)}`), {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  return parseJsonResponse(response);
}

export async function updateBroadcastConfig(token, patch) {
  const response = await fetch(resolveApiUrl('/api/admin/broadcast/config'), {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(patch),
  });
  return parseJsonResponse(response);
}

export async function adminSkipBroadcast(token) {
  const response = await fetch(resolveApiUrl('/api/admin/broadcast/skip'), {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  return parseJsonResponse(response);
}

export async function adminTriggerClip(token, clipId, mode = 'next') {
  const response = await fetch(resolveApiUrl('/api/admin/broadcast/trigger-clip'), {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ clipId, mode }),
  });
  return parseJsonResponse(response);
}

export async function adminRefreshLibrary(token) {
  const response = await fetch(resolveApiUrl('/api/admin/broadcast/refresh-library'), {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  return parseJsonResponse(response);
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

export function formatDuration(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return '00:00';
  }
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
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
