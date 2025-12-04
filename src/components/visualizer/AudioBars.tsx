import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface AudioBarsProps {
  frequencyData: Uint8Array;
  barCount?: number;
}

export const AudioBars = ({ frequencyData, barCount = 32 }: AudioBarsProps) => {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  
  const colors = useMemo(() => {
    const colorArray = new Float32Array(barCount * 3);
    for (let i = 0; i < barCount; i++) {
      const t = i / barCount;
      // Gradient from cyan to magenta to purple
      const color = new THREE.Color();
      if (t < 0.5) {
        color.setHSL(0.51 + t * 0.3, 1, 0.5); // Cyan to Purple
      } else {
        color.setHSL(0.81 + (t - 0.5) * 0.1, 1, 0.5); // Purple to Magenta
      }
      colorArray[i * 3] = color.r;
      colorArray[i * 3 + 1] = color.g;
      colorArray[i * 3 + 2] = color.b;
    }
    return colorArray;
  }, [barCount]);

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
    }

    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, barCount]}>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial
        color="#00ffff"
        emissive="#00ffff"
        emissiveIntensity={0.5}
        metalness={0.8}
        roughness={0.2}
      />
    </instancedMesh>
  );
};
