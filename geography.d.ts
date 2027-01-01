// Types for geography.js, the shared spatial helpers. The module stays plain
// JavaScript; this declaration gives the typed modules a checked surface.

/** A local map point in metres: easting then northing offset from ORIGIN. */
export type Point2 = [number, number];
/** A terrain point: x, height, z. */
export type Point3 = [number, number, number];
/** Height lookup in metres above sea level for a local map position. */
export type TerrainFn = (x: number, z: number) => number;
/** One mapped feature: source id, its ring or line, then tag values in source order. */
export type MappedFeature = [id: number, points: Point2[], ...tags: string[]];

export interface Place {
  id: string;
  name: string;
  note: string;
  x: number;
  z: number;
  yaw?: number;
}

/** Anything the walkability rules can ask about the world. */
export interface PassableGrid {
  inBounds?: (x: number, z: number, gap?: number) => boolean;
  accessible?: (x: number, z: number) => boolean;
  sample: (x: number, z: number, channel?: number) => number;
  terrain: TerrainFn;
}

/** The baked terrain sampler: height, plus distance to shore on channel 1. */
export interface TerrainGrid {
  sample: (x: number, z: number, channel?: number) => number;
  terrain: TerrainFn;
}

export const BOUNDS: Readonly<{ x0: number; x1: number; z0: number; z1: number; width: number; height: number; step: number }>;
export const ORIGIN: Readonly<{ easting: number; northing: number }>;
export const WATER: number;
export const places: readonly Place[];

export const clamp: (v: number, a: number, b: number) => number;
export const mix: (a: number, b: number, t: number) => number;
export function smooth(a: number, b: number, x: number): number;
export const angleDifference: (a: number, b: number) => number;
export function pointInPolygon(x: number, z: number, p: readonly Point2[]): boolean;
export function segmentDistance(x: number, z: number, a: Point2, b: Point2): number;
export function lineDistance(x: number, z: number, points: readonly Point2[]): number;
export function fenceSpan(a: Point2, b: Point2, terrain: TerrainFn, spacing?: number): Point3[];
export function playgroundEdges(data: { areas: readonly MappedFeature[]; paths: readonly MappedFeature[] }): [Point2, Point2][];
export function renderedGround(terrain: TerrainFn, x: number, z: number, quality: boolean): number;
export function makeGrid(buffer: ArrayBuffer): TerrainGrid;
export function cameraClearance(want: number, isBlocked: (distance: number) => boolean): number;
export const inBounds: (x: number, z: number, gap?: number) => boolean;
export function gamePassable(
  grid: PassableGrid,
  x: number,
  z: number,
  blocks?: (x: number, z: number) => boolean,
  water?: number,
): boolean;
