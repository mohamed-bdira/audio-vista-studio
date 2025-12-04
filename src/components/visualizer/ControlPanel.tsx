import { useRef } from 'react';
import { Play, Pause, Square, Upload, Mic } from 'lucide-react';

interface ControlPanelProps {
  isPlaying: boolean;
  isLoaded: boolean;
  currentTime: number;
  duration: number;
  onFileSelect: (file: File) => void;
  onPlay: () => void;
  onPause: () => void;
  onStop: () => void;
  onMicrophoneStart: () => void;
}

export const ControlPanel = ({
  isPlaying,
  isLoaded,
  currentTime,
  duration,
  onFileSelect,
  onPlay,
  onPause,
  onStop,
  onMicrophoneStart,
}: ControlPanelProps) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const formatTime = (time: number) => {
    const minutes = Math.floor(time / 60);
    const seconds = Math.floor(time % 60);
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onFileSelect(file);
    }
  };

  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <div className="glass-panel p-6 w-full max-w-xl mx-auto">
      {/* Progress bar */}
      {isLoaded && duration > 0 && (
        <div className="mb-6">
          <div className="flex justify-between text-sm text-muted-foreground mb-2 font-body">
            <span>{formatTime(currentTime)}</span>
            <span>{formatTime(duration)}</span>
          </div>
          <div className="h-1 bg-muted rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-primary to-secondary transition-all duration-100"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      {/* Controls */}
      <div className="flex items-center justify-center gap-4">
        {/* File upload */}
        <input
          ref={fileInputRef}
          type="file"
          accept="audio/*"
          className="hidden"
          onChange={handleFileChange}
        />
        <button
          onClick={() => fileInputRef.current?.click()}
          className="visualizer-btn flex items-center gap-2"
        >
          <Upload size={18} />
          <span>Upload</span>
        </button>

        {/* Microphone */}
        <button
          onClick={onMicrophoneStart}
          className="visualizer-btn flex items-center gap-2"
        >
          <Mic size={18} />
          <span>Mic</span>
        </button>

        {/* Play/Pause */}
        {isLoaded && duration > 0 && (
          <>
            <button
              onClick={isPlaying ? onPause : onPlay}
              className="visualizer-btn w-14 h-14 flex items-center justify-center !p-0 !rounded-full"
            >
              {isPlaying ? <Pause size={24} /> : <Play size={24} className="ml-1" />}
            </button>

            <button
              onClick={onStop}
              className="visualizer-btn flex items-center gap-2"
            >
              <Square size={18} />
              <span>Stop</span>
            </button>
          </>
        )}
      </div>

      {/* Instructions */}
      {!isLoaded && (
        <p className="text-center text-muted-foreground text-sm mt-4 font-body">
          Upload an audio file or use your microphone to start the visualization
        </p>
      )}
    </div>
  );
};
