import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface ParticleRingProps {
  frequencyData: Uint8Array;
  particleCount?: number;
}

// Maps intensity (0-1) to rainbow hue: blue (low) → cyan → green → yellow → orange → red (high)
const getFrequencyHue = (intensity: number): number => {
  return 0.66 - intensity * 0.66;
};

export const ParticleRing = ({ frequencyData, particleCount = 500 }: ParticleRingProps) => {
  const pointsRef = useRef<THREE.Points>(null);
  
  const { positions, colors, originalPositions } = useMemo(() => {
    const positions = new Float32Array(particleCount * 3);
    const colors = new Float32Array(particleCount * 3);
    const originalPositions = new Float32Array(particleCount * 3);
    
    for (let i = 0; i < particleCount; i++) {
      const angle = (i / particleCount) * Math.PI * 2;
      const radius = 5 + Math.random() * 0.5;
      const x = Math.cos(angle) * radius;
      const y = (Math.random() - 0.5) * 2;
      const z = Math.sin(angle) * radius;
      
      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
      
      originalPositions[i * 3] = x;
      originalPositions[i * 3 + 1] = y;
      originalPositions[i * 3 + 2] = z;
      
      // Start with blue
      const color = new THREE.Color();
      color.setHSL(0.66, 1, 0.6);
      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;
    }
    
    return { positions, colors, originalPositions };
  }, [particleCount]);

  useFrame(({ clock }) => {
    if (!pointsRef.current) return;
    
    const time = clock.getElapsedTime();
    const positionAttribute = pointsRef.current.geometry.attributes.position;
    const colorAttribute = pointsRef.current.geometry.attributes.color;
    
    for (let i = 0; i < particleCount; i++) {
      const freqIndex = Math.floor((i / particleCount) * frequencyData.length);
      const value = frequencyData[freqIndex] || 0;
      const normalizedValue = value / 255;
      
      const angle = (i / particleCount) * Math.PI * 2 + time * 0.2;
      const baseRadius = 5;
      const radiusOffset = normalizedValue * 2;
      const radius = baseRadius + radiusOffset;
      
      positionAttribute.setX(i, Math.cos(angle) * radius);
      positionAttribute.setY(i, originalPositions[i * 3 + 1] + normalizedValue * 1.5);
      positionAttribute.setZ(i, Math.sin(angle) * radius);
      
      // Update color based on frequency - rainbow gradient
      const hue = getFrequencyHue(normalizedValue);
      const color = new THREE.Color();
      color.setHSL(hue, 1, 0.4 + normalizedValue * 0.4);
      colorAttribute.setXYZ(i, color.r, color.g, color.b);
    }
    
    positionAttribute.needsUpdate = true;
    colorAttribute.needsUpdate = true;
  });

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          count={particleCount}
          array={positions}
          itemSize={3}
        />
        <bufferAttribute
          attach="attributes-color"
          count={particleCount}
          array={colors}
          itemSize={3}
        />
      </bufferGeometry>
      <pointsMaterial
        size={0.08}
        vertexColors
        transparent
        opacity={0.8}
        sizeAttenuation
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
};
