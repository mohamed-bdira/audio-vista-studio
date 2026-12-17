import { Canvas } from '@react-three/fiber';
import { OrbitControls, PerspectiveCamera } from '@react-three/drei';
import { EffectComposer, Bloom } from '@react-three/postprocessing';
import { AudioBars } from './AudioBars';
import { ParticleRing } from './ParticleRing';
import { CentralOrb } from './CentralOrb';
import { BeatRing } from './BeatRing';
import { AudioDynamicsUpdater, useAudioDynamics } from './audioDynamics';
import { Suspense } from 'react';

interface Scene3DProps {
  frequencyData: Uint8Array;
  beatPulse?: boolean;
  idleBreathing?: boolean;
}

export const Scene3D = ({ frequencyData, beatPulse = true, idleBreathing = true }: Scene3DProps) => {
  const dynamics = useAudioDynamics(beatPulse, idleBreathing);

  return (
    <Canvas className="w-full h-full" dpr={[1, 2]}>
      {/* First, so beat and silence are worked out before anything reads them. */}
      <AudioDynamicsUpdater dynamics={dynamics} frequencyData={frequencyData} />

      <PerspectiveCamera makeDefault position={[0, 5, 10]} fov={60} />
      <OrbitControls
        enablePan={false}
        enableZoom={true}
        minDistance={5}
        maxDistance={20}
        autoRotate
        autoRotateSpeed={0.5}
      />
      
      <Suspense fallback={null}>
        {/* Lighting */}
        <ambientLight intensity={0.2} />
        <pointLight position={[10, 10, 10]} intensity={1} color="#00ffff" />
        <pointLight position={[-10, -10, -10]} intensity={0.5} color="#ff00ff" />
        <pointLight position={[0, 5, 0]} intensity={0.8} color="#8800ff" />
        
        {/* Visualizer components */}
        <CentralOrb frequencyData={frequencyData} dynamics={dynamics} />
        <AudioBars frequencyData={frequencyData} dynamics={dynamics} barCount={64} />
        <BeatRing dynamics={dynamics} />
        <ParticleRing frequencyData={frequencyData} particleCount={400} />
        
        {/* Ground reflection */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -2, 0]}>
          <planeGeometry args={[50, 50]} />
          <meshStandardMaterial
            color="#000"
            metalness={0.9}
            roughness={0.1}
            transparent
            opacity={0.5}
          />
        </mesh>
      </Suspense>

      {/* Bloom: bright colours bleed light, so bars, orb and particles glow like neon. */}
      <EffectComposer>
        <Bloom mipmapBlur luminanceThreshold={0.35} luminanceSmoothing={0.3} intensity={0.8} radius={0.6} />
      </EffectComposer>
    </Canvas>
  );
};
