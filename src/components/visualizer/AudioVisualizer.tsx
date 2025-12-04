import { useAudioAnalyzer } from '@/hooks/useAudioAnalyzer';
import { Scene3D } from './Scene3D';
import { ControlPanel } from './ControlPanel';
import { toast } from 'sonner';

export const AudioVisualizer = () => {
  const {
    isPlaying,
    isLoaded,
    currentTime,
    duration,
    frequencyData,
    loadAudioFile,
    startMicrophone,
    play,
    pause,
    stop,
  } = useAudioAnalyzer();

  const handleFileSelect = async (file: File) => {
    const success = await loadAudioFile(file);
    if (success) {
      toast.success('Audio loaded! Press play to start.');
    } else {
      toast.error('Failed to load audio file');
    }
  };

  const handleMicrophoneStart = async () => {
    const success = await startMicrophone();
    if (success) {
      toast.success('Microphone connected!');
    } else {
      toast.error('Failed to access microphone. Please allow microphone access.');
    }
  };

  return (
    <div className="relative w-full h-screen bg-background overflow-hidden">
      {/* Background gradient */}
      <div className="absolute inset-0 bg-gradient-to-b from-background via-background to-card/50" />
      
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
          isPlaying={isPlaying}
          isLoaded={isLoaded}
          currentTime={currentTime}
          duration={duration}
          onFileSelect={handleFileSelect}
          onPlay={play}
          onPause={pause}
          onStop={stop}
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
