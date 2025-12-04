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

export const AudioBars = ({ frequencyData, barCount = 32 }: AudioBarsProps) => {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const colorArray = useMemo(() => new Float32Array(barCount * 3), [barCount]);
  const tempColor = useMemo(() => new THREE.Color(), []);

  useFrame(() => {
    if (!meshRef.current) return;

    const radius = 4;
    const angleStep = (Math.PI * 2) / barCount;

    for (let i = 0; i < barCount; i++) {
      const freqIndex = Math.floor((i / barCount) * frequencyData.length);
      const value = frequencyData[freqIndex] || 0;
      const normalizedValue = value / 255;
      const height = 0.2 + normalizedValue * 4;

      const angle = i * angleStep;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;

      dummy.position.set(x, height / 2, z);
      dummy.scale.set(0.3, height, 0.3);
      dummy.lookAt(0, height / 2, 0);
      dummy.rotateX(Math.PI / 2);
      dummy.updateMatrix();

      meshRef.current.setMatrixAt(i, dummy.matrix);

      // Dynamic color based on frequency intensity
      const hue = getFrequencyHue(normalizedValue);
      tempColor.setHSL(hue, 1, 0.5 + normalizedValue * 0.2);
      colorArray[i * 3] = tempColor.r;
      colorArray[i * 3 + 1] = tempColor.g;
      colorArray[i * 3 + 2] = tempColor.b;
    }

    meshRef.current.instanceMatrix.needsUpdate = true;
    
    // Update instance colors
    if (meshRef.current.instanceColor) {
      meshRef.current.instanceColor.needsUpdate = true;
    }
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, barCount]}>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial
        toneMapped={false}
        vertexColors
        emissive="#ffffff"
        emissiveIntensity={0.3}
        metalness={0.8}
        roughness={0.2}
      />
      <instancedBufferAttribute
        attach="instanceColor"
        args={[colorArray, 3]}
      />
    </instancedMesh>
  );
};
