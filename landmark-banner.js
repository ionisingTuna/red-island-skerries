/**
 * Pure passive landmark arrival banner tracker with per-zone cooldown.
 */
export function createLandmarkBannerTracker({
  zones = [],
  cooldownSec = 90,
  displaySec = 3.6,
} = {}) {
  const lastShown = new Map();
  let current = null;
  let shownAt = -Infinity;

  return {
    reset() {
      lastShown.clear();
      current = null;
      shownAt = -Infinity;
    },
    dismiss() {
      current = null;
    },
    get current() {
      return current;
    },
    update(x, z, now = 0) {
      if (current && now - shownAt >= displaySec) {
        current = null;
      }
      if (current) return current;

      for (const zone of zones) {
        if (!zone || !Number.isFinite(zone.x) || !Number.isFinite(zone.z)) continue;
        const radius = Number.isFinite(zone.radius) ? zone.radius : 18;
        if (Math.hypot(x - zone.x, z - zone.z) > radius) continue;
        const prev = lastShown.get(zone.id);
        if (prev !== undefined && now - prev < cooldownSec) continue;
        lastShown.set(zone.id, now);
        current = { id: zone.id, title: zone.title, subtitle: zone.subtitle ?? '' };
        shownAt = now;
        return current;
      }
      return null;
    },
  };
}
