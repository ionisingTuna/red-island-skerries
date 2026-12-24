import { decodeSpotLink, encodeSpotLink } from './spot-link.js';

export const MAX_FAVOURITE_SPOTS = 12;
export const FAVOURITE_STORAGE_KEY = 'red-island:favourites:v1';

function sanitizeLabel(label) {
  const clean = String(label ?? '').trim().replace(/\s+/g, ' ');
  return clean.slice(0, 48) || 'Saved spot';
}

export function normalizeSpot(entry) {
  if (!entry || !Number.isFinite(entry.x) || !Number.isFinite(entry.z)) return null;
  const query = encodeSpotLink(entry);
  const decoded = decodeSpotLink(query);
  if (!decoded) return null;
  return {
    id: String(entry.id || `${decoded.scene}:${Math.round(decoded.x)}:${Math.round(decoded.z)}`),
    label: sanitizeLabel(entry.label),
    ...decoded,
    query,
    savedAt: Number.isFinite(entry.savedAt) ? entry.savedAt : Date.now(),
  };
}

export function addFavouriteSpot(list = [], entry, { max = MAX_FAVOURITE_SPOTS } = {}) {
  const spot = normalizeSpot(entry);
  if (!spot) return [...list];
  const filtered = list.filter((item) => item && item.id !== spot.id);
  return [spot, ...filtered].slice(0, Math.max(1, max));
}

export function renameFavouriteSpot(list = [], id, newLabel) {
  const label = sanitizeLabel(newLabel);
  return list.map((item) => (item && item.id === id ? { ...item, label } : item));
}

export function removeFavouriteSpot(list = [], id) {
  return list.filter((item) => item && item.id !== id);
}

export function serializeFavourites(list = []) {
  return JSON.stringify(list.map(normalizeSpot).filter(Boolean));
}

export function parseFavourites(raw) {
  try {
    const parsed = JSON.parse(raw || '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed.map(normalizeSpot).filter(Boolean).slice(0, MAX_FAVOURITE_SPOTS);
  } catch {
    return [];
  }
}
