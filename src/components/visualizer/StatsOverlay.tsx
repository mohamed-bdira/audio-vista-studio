import { useEffect, useState } from 'react';
import { useThree } from '@react-three/fiber';
import { frameStats } from './frameStats';

/** Inside the Canvas: records the graphics chip and the size being drawn. */
export const StatsProbe = () => {
  const gl = useThree((s) => s.gl);
  const dpr = useThree((s) => s.viewport.dpr);
  const size = useThree((s) => s.size);

  useEffect(() => {
    const context = gl.getContext();
    const info = context.getExtension('WEBGL_debug_renderer_info');
    frameStats.gpu = String(
      context.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : context.RENDERER) ?? '',
    );
  }, [gl]);

  useEffect(() => {
    frameStats.dpr = dpr;
    frameStats.width = Math.round(size.width * dpr);
    frameStats.height = Math.round(size.height * dpr);
  }, [dpr, size]);

  return null;
};

interface Reading {
  fps: number;
  workMs: number;
  worstWorkMs: number;
  worstGapMs: number;
}

/**
 * A small readout in the corner, updated once a second: frames drawn, how
 * long the page took to prepare each, the resolution, the frame-rate limit
 * and the graphics chip. For finding out why it runs slowly on a machine.
 */
export const StatsOverlay = ({ fpsLimit, autoResolution }: { fpsLimit: number; autoResolution: boolean }) => {
  const [reading, setReading] = useState<Reading | null>(null);

  useEffect(() => {
    let last = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      const seconds = (now - last) / 1000;
      last = now;
      setReading({
        fps: frameStats.frames / seconds,
        workMs: frameStats.frames ? frameStats.workMs / frameStats.frames : 0,
        worstWorkMs: frameStats.worstWorkMs,
        worstGapMs: frameStats.worstGapMs,
      });
      frameStats.frames = 0;
      frameStats.workMs = 0;
      frameStats.worstWorkMs = 0;
      frameStats.worstGapMs = 0;
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  if (!reading) return null;
  const lines = [
    `${reading.fps.toFixed(0)} fps   limit ${fpsLimit > 0 ? fpsLimit : 'none'}`,
    `frame work ${reading.workMs.toFixed(1)} ms   worst ${reading.worstWorkMs.toFixed(1)} ms`,
    `longest gap ${reading.worstGapMs.toFixed(0)} ms`,
    `drawing ${frameStats.width}×${frameStats.height} (${Math.round(frameStats.dpr * 100)}%)${autoResolution ? ' auto' : ''}`,
    `screen ${window.screen.width}×${window.screen.height} @ ${window.devicePixelRatio}x`,
    frameStats.gpu,
  ];
  return (
    <pre
      style={{
        position: 'absolute',
        top: 12,
        left: 12,
        margin: 0,
        padding: '8px 10px',
        font: '12px/1.4 ui-monospace, Consolas, monospace',
        color: '#d8f6ff',
        background: 'rgba(0, 0, 0, 0.6)',
        borderRadius: 6,
        pointerEvents: 'none',
        whiteSpace: 'pre',
        zIndex: 10,
      }}
    >
      {lines.join('\n')}
    </pre>
  );
};
