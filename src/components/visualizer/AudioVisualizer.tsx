import { useMemo } from 'react';
import { useAudioAnalyzer } from '@/hooks/useAudioAnalyzer';
import { Scene3D } from './Scene3D';
import { ControlPanel } from './ControlPanel';
import { toast } from 'sonner';

// Maps intensity (0-1) to rainbow hue: blue (low) → red (high)
const getFrequencyHue = (intensity: number): number => {
  return 240 - intensity * 240; // 240 (blue) to 0 (red) in degrees
};

export const AudioVisualizer = () => {
  const {
    frequencyData,
    startMicrophone,
  } = useAudioAnalyzer();

  const handleMicrophoneStart = async () => {
    const success = await startMicrophone();
    if (success) {
      toast.success('Microphone connected!');
    } else {
      toast.error('Failed to access microphone. Please allow microphone access.');
    }
  };

  // Calculate dominant frequency color
  const glowStyle = useMemo(() => {
    if (!frequencyData || frequencyData.length === 0) {
      return {
        background: 'radial-gradient(ellipse at center, hsl(240 100% 50% / 0.1) 0%, transparent 70%)',
      };
    }

    // Focus on bass frequencies for the glow
    const bassRange = Math.floor(frequencyData.length * 0.3);
    let bassSum = 0;
    for (let i = 0; i < bassRange; i++) {
      bassSum += frequencyData[i];
    }
    const bassAvg = bassSum / bassRange / 255;

    // Overall intensity for opacity
    const sum = frequencyData.reduce((a, b) => a + b, 0);
    const avgIntensity = sum / frequencyData.length / 255;

    const hue = getFrequencyHue(bassAvg);
    const opacity = 0.1 + avgIntensity * 0.25;
    const spread = 50 + avgIntensity * 20;

    return {
      background: `radial-gradient(ellipse at center, hsl(${hue} 100% 50% / ${opacity}) 0%, hsl(${hue} 100% 30% / ${opacity * 0.5}) ${spread}%, transparent 70%)`,
      transition: 'background 0.1s ease-out',
    };
  }, [frequencyData]);

  return (
    <div className="relative w-full h-screen bg-background overflow-hidden">
      {/* Dynamic background glow */}
      <div 
        className="absolute inset-0 pointer-events-none"
        style={glowStyle}
      />
      
      {/* Background gradient */}
      <div className="absolute inset-0 bg-gradient-to-b from-background via-background/80 to-card/50" />
      
      {/* Grid overlay */}
      <div 
        className="absolute inset-0 opacity-10"
        style={{
          backgroundImage: `
            linear-gradient(hsl(var(--primary) / 0.3) 1px, transparent 1px),
            linear-gradient(90deg, hsl(var(--primary) / 0.3) 1px, transparent 1px)
          `,
          backgroundSize: '50px 50px',
        }}
      />

      {/* 3D Canvas */}
      <div className="absolute inset-0">
        <Scene3D frequencyData={frequencyData} />
      </div>

      {/* Header */}
      <header className="absolute top-0 left-0 right-0 p-6 z-10">
        <div className="text-center">
          <h1 className="text-4xl md:text-5xl font-display font-bold text-gradient glow-text tracking-wider">
            AUDIO VISUALIZER
          </h1>
          <p className="text-muted-foreground font-body text-lg mt-2 tracking-wide">
            IMMERSIVE 3D AUDIO EXPERIENCE
          </p>
        </div>
      </header>

      {/* Control Panel */}
      <div className="absolute bottom-8 left-1/2 -translate-x-1/2 z-10 w-full px-4">
        <ControlPanel
          onMicrophoneStart={handleMicrophoneStart}
        />
      </div>

      {/* Decorative corner elements */}
      <div className="absolute top-4 left-4 w-16 h-16 border-l-2 border-t-2 border-primary/50" />
      <div className="absolute top-4 right-4 w-16 h-16 border-r-2 border-t-2 border-primary/50" />
      <div className="absolute bottom-4 left-4 w-16 h-16 border-l-2 border-b-2 border-secondary/50" />
      <div className="absolute bottom-4 right-4 w-16 h-16 border-r-2 border-b-2 border-secondary/50" />
    </div>
  );
};
