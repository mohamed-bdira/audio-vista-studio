import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { themeColor, type ColorTheme } from './visualSettings';

interface ParticleRingProps {
  frequencyData: Uint8Array;
  theme: ColorTheme;
  particleCount?: number;
}

export const ParticleRing = ({ frequencyData, theme, particleCount = 500 }: ParticleRingProps) => {
  const pointsRef = useRef<THREE.Points>(null);
  const color = useMemo(() => new THREE.Color(), []);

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
      const blue = new THREE.Color().setHSL(0.66, 1, 0.6);
      colors[i * 3] = blue.r;
      colors[i * 3 + 1] = blue.g;
      colors[i * 3 + 2] = blue.b;
    }
    
    return { positions, colors, originalPositions };
  }, [particleCount]);

  useFrame(({ clock }) => {
    if (!pointsRef.current) return;
    
    const time = clock.getElapsedTime();
    const positionAttribute = pointsRef.current.geometry.attributes.position;
    const colorAttribute = pointsRef.current.geometry.attributes.color;
    
    // Written straight into the arrays, reusing one colour, so nothing is
    // allocated per particle per frame.
    const pos = positionAttribute.array as Float32Array;
    const col = colorAttribute.array as Float32Array;
    for (let i = 0; i < particleCount; i++) {
      const freqIndex = Math.floor((i / particleCount) * frequencyData.length);
      const normalizedValue = (frequencyData[freqIndex] || 0) / 255;

      const angle = (i / particleCount) * Math.PI * 2 + time * 0.2;
      const radius = 5 + normalizedValue * 2;

      pos[i * 3] = Math.cos(angle) * radius;
      pos[i * 3 + 1] = originalPositions[i * 3 + 1] + normalizedValue * 1.5;
      pos[i * 3 + 2] = Math.sin(angle) * radius;

      // Colour by loudness, in the chosen theme.
      themeColor(theme, normalizedValue, 0.4 + normalizedValue * 0.4, color);
      col[i * 3] = color.r;
      col[i * 3 + 1] = color.g;
      col[i * 3 + 2] = color.b;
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
