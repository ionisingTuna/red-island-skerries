import { clamp } from './geography.js';

export const ALLOWED_SCENES = Object.freeze(['red-island', 'harbour', 'strand', 'link', 'manowar']);
export const ALLOWED_MODES = Object.freeze(['walk', 'skate', 'fly', 'swim']);
export const ALLOWED_LIGHTS = Object.freeze(['dawn', 'noon', 'golden', 'dusk', 'night', 'rain']);
export const ALLOWED_WEATHERS = Object.freeze(['clear', 'cloud', 'rain', 'mist']);

export const DEFAULT_COORD_LIMIT = 2400;

function roundNum(value, decimals = 2) {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function parseFinite(raw) {
  if (raw == null || raw === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

/**
 * Encode a camera/player viewpoint into a compact, validated URL query string.
 */
export function encodeSpotLink({
  x,
  z,
  yaw = 0,
  pitch = 0,
  scene = 'red-island',
  mode = 'walk',
  light = null,
  weather = null,
} = {}, { maxCoord = DEFAULT_COORD_LIMIT } = {}) {
  const params = new URLSearchParams();
  if (Number.isFinite(x) && Number.isFinite(z)) {
    params.set('x', String(roundNum(clamp(x, -maxCoord, maxCoord), 1)));
    params.set('z', String(roundNum(clamp(z, -maxCoord, maxCoord), 1)));
  }
  if (Number.isFinite(yaw)) params.set('yaw', String(roundNum(yaw, 3)));
  if (Number.isFinite(pitch)) params.set('pitch', String(roundNum(clamp(pitch, -1.45, 1.45), 3)));
  if (ALLOWED_SCENES.includes(scene)) params.set('scene', scene);
  if (ALLOWED_MODES.includes(mode)) params.set('mode', mode);
  if (light && ALLOWED_LIGHTS.includes(light)) params.set('light', light);
  if (weather && ALLOWED_WEATHERS.includes(weather)) params.set('weather', weather);
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

/**
 * Decode and sanitize a spot deep link query string.
 * Returns null if no usable spot parameters are present.
 */
export function decodeSpotLink(search = '', { maxCoord = DEFAULT_COORD_LIMIT } = {}) {
  const raw = typeof search === 'string' ? search.replace(/^\?/, '') : '';
  if (!raw) return null;
  const params = new URLSearchParams(raw);

  const x = parseFinite(params.get('x'));
  const z = parseFinite(params.get('z'));
  const yaw = parseFinite(params.get('yaw'));
  const pitch = parseFinite(params.get('pitch'));
  const sceneRaw = params.get('scene');
  const modeRaw = params.get('mode');
  const lightRaw = params.get('light');
  const weatherRaw = params.get('weather');

  const scene = sceneRaw && ALLOWED_SCENES.includes(sceneRaw) ? sceneRaw : null;
  const mode = modeRaw && ALLOWED_MODES.includes(modeRaw) ? modeRaw : null;
  const light = lightRaw && ALLOWED_LIGHTS.includes(lightRaw) ? lightRaw : null;
  const weather = weatherRaw && ALLOWED_WEATHERS.includes(weatherRaw) ? weatherRaw : null;

  const hasCoords = x !== null && z !== null;
  if (!hasCoords && !scene && !mode && !light && !weather) return null;

  return {
    x: hasCoords ? clamp(x, -maxCoord, maxCoord) : null,
    z: hasCoords ? clamp(z, -maxCoord, maxCoord) : null,
    yaw: yaw !== null ? yaw : 0,
    pitch: pitch !== null ? clamp(pitch, -1.45, 1.45) : 0,
    scene: scene ?? 'red-island',
    mode: mode ?? 'walk',
    light,
    weather,
  };
}
