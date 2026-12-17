import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface AudioBarsProps {
  frequencyData: Uint8Array;
  barCount?: number;
}

// Maps intensity (0-1) to rainbow hue: blue (low) → cyan → green → yellow → orange → red (high)
const getFrequencyHue = (intensity: number): number => {
  // Hue goes from 0.66 (blue) to 0 (red) as intensity increases
  return 0.66 - intensity * 0.66;
};

const RADIUS = 4;
const BAR_WIDTH = 0.22;
const MIN_HEIGHT = 0.15;
const MAX_HEIGHT = 3.2;

/**
 * Bars stand upright around the ring and grow upward. The ring is mirrored:
 * each half shows the whole spectrum, bass where the halves meet at the
 * front and highs where they meet at the back, so the shape is symmetric.
 */
export const AudioBars = ({ frequencyData, barCount = 64 }: AudioBarsProps) => {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const tempColor = useMemo(() => new THREE.Color(), []);

  useFrame(() => {
    const mesh = meshRef.current;
    if (!mesh) return;

    const half = barCount / 2;
    const binsPerBar = frequencyData.length / half;
    const angleStep = (Math.PI * 2) / barCount;

    for (let i = 0; i < barCount; i++) {
      // Mirror: bar i and bar (barCount - 1 - i) show the same frequencies.
      const k = i < half ? i : barCount - 1 - i;

      // Average this bar's share of the frequency bins.
      const start = Math.floor(k * binsPerBar);
      const end = Math.max(start + 1, Math.floor((k + 1) * binsPerBar));
      let sum = 0;
      for (let b = start; b < end; b++) sum += frequencyData[b] || 0;
      const normalizedValue = sum / (end - start) / 255;

      const height = MIN_HEIGHT + normalizedValue * MAX_HEIGHT;
      // Start at the front (+z, towards the camera) so the bass sits there.
      const angle = Math.PI / 2 + (i + 0.5) * angleStep;

      dummy.position.set(Math.cos(angle) * RADIUS, height / 2, Math.sin(angle) * RADIUS);
      dummy.rotation.set(0, -angle, 0);
      dummy.scale.set(BAR_WIDTH, height, BAR_WIDTH);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);

      // Fixed lightness keeps loud bars fully coloured; bloom supplies the brightness.
      tempColor.setHSL(getFrequencyHue(normalizedValue), 1, 0.5);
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
