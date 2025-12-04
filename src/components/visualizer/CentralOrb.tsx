import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface CentralOrbProps {
  frequencyData: Uint8Array;
}

export const CentralOrb = ({ frequencyData }: CentralOrbProps) => {
  const meshRef = useRef<THREE.Mesh>(null);
  const glowRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    if (!meshRef.current || !glowRef.current) return;
    
    // Calculate average frequency
    const sum = frequencyData.reduce((a, b) => a + b, 0);
    const avg = sum / frequencyData.length / 255;
    
    const scale = 1 + avg * 0.5;
    const time = clock.getElapsedTime();
    
    meshRef.current.scale.setScalar(scale);
    meshRef.current.rotation.y = time * 0.5;
    meshRef.current.rotation.x = time * 0.3;
    
    glowRef.current.scale.setScalar(scale * 1.5);
    
    // Update emissive intensity
    const material = meshRef.current.material as THREE.MeshStandardMaterial;
    material.emissiveIntensity = 0.5 + avg;
  });

  return (
    <group>
      {/* Inner orb */}
      <mesh ref={meshRef}>
        <icosahedronGeometry args={[0.8, 2]} />
        <meshStandardMaterial
          color="#00ffff"
          emissive="#00ffff"
          emissiveIntensity={0.5}
          metalness={0.9}
          roughness={0.1}
          wireframe
        />
      </mesh>
      
      {/* Outer glow */}
      <mesh ref={glowRef}>
        <sphereGeometry args={[1, 32, 32]} />
        <meshBasicMaterial
          color="#00ffff"
          transparent
          opacity={0.15}
          side={THREE.BackSide}
        />
      </mesh>
    </group>
  );
};
