import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { AudioDynamics } from './audioDynamics';

const RING_COUNT = 3; // a few at once, so fast kicks overlap
const DURATION = 1.1; // seconds for a ring to spread and fade
const START_RADIUS = 1.2;
const END_RADIUS = 8;

/** On each beat, a thin ring of light spreads out across the floor from the orb. */
export const BeatRing = ({ dynamics }: { dynamics: AudioDynamics }) => {
  const meshes = useRef<(THREE.Mesh | null)[]>([]);
  const ages = useMemo(() => new Array(RING_COUNT).fill(Infinity), []);
  const next = useRef(0);
  const seenBeat = useRef(dynamics.beatCount);

  const materials = useMemo(
    () =>
      Array.from(
        { length: RING_COUNT },
        () =>
          new THREE.MeshBasicMaterial({
            color: new THREE.Color('#8ff3ff'),
            transparent: true,
            opacity: 0,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
            toneMapped: false,
          }),
      ),
    [],
  );

  useFrame((_, delta) => {
    if (dynamics.beatCount !== seenBeat.current) {
      seenBeat.current = dynamics.beatCount;
      ages[next.current] = 0;
      next.current = (next.current + 1) % RING_COUNT;
    }

    for (let i = 0; i < RING_COUNT; i++) {
      const mesh = meshes.current[i];
      if (!mesh) continue;
      ages[i] += delta;
      const t = ages[i] / DURATION;
      if (t >= 1) {
        mesh.visible = false;
        continue;
      }
      // Fast at first, slowing as it spreads.
      const eased = 1 - Math.pow(1 - t, 3);
      mesh.visible = true;
      mesh.scale.setScalar(START_RADIUS + (END_RADIUS - START_RADIUS) * eased);
      materials[i].opacity = 0.9 * (1 - t);
    }
  });

  return (
    <group position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      {materials.map((material, i) => (
        <mesh
          key={i}
          visible={false}
          material={material}
          ref={(mesh) => {
            meshes.current[i] = mesh;
          }}
        >
          <ringGeometry args={[0.986, 1, 128]} />
        </mesh>
      ))}
    </group>
  );
};
