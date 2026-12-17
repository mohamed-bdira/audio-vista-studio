import { useMemo } from 'react';
import * as THREE from 'three';

const FLOOR_RADIUS = 12;
// Floor opacity over the reflection, aiming for a faint mirror image either way.
// With glow on, the scene is blended in linear light, where a little let
// through looks much brighter, so the floor must be far more opaque.
const REFLECTION_OPACITY = 0.87;
const REFLECTION_OPACITY_WITH_GLOW = 0.97;

/**
 * A round, dark floor right under the bars that fades out towards its edge,
 * so it melts into the background instead of ending in a hard line.
 *
 * It is slightly see-through: Scene3D draws a mirrored copy of the bars and
 * orb under it, which shows through faintly as a soft reflection.
 */
export const Floor = ({ seeThrough, glow }: { seeThrough: boolean; glow: boolean }) => {
  // Opaque in the middle, fading to nothing at the rim.
  const fade = useMemo(() => {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    // Pure white (fully kept) out past the ring of bars, then a fade: the 3D
    // library reads this texture as a colour image and darkens mid-greys, so
    // only the rim is grey, and `opacity` alone sets how see-through it is.
    gradient.addColorStop(0, '#ffffff');
    gradient.addColorStop(0.55, '#ffffff');
    gradient.addColorStop(1, '#000000');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
    return new THREE.CanvasTexture(canvas);
  }, []);

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} renderOrder={1}>
      <circleGeometry args={[FLOOR_RADIUS, 96]} />
      <meshBasicMaterial
        color="#090c14"
        transparent
        opacity={seeThrough ? (glow ? REFLECTION_OPACITY_WITH_GLOW : REFLECTION_OPACITY) : 1}
        alphaMap={fade}
        depthWrite
      />
    </mesh>
  );
};
