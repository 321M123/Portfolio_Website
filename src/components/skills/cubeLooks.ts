/**
 * Surface + label presets for the skills cube (prototype switch: ?look=<id>).
 * Labels borrow the site's own vocabulary: JetBrains Mono, uppercase, wide tracking,
 * hairline `rule` borders and near-square corners.
 */
export type LabelStyle = 'strip' | 'badge' | 'mono' | 'mono-light';

export type Look = {
  id: string;
  glass: {
    transmission: number;
    roughness: number;
    anisotropicBlur: number;
    chromaticAberration: number;
    thickness: number;
    clearcoat: number;
    /** Base colour = brand colour mixed towards `mixTarget` by `mix` (0 = brand, 1 = target). */
    mixTarget: string;
    mix: number;
    attenuationDistance: number;
    envMapIntensity: number;
  };
  proxyOpacity: number;
  label: LabelStyle;
  /** Alpha of the soft light behind the logo (0 = none). */
  glow: number;
  /** Corner radius of each piece (edge 0.94). */
  radius: number;
};

export const LOOKS: Record<string, Look> = {
  current: {
    id: 'current',
    glass: { transmission: 0.78, roughness: 0.08, anisotropicBlur: 0.02, chromaticAberration: 0.035, thickness: 0.42, clearcoat: 0.6, mixTarget: '#ffffff', mix: 0.42, attenuationDistance: 1.25, envMapIntensity: 1 },
    proxyOpacity: 0.45,
    label: 'strip',
    glow: 0.55,
    radius: 0.11,
  },
  /** A: soft frosted acrylic, pale brand tint, site badge labels. */
  frosted: {
    id: 'frosted',
    glass: { transmission: 0.9, roughness: 0.25, anisotropicBlur: 0.45, chromaticAberration: 0.012, thickness: 0.8, clearcoat: 0.15, mixTarget: '#ffffff', mix: 0.68, attenuationDistance: 2.2, envMapIntensity: 0.8 },
    proxyOpacity: 0.3,
    label: 'badge',
    glow: 0,
    radius: 0.11,
  },
  /** B: clear, almost colourless glass; colour lives in the logo and a small square. */
  clear: {
    id: 'clear',
    glass: { transmission: 1, roughness: 0, anisotropicBlur: 0.02, chromaticAberration: 0.03, thickness: 0.35, clearcoat: 0.6, mixTarget: '#ffffff', mix: 0.9, attenuationDistance: 4, envMapIntensity: 1 },
    proxyOpacity: 0.22,
    label: 'mono',
    glow: 0.35,
    radius: 0.09,
  },
  /** C: opaque matte paper tiles, like the page itself; brand colour only in the mark. */
  paper: {
    id: 'paper',
    glass: { transmission: 0, roughness: 0.9, anisotropicBlur: 0, chromaticAberration: 0, thickness: 0, clearcoat: 0, mixTarget: '#ffffff', mix: 0.95, attenuationDistance: 10, envMapIntensity: 1.9 },
    proxyOpacity: 0.3,
    label: 'mono',
    glow: 0,
    radius: 0.04,
  },
  /** D: smoked ink glass (the site's #111), white mono labels. */
  ink: {
    id: 'ink',
    glass: { transmission: 0.6, roughness: 0.06, anisotropicBlur: 0.03, chromaticAberration: 0.02, thickness: 0.5, clearcoat: 0.8, mixTarget: '#15181c', mix: 0.82, attenuationDistance: 0.9, envMapIntensity: 1.2 },
    proxyOpacity: 0.5,
    label: 'mono-light',
    glow: 0.22,
    radius: 0.09,
  },
};

export const DEFAULT_LOOK = 'current';

export function lookFromUrl(): Look {
  if (typeof window === 'undefined') return LOOKS[DEFAULT_LOOK];
  const id = new URLSearchParams(window.location.search).get('look') ?? DEFAULT_LOOK;
  return LOOKS[id] ?? LOOKS[DEFAULT_LOOK];
}
