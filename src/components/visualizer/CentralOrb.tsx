import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { AudioDynamics } from './audioDynamics';
import { themeColor, type ColorTheme } from './visualSettings';

interface CentralOrbProps {
  frequencyData: Uint8Array;
  dynamics: AudioDynamics;
  theme: ColorTheme;
  /** Height of the orb's centre above the floor. */
  height: number;
  /** Also draw it upside down under the floor, as a reflection. */
  reflection?: boolean;
}

export const CentralOrb = ({ frequencyData, dynamics, theme, height, reflection = false }: CentralOrbProps) => {
  const meshRef = useRef<THREE.Mesh>(null);
  const glowRef = useRef<THREE.Mesh>(null);
  const reflectedMeshRef = useRef<THREE.Mesh>(null);
  const reflectedGlowRef = useRef<THREE.Mesh>(null);
  const color = useMemo(() => new THREE.Color(), []);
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
    let sum = 0;
    for (let i = 0; i < frequencyData.length; i++) sum += frequencyData[i];
    const avg = sum / frequencyData.length / 255;
    
    const { pulse, idle, breath } = dynamics;
    // Punch on each beat; breathe slowly in silence.
    const scale = (1 + avg * 0.5) * (1 + pulse * 0.22) * (1 + idle * breath * 0.12);
    const time = clock.getElapsedTime();
    
    meshRef.current.scale.setScalar(scale);
    meshRef.current.rotation.y = time * 0.5;
    meshRef.current.rotation.x = time * 0.3;
    
    glowRef.current.scale.setScalar(scale * 1.5);
    // The reflection copies the same motion.
    reflectedMeshRef.current?.scale.copy(meshRef.current.scale);
    reflectedMeshRef.current?.rotation.copy(meshRef.current.rotation);
    reflectedGlowRef.current?.scale.copy(glowRef.current.scale);
    
    // Update color based on bass intensity - rainbow gradient
    themeColor(theme, bassAvg, 0.5, color);
    
    innerMaterial.color.copy(color);
    innerMaterial.emissive.copy(color);
    innerMaterial.emissiveIntensity = (0.5 + avg + pulse * 0.8) * (1 - idle * 0.3);
    
    glowMaterial.color.copy(color);
    glowMaterial.opacity = 0.15 + bassAvg * 0.2 + pulse * 0.15 + idle * breath * 0.1;
  });

  const innerGeometry = useMemo(() => new THREE.IcosahedronGeometry(0.8, 2), []);
  const glowGeometry = useMemo(() => new THREE.SphereGeometry(1, 32, 32), []);

  return (
    <>
      <group position={[0, height, 0]}>
        {/* Inner orb */}
        <mesh ref={meshRef} geometry={innerGeometry} material={innerMaterial} />
        {/* Outer glow */}
        <mesh ref={glowRef} geometry={glowGeometry} material={glowMaterial} />
      </group>
      {reflection && (
        <group scale={[1, -1, 1]}>
          <group position={[0, height, 0]}>
            <mesh ref={reflectedMeshRef} geometry={innerGeometry} material={innerMaterial} />
            <mesh ref={reflectedGlowRef} geometry={glowGeometry} material={glowMaterial} />
          </group>
        </group>
      )}
    </>
  );
};
