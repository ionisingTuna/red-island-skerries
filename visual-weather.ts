/**
 * The slice of a Three.js material this module touches: its shader hook, the
 * cache key and the compiled program parameters.
 */
export interface RainMaterial {
  onBeforeCompile: (shader: ShaderParameters, renderer: unknown) => void;
  customProgramCacheKey: (() => string) | null;
}

/** The shader hooks a compiled Three.js program exposes to onBeforeCompile. */
export interface ShaderParameters {
  uniforms: Record<string, unknown>;
  fragmentShader: string;
}

/** How much cloud the sky carries. */
export type CloudMode = 'off' | 'light' | 'full';
/** Surface finishes that get a wet look in the rain. */
export type WetFinish = 'plaster' | 'slate' | 'metal';

export const cloudModes: readonly CloudMode[] = Object.freeze(['off','light','full']);

export function cloudMode(saved: unknown, compact: boolean): CloudMode {
  return cloudModes.includes(saved as CloudMode) ? (saved as CloudMode) : compact ? 'light' : 'full';
}

export function cloudStrength(
  { direct = 0, night = 0, overcast = 0 }: { direct?: number; night?: number; overcast?: number },
  mode: CloudMode,
  reduced = false,
): number {
  if (mode === 'off' || night || direct < .65) return 0;
  return (mode === 'light' ? .10 : .21) * (1 - overcast) * (reduced ? .75 : 1);
}

// Modify lighting response on the existing surface; no extra transparent panels or meshes.
const wetFinishes: Record<WetFinish, readonly [dark: number, shine: number, wetRoughness: number]> = {
  plaster: [.23,.02,.78],
  slate: [.13,.04,.73],
  metal: [.055,.12,.55],
};

export function rainFinish<T extends RainMaterial>(mat: T, kind: WetFinish, wetness: number): T {
  const [dark,shine,wetRoughness] = wetFinishes[kind], parent = mat.onBeforeCompile;
  mat.customProgramCacheKey = () => `red-rain-finish-${kind}`;
  mat.onBeforeCompile = (shader, renderer) => {
    parent.call(mat, shader, renderer);
    shader.uniforms.uFinishWet = wetness;
    shader.fragmentShader = 'uniform float uFinishWet;\n' + shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>\ndiffuseColor.rgb*=1.-uFinishWet*${dark.toFixed(3)};`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,${wetRoughness.toFixed(3)},uFinishWet);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\nfloat rainRim=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),3.);totalEmissiveRadiance+=vec3(.29,.33,.37)*rainRim*uFinishWet*${shine.toFixed(3)};`);
  };
  return mat;
}
