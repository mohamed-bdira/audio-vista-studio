import { useMemo, useCallback, useState } from 'react';
import { useAudioAnalyzer } from '@/hooks/useAudioAnalyzer';
import { useWallpaperEngine } from '@/hooks/useWallpaperEngine';
import { Scene3D } from './Scene3D';
import { ControlPanel } from './ControlPanel';
import { toast } from 'sonner';

// Maps intensity (0-1) to rainbow hue: blue (low) → red (high)
const getFrequencyHue = (intensity: number): number => {
  return 240 - intensity * 240; // 240 (blue) to 0 (red)
};

export const AudioVisualizer = () => {
  const [speechStatus, setSpeechStatus] = useState<'idle' | 'speaking' | 'processing'>('idle');

  const handleSpeechStart = useCallback(() => {
    console.log('Speech started');
    setSpeechStatus('speaking');
  }, []);

  const handleSpeechEnd = useCallback(() => {
    console.log('Speech ended - ready for AI processing');
    setSpeechStatus('processing');
    toast.info('Processing your speech...', { duration: 2000 });

    setTimeout(() => setSpeechStatus('idle'), 2000);
  }, []);

  // Inside Wallpaper Engine, audio comes from the engine, not the microphone.
  const wallpaper = useWallpaperEngine();

  const {
    frequencyData: micFrequencyData,
    audioLevel,
    startMicrophone,
  } = useAudioAnalyzer({
    speechThreshold: 25,
    silenceDuration: 1500,
    onSpeechStart: handleSpeechStart,
    onSpeechEnd: handleSpeechEnd,
  });

  const frequencyData = wallpaper.active ? wallpaper.frequencyData : micFrequencyData;
  const showTitle = !wallpaper.active || wallpaper.settings.showTitle;

  const handleMicrophoneStart = async () => {
    const success = await startMicrophone();
    if (success) {
      toast.success('Microphone connected! Start speaking...');
      setSpeechStatus('idle');
    } else {
      toast.error('Failed to access microphone. Please allow microphone access.');
    }
  };

  // Background glow
  const glowStyle = useMemo(() => {
    if (!frequencyData || frequencyData.length === 0) {
      return {
        background: 'radial-gradient(ellipse at center, hsl(240 100% 50% / 0.1) 0%, transparent 70%)',
      };
    }

    const bassRange = Math.floor(frequencyData.length * 0.3);
    let bassSum = 0;
    for (let i = 0; i < bassRange; i++) bassSum += frequencyData[i];
    const bassAvg = bassSum / bassRange / 255;

    const sum = frequencyData.reduce((a, b) => a + b, 0);
    const avgIntensity = sum / frequencyData.length / 255;

    const hue = getFrequencyHue(bassAvg);
    const opacity = 0.1 + avgIntensity * 0.25;
    const spread = 50 + avgIntensity * 20;

    return {
      background: `radial-gradient(ellipse at center, hsl(${hue} 100% 50% / ${opacity}) 0%, 
        hsl(${hue} 100% 30% / ${opacity * 0.5}) ${spread}%, transparent 70%)`,
      transition: 'background 0.1s ease-out',
    };
  }, [frequencyData]);

  // FIXED: No margin inside dot styles
  const statusConfig = {
    idle: { label: 'Listening...', color: 'bg-muted' },
    speaking: { label: 'Speaking', color: 'bg-green-500' },
    processing: { label: 'Processing', color: 'bg-yellow-500' },
  };

  const currentStatus = statusConfig[speechStatus];

  return (
    <div className="relative w-full h-screen bg-background overflow-hidden">

      {/* Glow */}
      <div className="absolute inset-0 pointer-events-none" style={glowStyle} />

      {/* Gradient */}
      <div className="absolute inset-0 bg-gradient-to-b from-background via-background/80 to-card/50" />

      {/* Grid */}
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

      {/* 3D scene */}
      <div className="absolute inset-0">
        <Scene3D frequencyData={frequencyData} />
      </div>

      {/* Header */}
      {showTitle && (
      <header className="absolute top-0 left-0 right-0 p-6 z-10 text-center">
        <h1 className="text-4xl md:text-5xl font-display font-bold text-gradient glow-text tracking-wider">
          AUDIO VISUALIZER
        </h1>
        <p className="text-muted-foreground font-body text-lg mt-2 tracking-wide">
          IMMERSIVE 3D AUDIO EXPERIENCE
        </p>
      </header>
      )}

      {/* Speech status and mic controls: browser only, not in Wallpaper Engine */}
      {!wallpaper.active && (
      <>
      <div className="absolute top-24 left-1/2 -translate-x-1/2 z-10 pt-6">
        <div className="glass-panel px-4 py-2 flex items-center gap-4">

          {/* Dot + Text */}
          <div className="flex items-center gap-3">
            <div
              className={`w-3 h-3 rounded-full ${currentStatus.color} ${
                speechStatus === 'speaking' ? 'animate-pulse' : ''
              }`}
            />
            <span className="text-sm font-body text-foreground">
              {currentStatus.label}
            </span>
          </div>

          {/* Audio Level */}
          {audioLevel > 0 && (
            <div className="w-20 h-2 bg-muted rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-primary to-secondary transition-all duration-75"
                style={{ width: `${Math.min(100, audioLevel)}%` }}
              />
            </div>
          )}

        </div>
      </div>

      {/* Controls */}
      <div className="absolute bottom-8 left-1/2 -translate-x-1/2 z-10 w-full px-4">
        <ControlPanel onMicrophoneStart={handleMicrophoneStart} />
      </div>
      </>
      )}

      {/* Corners */}
      <div className="absolute top-4 left-4 w-16 h-16 border-l-2 border-t-2 border-primary/50" />
      <div className="absolute top-4 right-4 w-16 h-16 border-r-2 border-t-2 border-primary/50" />
      <div className="absolute bottom-4 left-4 w-16 h-16 border-l-2 border-b-2 border-secondary/50" />
      <div className="absolute bottom-4 right-4 w-16 h-16 border-r-2 border-b-2 border-secondary/50" />
    </div>
  );
};
