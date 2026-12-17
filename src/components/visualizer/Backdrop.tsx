import { useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { ColorTheme } from './visualSettings';

/**
 * The page behind the scene: a dark backdrop with a soft coloured glow in the
 * middle that follows the bass, darkened towards the top.
 *
 * Drawn inside the 3D scene as one full-screen pass. As a page element it
 * had to be repainted across the whole screen on every frame, which cost
 * more than drawing it here, and it kept the 3D canvas see-through.
 */

// The colour is worked out at the corners of a coarse grid and blended
// across each cell, rather than for every pixel: the gradient is soft
// enough that it looks the same, and the per-pixel work is next to nothing.
const vertexShader = /* glsl */ `
  uniform vec3 uBackground;
  uniform vec3 uCard;
  uniform vec3 uGlow;      // colour at the middle
  uniform vec3 uGlowEdge;  // darker colour further out
  uniform float uOpacity;
  uniform float uSpread;   // 0..1, where the darker colour sits
  varying vec3 vColor;

  vec3 toLinear(vec3 c) {
    return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c));
  }

  void main() {
    // Distance from the middle: 1 at the corners, in an ellipse the screen's shape.
    float d = length(uv - 0.5) * 1.41421;

    // Glow: full at the middle, half and darker at uSpread, gone at 0.7.
    vec3 glow = mix(uGlow, uGlowEdge, smoothstep(0.0, uSpread, d));
    float glowAlpha = uOpacity * mix(1.0, 0.5, clamp(d / uSpread, 0.0, 1.0))
      * (1.0 - smoothstep(uSpread, 0.7, d));
    vec3 color = mix(uBackground, glow, glowAlpha);

    // Shade: solid backdrop at the top, thinning to 80% halfway down,
    // then a slightly lighter half-strength shade at the bottom.
    float y = 1.0 - uv.y;
    vec3 shade = mix(uBackground, uCard, clamp(y * 2.0 - 1.0, 0.0, 1.0));
    float shadeAlpha = y < 0.5 ? mix(1.0, 0.8, y * 2.0) : mix(0.8, 0.5, y * 2.0 - 1.0);
    color = mix(color, shade, shadeAlpha);

    // Worked out in screen colours; the renderer expects linear light.
    vColor = toLinear(color);
    // Straight onto the screen, at the very back.
    gl_Position = vec4(position.xy, 1.0, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  varying vec3 vColor;
  void main() {
    gl_FragColor = vec4(vColor, 1.0);
    #include <colorspace_fragment>
  }
`;

const srgb = (hex: string) => {
  const c = new THREE.Color();
  c.setStyle(hex, THREE.NoColorSpace);
  return c;
};

export const Backdrop = ({ frequencyData, theme }: { frequencyData: Uint8Array; theme: ColorTheme }) => {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms: {
          uBackground: { value: srgb('#080a0c') },
          uCard: { value: srgb('#0f131a') },
          uGlow: { value: new THREE.Color() },
          uGlowEdge: { value: new THREE.Color() },
          uOpacity: { value: 0.1 },
          uSpread: { value: 0.5 },
        },
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      }),
    [],
  );

  useFrame(() => {
    const bassRange = Math.floor(frequencyData.length * 0.3);
    let bassSum = 0;
    let sum = 0;
    for (let i = 0; i < frequencyData.length; i++) {
      if (i < bassRange) bassSum += frequencyData[i];
      sum += frequencyData[i];
    }
    const bass = bassSum / bassRange / 255;
    const level = sum / frequencyData.length / 255;

    // Rainbow runs blue (quiet) to red (loud); one colour keeps its hue.
    const hue = theme.single ? theme.hue : (240 - bass * 240) / 360;
    const u = material.uniforms;
    (u.uGlow.value as THREE.Color).setHSL(hue, 1, 0.5, THREE.NoColorSpace);
    (u.uGlowEdge.value as THREE.Color).setHSL(hue, 1, 0.3, THREE.NoColorSpace);
    u.uOpacity.value = 0.1 + level * 0.25;
    u.uSpread.value = 0.5 + level * 0.2;
  });

  return (
    <mesh material={material} renderOrder={-1000} frustumCulled={false}>
      <planeGeometry args={[2, 2, 48, 32]} />
    </mesh>
  );
};
