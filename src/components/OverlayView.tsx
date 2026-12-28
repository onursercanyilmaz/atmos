import { useEffect, useRef } from 'react';
import { AtmosConfig } from '../types';
import { WeatherEngine } from '../engine/weatherCanvas';
import { isTauri, subscribeCursor } from '../lib/tauriBridge';

interface OverlayViewProps {
  config: AtmosConfig;
  taskbarHeight: number;
  clearSignal: number;
}

export function OverlayView({ config, taskbarHeight, clearSignal }: OverlayViewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<WeatherEngine | null>(null);
  const configRef = useRef<AtmosConfig>(config);

  useEffect(() => {
    configRef.current = config;
  }, [config]);

  useEffect(() => {
    engineRef.current?.clearSnow();
  }, [clearSignal]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const engine = new WeatherEngine(window.innerWidth, window.innerHeight, taskbarHeight);
    engineRef.current = engine;

    const updateSize = () => {
      // Cap overlay DPR to 1 for buttery-smooth multi-monitor transparent window rendering
      const dpr = 1;
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      engine.resize(w, h, taskbarHeight);
    };

    const onPointerMove = (e: PointerEvent) => {
      engine.setPointer(e.clientX, e.clientY);
    };

    let cleanCursor: (() => void) | undefined;
    if (isTauri()) {
      void subscribeCursor((x, y) => {
        engine.setPointer(x, y);
      }).then((fn) => {
        cleanCursor = fn;
      });
    }

    updateSize();
    window.addEventListener('resize', updateSize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    let rafId = 0;
    let lastTime = performance.now();
    // Cap ambient loop to ~45 fps to save CPU/GPU across multiple monitors
    const minFrameMs = 22;

    const frame = (now: number) => {
      rafId = window.requestAnimationFrame(frame);
      const elapsedMs = now - lastTime;
      if (elapsedMs < minFrameMs) return;
      const dt = elapsedMs / 1000;
      lastTime = now;
      if (!configRef.current.enabled) {
        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
        return;
      }
      engine.step(dt, configRef.current);
      engine.render(ctx, configRef.current);
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', updateSize);
      window.removeEventListener('pointermove', onPointerMove);
      cleanCursor?.();
    };
  }, [taskbarHeight]);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none fixed inset-0 z-20 block h-full w-full"
    />
  );
}
