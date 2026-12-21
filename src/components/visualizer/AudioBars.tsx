import { useRef, useMemo, useLayoutEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { AudioDynamics } from './audioDynamics';
import { themeColor, type ColorTheme } from './visualSettings';

interface AudioBarsProps {
  frequencyData: Uint8Array;
  dynamics: AudioDynamics;
  theme: ColorTheme;
  barCount?: number;
  /** upright: stand and grow upward. horizon: lie flat like spokes, floating up as they grow. */
  barStyle?: 'upright' | 'horizon';
  /** Both halves show the whole spectrum; off spreads it once round the ring. */
  mirror?: boolean;
  /** A small cap above each bar marks its recent peak, then falls. */
  peakCaps?: boolean;
  /** 0..10: 0 spreads bars evenly over the frequencies; higher gives the bass more bars. */
  bassFocus?: number;
  /** Also draw the bars upside down under the floor, as a reflection. */
  reflection?: boolean;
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
 * Upright style: bars stand around the ring and grow upward. Horizon style:
 * they lie flat, pointing at the centre like spokes, and a louder bar is
 * longer and floats higher. The ring is mirrored:
 * each half shows the whole spectrum, bass where the halves meet at the
 * front and highs where they meet at the back, so the shape is symmetric.
 *
 * In silence (dynamics.idle) a slow wave breathes around the ring in dimmed colour.
 *
 * Peak caps mark each bar's recent peak (above it when upright, at its outer
 * tip when flat), then fall back, speeding up as they go.
 *
 * The reflection is a second, upside-down set of bars and caps that shares
 * their per-bar positions and colours, so it costs a draw but no extra work.
 */
export const AudioBars = ({
  frequencyData,
  dynamics,
  theme,
  barCount = 64,
  barStyle = 'upright',
  mirror = true,
  peakCaps = true,
  bassFocus = 5,
  reflection = false,
}: AudioBarsProps) => {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const capsRef = useRef<THREE.InstancedMesh>(null);
  const reflectedMeshRef = useRef<THREE.InstancedMesh>(null);
  const reflectedCapsRef = useRef<THREE.InstancedMesh>(null);

  // Per-bar positions and colours, shared by the bars and their reflection.
  const buffers = useMemo(() => {
    const make = (size: number) =>
      new THREE.InstancedBufferAttribute(new Float32Array(barCount * size), size).setUsage(
        THREE.DynamicDrawUsage,
      );
    return { barMatrix: make(16), barColor: make(3), capMatrix: make(16), capColor: make(3) };
  }, [barCount]);
  useLayoutEffect(() => {
    const share = (mesh: THREE.InstancedMesh | null, matrix: THREE.InstancedBufferAttribute, color: THREE.InstancedBufferAttribute) => {
      if (!mesh) return;
      mesh.instanceMatrix = matrix;
      mesh.instanceColor = color;
    };
    share(meshRef.current, buffers.barMatrix, buffers.barColor);
    share(reflectedMeshRef.current, buffers.barMatrix, buffers.barColor);
    share(capsRef.current, buffers.capMatrix, buffers.capColor);
    share(reflectedCapsRef.current, buffers.capMatrix, buffers.capColor);
  }, [buffers, reflection]);

  // Where each bar's share of the spectrum starts and ends, in fractional
  // bins, on the bass-weighted curve: position t (0..1) maps to bin t^curve,
  // so a curve above 1 gives the bass more bars.
  const span = mirror ? barCount / 2 : barCount;
  const bandEdges = useMemo(() => {
    const curve = 1 + bassFocus * 0.12;
    const edges = new Float32Array(span + 1);
    for (let k = 0; k <= span; k++) edges[k] = Math.pow(k / span, curve) * frequencyData.length;
    return edges;
  }, [span, bassFocus, frequencyData.length]);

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

    const angleStep = (Math.PI * 2) / barCount;
    // Narrower bars when there are many, so gaps stay between them.
    const barWidth = Math.min(MAX_BAR_WIDTH, RADIUS * angleStep * 0.6);
    const time = clock.getElapsedTime();
    const { idle, breath } = dynamics;
    const horizon = barStyle === 'horizon';

    for (let i = 0; i < barCount; i++) {
      // Mirror: bar i and bar (barCount - 1 - i) show the same frequencies.
      const k = !mirror || i < span ? i : barCount - 1 - i;

      const normalizedValue = sampleBand(frequencyData, bandEdges[k], bandEdges[k + 1]);

      // Start at the front (+z, towards the camera) so the bass sits there.
      const angle = Math.PI / 2 + (i + 0.5) * angleStep;

      // Idle: a soft wave travels round the ring, rising and falling with the breath.
      const wave = 0.5 + 0.5 * Math.sin(angle * 3 - time * 0.8);
      const idleHeight = idle * (0.15 + breath * 1.1 * wave);
      const height = MIN_HEIGHT + normalizedValue * MAX_HEIGHT + idleHeight;

      dummy.position.set(Math.cos(angle) * RADIUS, height / 2, Math.sin(angle) * RADIUS);
      if (horizon) {
        // Lie flat, pointing at the centre like a spoke, floating up as it grows.
        dummy.lookAt(0, height / 2, 0);
        dummy.rotateX(Math.PI / 2);
      } else {
        dummy.rotation.set(0, -angle, 0);
      }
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

      const peakHeight = MIN_HEIGHT + peaks[i] * MAX_HEIGHT + idleHeight;
      if (horizon) {
        // The cap marks the outer tip the bar last reached, at that bar's height.
        const capRadius = RADIUS + peakHeight / 2 + CAP_GAP + CAP_HEIGHT / 2;
        dummy.position.set(Math.cos(angle) * capRadius, peakHeight / 2, Math.sin(angle) * capRadius);
        dummy.lookAt(0, peakHeight / 2, 0);
        dummy.rotateX(Math.PI / 2);
      } else {
        // The cap hangs just above the top the bar last reached.
        const capY = peakHeight + CAP_GAP + CAP_HEIGHT / 2;
        dummy.position.set(Math.cos(angle) * RADIUS, capY, Math.sin(angle) * RADIUS);
        dummy.rotation.set(0, -angle, 0);
      }
      dummy.scale.set(barWidth, CAP_HEIGHT, barWidth);
      dummy.updateMatrix();
      caps.setMatrixAt(i, dummy.matrix);
      // A little brighter than the bars, in the colour of the peak it marks.
      themeColor(theme, peaks[i], 0.68 - idle * 0.3, tempColor);
      caps.setColorAt(i, tempColor);
    }

    buffers.barMatrix.needsUpdate = true;
    buffers.barColor.needsUpdate = true;
    buffers.capMatrix.needsUpdate = true;
    buffers.capColor.needsUpdate = true;
  });

  // One box and one material for everything. Unlit, so each bar shows its
  // full instance colour; bloom makes it glow.
  const geometry = useMemo(() => new THREE.BoxGeometry(1, 1, 1), []);
  const material = useMemo(() => new THREE.MeshBasicMaterial({ toneMapped: false }), []);
  // The bars grow, so the outline the renderer measures once would go stale:
  // never skip them as off-screen (they are always in view anyway).
  const set = (barsRef: typeof meshRef, capsRef_: typeof capsRef) => (
    <>
      <instancedMesh ref={barsRef} args={[geometry, material, barCount]} frustumCulled={false} />
      <instancedMesh
        ref={capsRef_}
        args={[geometry, material, barCount]}
        visible={peakCaps}
        frustumCulled={false}
      />
    </>
  );

  return (
    <group>
      {set(meshRef, capsRef)}
      {reflection && <group scale={[1, -1, 1]}>{set(reflectedMeshRef, reflectedCapsRef)}</group>}
    </group>
  );
};
