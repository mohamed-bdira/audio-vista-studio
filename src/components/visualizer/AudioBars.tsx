import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { AudioDynamics } from './audioDynamics';
import { themeColor, type ColorTheme } from './visualSettings';

interface AudioBarsProps {
  frequencyData: Uint8Array;
  dynamics: AudioDynamics;
  theme: ColorTheme;
  barCount?: number;
  /** Both halves show the whole spectrum; off spreads it once round the ring. */
  mirror?: boolean;
}

const RADIUS = 4;
const MAX_BAR_WIDTH = 0.22;
const MIN_HEIGHT = 0.15;
const MAX_HEIGHT = 3.2;

/**
 * Bars stand upright around the ring and grow upward. The ring is mirrored:
 * each half shows the whole spectrum, bass where the halves meet at the
 * front and highs where they meet at the back, so the shape is symmetric.
 *
 * In silence (dynamics.idle) a slow wave breathes around the ring in dimmed colour.
 */
export const AudioBars = ({ frequencyData, dynamics, theme, barCount = 64, mirror = true }: AudioBarsProps) => {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const tempColor = useMemo(() => new THREE.Color(), []);

  useFrame(({ clock }) => {
    const mesh = meshRef.current;
    if (!mesh) return;

    const span = mirror ? barCount / 2 : barCount;
    const binsPerBar = frequencyData.length / span;
    const angleStep = (Math.PI * 2) / barCount;
    // Narrower bars when there are many, so gaps stay between them.
    const barWidth = Math.min(MAX_BAR_WIDTH, RADIUS * angleStep * 0.6);
    const time = clock.getElapsedTime();
    const { idle, breath } = dynamics;

    for (let i = 0; i < barCount; i++) {
      // Mirror: bar i and bar (barCount - 1 - i) show the same frequencies.
      const k = !mirror || i < span ? i : barCount - 1 - i;

      // Average this bar's share of the frequency bins.
      const start = Math.floor(k * binsPerBar);
      const end = Math.max(start + 1, Math.floor((k + 1) * binsPerBar));
      let sum = 0;
      for (let b = start; b < end; b++) sum += frequencyData[b] || 0;
      const normalizedValue = sum / (end - start) / 255;

      // Start at the front (+z, towards the camera) so the bass sits there.
      const angle = Math.PI / 2 + (i + 0.5) * angleStep;

      // Idle: a soft wave travels round the ring, rising and falling with the breath.
      const wave = 0.5 + 0.5 * Math.sin(angle * 3 - time * 0.8);
      const idleHeight = idle * (0.15 + breath * 1.1 * wave);
      const height = MIN_HEIGHT + normalizedValue * MAX_HEIGHT + idleHeight;

      dummy.position.set(Math.cos(angle) * RADIUS, height / 2, Math.sin(angle) * RADIUS);
      dummy.rotation.set(0, -angle, 0);
      dummy.scale.set(barWidth, height, barWidth);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);

      // Fixed lightness keeps loud bars fully coloured; bloom supplies the brightness.
      // Dimmer while idle, so a silent desktop is calm.
      themeColor(theme, normalizedValue, 0.5 - idle * (0.22 - breath * 0.08), tempColor);
      mesh.setColorAt(i, tempColor);
    }

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, barCount]}>
      <boxGeometry args={[1, 1, 1]} />
      {/* Unlit so each bar shows its full instance colour; bloom makes it glow. */}
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  );
};
