import { Mic } from 'lucide-react';

interface ControlPanelProps {
  onMicrophoneStart: () => void;
}

export const ControlPanel = ({
  onMicrophoneStart,
}: ControlPanelProps) => {
  return (
    <div className="glass-panel p-6 w-full max-w-xl mx-auto">
      {/* Controls */}
      <div className="flex items-center justify-center">
        <button
          onClick={onMicrophoneStart}
          className="visualizer-btn flex items-center gap-2"
        >
          <Mic size={18} />
          <span>Start Mic</span>
        </button>
      </div>

      {/* Instructions */}
      <p className="text-center text-muted-foreground text-sm mt-4 font-body">
        Use your microphone to start the visualization
      </p>
    </div>
  );
};
