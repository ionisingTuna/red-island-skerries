// Deterministic, bounded tufts along the low thatch eaves, in pub-house coordinates.
// Kept separate from collision and the slate roof. All tufts are merged into
// the existing thatch material batch by the scene builder.
export function thatchEaveTufts() {
  let seed = 62547;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  return Array.from({ length: 108 }, (_, i) => {
    const width = .12 + random() * .16;
    const drop = .055 + random() * .105;
    return { x: -19.12 + i * (21.54 / 107), width, drop, z: .25 + random() * .025 };
  });
}
