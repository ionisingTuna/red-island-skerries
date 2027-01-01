// Ambient types for the browser-only globals the game touches and for the
// debug hooks that main.js exposes so the browser smoke tests can drive the
// scene from the console.

export {};

declare global {
  interface Window {
    /** Vendor-prefixed AudioContext still needed on older iOS Safari. */
    webkitAudioContext?: typeof AudioContext;
    /** Debug hooks (window.__probe, window.__roofs, ...) read by browser tests. */
    [hook: `__${string}`]: any;
    /** Cinematic capture handle used by the recording tools. */
    redCinematic?: any;
  }

  interface Navigator {
    /** Non-standard but still shipped: physical keyboard detection. */
    keyboard?: { getLayoutMap?: () => Promise<Map<string, string>> };
  }
}
