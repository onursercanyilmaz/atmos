import { invoke } from '@tauri-apps/api/core';
import { emit, listen } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { AtmosConfig, LayerMode, MonitorInfo } from '../types';

const STORAGE_KEY = 'atmos_config_v3';

export const DEFAULT_CONFIG: AtmosConfig = {
  enabled: true,
  theme: 'rain',
  intensity: 1.0,
  wind: 0.25,
  speed: 1.0,
  taskbarAccumulation: true,
  topAccumulation: true,
  cursorClearZone: true,
  cursorSweepSnow: true,
  lightningFlash: true,
  christmasLights: true,
  liveWeatherEnabled: false,
  liveWeatherCity: 'Istanbul',
  toggleShortcut: 'CommandOrControl+Shift+W',
  regionMode: 'fullscreen',
  rainStyle: 'classic',
  matrixOpacity: 0.55,
  snowStyle: 'soft',
  layerMode: 'above',
};

export function isTauri(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export function getWindowLabel(): string {
  if (!isTauri()) return 'web';
  try {
    return getCurrentWindow().label;
  } catch {
    return 'control';
  }
}

export function getOverlayIndex(label: string): number | null {
  if (!label.startsWith('overlay-')) return null;
  const n = Number(label.slice('overlay-'.length));
  return Number.isFinite(n) ? n : 0;
}

export function loadLocalConfig(): AtmosConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_CONFIG;
    const parsed = JSON.parse(raw) as Partial<AtmosConfig>;
    return { ...DEFAULT_CONFIG, ...parsed };
  } catch {
    return DEFAULT_CONFIG;
  }
}

export function saveLocalConfig(cfg: AtmosConfig): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // ignore storage errors
  }
}

export async function broadcastConfig(cfg: AtmosConfig): Promise<void> {
  saveLocalConfig(cfg);
  if (!isTauri()) return;
  try {
    await emit('atmos://config', cfg);
  } catch {
    // ignore
  }
}

export async function broadcastClearSnow(): Promise<void> {
  if (!isTauri()) return;
  try {
    await emit('atmos://clear-snow', {});
  } catch {
    // ignore
  }
}

export async function subscribeConfig(cb: (cfg: AtmosConfig) => void): Promise<() => void> {
  if (!isTauri()) return () => {};
  return listen<AtmosConfig>('atmos://config', (event) => cb(event.payload));
}

export async function subscribeClearSnow(cb: () => void): Promise<() => void> {
  if (!isTauri()) return () => {};
  return listen('atmos://clear-snow', () => cb());
}

export async function subscribeTrayAction(cb: (action: string) => void): Promise<() => void> {
  if (!isTauri()) return () => {};
  return listen<string>('atmos://tray-action', (event) => cb(event.payload));
}

export async function subscribeCursor(cb: (x: number, y: number) => void): Promise<() => void> {
  if (!isTauri()) return () => {};
  return listen<[number, number]>('atmos://cursor', (event) => {
    const [x, y] = event.payload;
    cb(x, y);
  });
}

export async function setOverlayLayerMode(mode: LayerMode): Promise<void> {
  if (!isTauri()) return;
  try {
    await invoke('set_layer_mode', { mode });
  } catch {
    // ignore
  }
}

export async function getTaskbarHeight(index?: number): Promise<number> {
  if (!isTauri()) return 48;
  try {
    const h = await invoke<number>('get_taskbar_height', { index });
    return Math.max(0, Math.min(120, h));
  } catch {
    return 48;
  }
}

export async function listMonitors(): Promise<MonitorInfo[]> {
  if (!isTauri()) {
    return [
      { index: 0, label: 'overlay-0', name: 'Display 1 (Preview)', width: 1280, height: 720, taskbarHeight: 48 },
    ];
  }
  try {
    return await invoke<MonitorInfo[]>('list_monitors');
  } catch {
    return [];
  }
}

export async function refreshMonitors(): Promise<MonitorInfo[]> {
  if (!isTauri()) return listMonitors();
  try {
    return await invoke<MonitorInfo[]>('refresh_monitors');
  } catch {
    return listMonitors();
  }
}

export async function getAutostart(): Promise<boolean> {
  if (!isTauri()) return false;
  try {
    return await invoke<boolean>('get_autostart');
  } catch {
    return false;
  }
}

export async function setAutostart(enabled: boolean): Promise<boolean> {
  if (!isTauri()) return false;
  try {
    return await invoke<boolean>('set_autostart', { enabled });
  } catch {
    return false;
  }
}

export async function updateToggleShortcut(shortcut: string): Promise<string | null> {
  if (!isTauri()) return shortcut;
  try {
    return await invoke<string>('set_toggle_shortcut', { shortcut });
  } catch {
    return null;
  }
}

export function formatShortcutLabel(shortcut: string): string {
  return shortcut
    .replace('CommandOrControl', 'Ctrl')
    .replace('Control', 'Ctrl')
    .replace(/\+/g, ' + ');
}
