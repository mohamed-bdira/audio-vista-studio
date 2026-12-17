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
  /** A small cap above each bar marks its recent peak, then falls. */
  peakCaps?: boolean;
  /** 0..10: 0 spreads bars evenly over the frequencies; higher gives the bass more bars. */
  bassFocus?: number;
}

const RADIUS = 4;
const MAX_BAR_WIDTH = 0.22;
const MIN_HEIGHT = 0.15;
const MAX_HEIGHT = 3.2;
// Peak caps: thickness, gap above the bar, how long a cap hangs at its peak
// (seconds), and how fast it then falls (height units per second squared).
const CAP_HEIGHT = 0.06;
const CAP_GAP = 0.1;
const CAP_HOLD = 0.35;
const CAP_GRAVITY = 1.4;

/**
 * Average loudness (0..1) of the frequency range [from, to), in fractional
 * bins. A range narrower than one bin reads between its two nearest bins,
 * so neighbouring bass bars differ smoothly instead of copying one bin.
 */
const sampleBand = (data: Uint8Array, from: number, to: number) => {
  const last = data.length - 1;
  if (to - from < 1) {
    const at = Math.min(last, Math.max(0, (from + to) / 2 - 0.5));
    const lo = Math.floor(at);
    const hi = Math.min(last, lo + 1);
    return (data[lo] + (data[hi] - data[lo]) * (at - lo)) / 255;
  }
  const start = Math.floor(from);
  const end = Math.min(data.length, Math.ceil(to));
  let sum = 0;
  for (let b = start; b < end; b++) sum += data[b];
  return sum / (end - start) / 255;
};

/**
 * Bars stand upright around the ring and grow upward. The ring is mirrored:
 * each half shows the whole spectrum, bass where the halves meet at the
 * front and highs where they meet at the back, so the shape is symmetric.
 *
 * In silence (dynamics.idle) a slow wave breathes around the ring in dimmed colour.
 *
 * Peak caps hang at each bar's recent peak, then fall, speeding up as they go.
 */
export const AudioBars = ({
  frequencyData,
  dynamics,
  theme,
  barCount = 64,
  mirror = true,
  peakCaps = true,
  bassFocus = 5,
}: AudioBarsProps) => {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const capsRef = useRef<THREE.InstancedMesh>(null);
  // Per bar: peak value (0..1), hold time left, and falling speed.
  const peaks = useMemo(() => new Float32Array(barCount), [barCount]);
  const holds = useMemo(() => new Float32Array(barCount), [barCount]);
  const speeds = useMemo(() => new Float32Array(barCount), [barCount]);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const tempColor = useMemo(() => new THREE.Color(), []);

  useFrame(({ clock }, delta) => {
    const mesh = meshRef.current;
    const caps = capsRef.current;
    if (!mesh) return;
    const dt = Math.min(delta, 0.1);

    const span = mirror ? barCount / 2 : barCount;
    const bins = frequencyData.length;
    // Bar position t (0..1) maps to bin t^curve: a curve above 1 gives the bass more bars.
    const curve = 1 + bassFocus * 0.12;
    const angleStep = (Math.PI * 2) / barCount;
    // Narrower bars when there are many, so gaps stay between them.
    const barWidth = Math.min(MAX_BAR_WIDTH, RADIUS * angleStep * 0.6);
    const time = clock.getElapsedTime();
    const { idle, breath } = dynamics;

    for (let i = 0; i < barCount; i++) {
      // Mirror: bar i and bar (barCount - 1 - i) show the same frequencies.
      const k = !mirror || i < span ? i : barCount - 1 - i;

      // This bar's share of the spectrum, on the bass-weighted curve.
      const from = Math.pow(k / span, curve) * bins;
      const to = Math.pow((k + 1) / span, curve) * bins;
      const normalizedValue = sampleBand(frequencyData, from, to);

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

      // Caps are updated even while hidden, so their colours are set up from the start.
      if (!caps) continue;

      // Cap: jump up with the bar, hang for a moment, then fall faster and faster.
      if (normalizedValue >= peaks[i]) {
        peaks[i] = normalizedValue;
        holds[i] = CAP_HOLD;
        speeds[i] = 0;
      } else if (holds[i] > 0) {
        holds[i] -= dt;
      } else {
        speeds[i] += CAP_GRAVITY * dt;
        peaks[i] = Math.max(normalizedValue, peaks[i] - speeds[i] * dt);
      }

      const capY = MIN_HEIGHT + peaks[i] * MAX_HEIGHT + idleHeight + CAP_GAP + CAP_HEIGHT / 2;
      dummy.position.set(Math.cos(angle) * RADIUS, capY, Math.sin(angle) * RADIUS);
      dummy.scale.set(barWidth, CAP_HEIGHT, barWidth);
      dummy.updateMatrix();
      caps.setMatrixAt(i, dummy.matrix);
      // A little brighter than the bars, in the colour of the peak it marks.
      themeColor(theme, peaks[i], 0.68 - idle * 0.3, tempColor);
      caps.setColorAt(i, tempColor);
    }

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    if (caps) {
      caps.instanceMatrix.needsUpdate = true;
      if (caps.instanceColor) caps.instanceColor.needsUpdate = true;
    }
  });

  return (
    <group>
      <instancedMesh ref={meshRef} args={[undefined, undefined, barCount]}>
        <boxGeometry args={[1, 1, 1]} />
        {/* Unlit so each bar shows its full instance colour; bloom makes it glow. */}
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={capsRef} args={[undefined, undefined, barCount]} visible={peakCaps}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
    </group>
  );
};
