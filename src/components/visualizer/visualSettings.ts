import * as THREE from 'three';

/**
 * Everything the viewer can change about the look. In Wallpaper Engine these
 * come from the settings panel (wallpaper/project.json); in a browser the
 * defaults apply.
 */
export interface VisualSettings {
  /** 'rainbow': colour follows loudness, blue to red. 'single': one colour. */
  theme: 'rainbow' | 'single';
  /** The colour for the 'single' theme, as THREE-style 0..1 RGB. */
  color: [number, number, number];
  barCount: number;
  /** upright: bars stand and grow upward. horizon: they lie flat like spokes and float up as they grow. */
  barStyle: 'upright' | 'horizon';
  mirror: boolean;
  /** A small cap above each bar marks its recent peak, then falls. */
  peakCaps: boolean;
  /** 0..10: 0 spreads bars evenly over the frequencies; higher gives the bass more bars. */
  bassFocus: number;
  /** 0..10, 0 stops the camera turning. */
  spinSpeed: number;
  /** 0..10, 0 turns the bloom glow off. */
  glow: number;
  particleCount: number;
  /** 1..10, how high the camera sits above the floor. */
  cameraHeight: number;
  /**
   * battery: below screen resolution, at most 30 frames a second.
   * balanced: the screen's own resolution. sharp: up to twice that.
   */
  quality: 'battery' | 'balanced' | 'sharp';
  /** Lower the resolution while frames run slow, raise it again when there is room. */
  autoResolution: boolean;
  beatPulse: boolean;
  idleBreathing: boolean;
}

export const DEFAULT_VISUAL_SETTINGS: VisualSettings = {
  theme: 'rainbow',
  color: [0.13, 0.83, 0.93],
  barCount: 64,
  barStyle: 'upright',
  mirror: true,
  peakCaps: true,
  bassFocus: 5,
  spinSpeed: 3,
  glow: 5,
  particleCount: 400,
  cameraHeight: 5,
  quality: 'balanced',
  autoResolution: true,
  beatPulse: true,
  idleBreathing: true,
};

/** The theme reduced to what the colour function needs. */
export interface ColorTheme {
  single: boolean;
  hue: number;
  saturation: number;
  lightness: number;
}

export const toColorTheme = (
  theme: VisualSettings['theme'],
  r: number,
  g: number,
  b: number,
): ColorTheme => {
  const hsl = { h: 0, s: 0, l: 0 };
  // Wallpaper Engine's colour picker gives ordinary screen (sRGB) colours.
  new THREE.Color().setRGB(r, g, b, THREE.SRGBColorSpace).getHSL(hsl, THREE.SRGBColorSpace);
  return { single: theme === 'single', hue: hsl.h, saturation: hsl.s, lightness: hsl.l };
};

/**
 * Colour for a part of the scene at a given loudness (0..1).
 * Rainbow: hue runs blue (quiet) to red (loud) at the given lightness.
 * One colour: the chosen colour, its lightness blended with the part's, brighter when loud.
 */
export const themeColor = (
  theme: ColorTheme,
  intensity: number,
  lightness: number,
  out: THREE.Color,
) => {
  if (theme.single) {
    return out.setHSL(
      theme.hue,
      theme.saturation,
      Math.min(0.82, ((lightness + theme.lightness) / 2) * (0.75 + 0.5 * intensity)),
      THREE.SRGBColorSpace,
    );
  }
  return out.setHSL(0.66 - intensity * 0.66, 1, lightness);
};
