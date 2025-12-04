import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface CentralOrbProps {
  frequencyData: Uint8Array;
}

// Maps intensity (0-1) to rainbow hue: blue (low) → cyan → green → yellow → orange → red (high)
const getFrequencyHue = (intensity: number): number => {
  return 0.66 - intensity * 0.66;
};

export const CentralOrb = ({ frequencyData }: CentralOrbProps) => {
  const meshRef = useRef<THREE.Mesh>(null);
  const glowRef = useRef<THREE.Mesh>(null);
  const innerMaterial = useMemo(() => new THREE.MeshStandardMaterial({
    color: new THREE.Color().setHSL(0.66, 1, 0.5),
    emissive: new THREE.Color().setHSL(0.66, 1, 0.5),
    emissiveIntensity: 0.5,
    metalness: 0.9,
    roughness: 0.1,
    wireframe: true,
  }), []);
  
  const glowMaterial = useMemo(() => new THREE.MeshBasicMaterial({
    color: new THREE.Color().setHSL(0.66, 1, 0.5),
    transparent: true,
    opacity: 0.15,
    side: THREE.BackSide,
  }), []);

  useFrame(({ clock }) => {
    if (!meshRef.current || !glowRef.current) return;
    
    // Calculate average frequency (focusing on bass/low frequencies)
    const bassRange = Math.floor(frequencyData.length * 0.3); // First 30% is bass
    let bassSum = 0;
    for (let i = 0; i < bassRange; i++) {
      bassSum += frequencyData[i];
    }
    const bassAvg = bassSum / bassRange / 255;
    
    // Overall average
    const sum = frequencyData.reduce((a, b) => a + b, 0);
    const avg = sum / frequencyData.length / 255;
    
    const scale = 1 + avg * 0.5;
    const time = clock.getElapsedTime();
    
    meshRef.current.scale.setScalar(scale);
    meshRef.current.rotation.y = time * 0.5;
    meshRef.current.rotation.x = time * 0.3;
    
    glowRef.current.scale.setScalar(scale * 1.5);
    
    // Update color based on bass intensity - rainbow gradient
    const hue = getFrequencyHue(bassAvg);
    const color = new THREE.Color().setHSL(hue, 1, 0.5);
    
    innerMaterial.color = color;
    innerMaterial.emissive = color;
    innerMaterial.emissiveIntensity = 0.5 + avg;
    
    glowMaterial.color = color;
    glowMaterial.opacity = 0.15 + bassAvg * 0.2;
  });

  return (
    <group>
      {/* Inner orb */}
      <mesh ref={meshRef} material={innerMaterial}>
        <icosahedronGeometry args={[0.8, 2]} />
      </mesh>
      
      {/* Outer glow */}
      <mesh ref={glowRef} material={glowMaterial}>
        <sphereGeometry args={[1, 32, 32]} />
      </mesh>
    </group>
  );
};
