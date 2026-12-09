/**
 * Surface and label look of the skills cube: soft frosted acrylic with a pale brand tint,
 * and labels in the site's tag style (JetBrains Mono, uppercase, hairline `rule` border).
 */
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
  /** Opacity of the stand-ins seen through the glass. */
  proxyOpacity: number;
  /** Corner radius of each piece (edge 0.94). */
  radius: number;
};

export const LOOK: Look = {
  id: 'frosted',
  glass: {
    transmission: 0.9,
    roughness: 0.25,
    anisotropicBlur: 0.45,
    chromaticAberration: 0.012,
    thickness: 0.8,
    clearcoat: 0.15,
    mixTarget: '#ffffff',
    mix: 0.68,
    attenuationDistance: 2.2,
    envMapIntensity: 0.8,
  },
  proxyOpacity: 0.3,
  radius: 0.11,
};
