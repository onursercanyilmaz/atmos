export type ThemeId = 'rain' | 'snow' | 'christmas' | 'autumn' | 'sakura' | 'fireflies';
export type LayerMode = 'above' | 'behind';
export type RegionMode = 'fullscreen' | 'edges';
export type SnowStyle = 'soft' | 'flurry' | 'crystal';
export type RainStyle = 'classic' | 'matrix';
export type Language = 'en' | 'tr';

export interface MonitorInfo {
  index: number;
  label: string;
  name: string;
  width: number;
  height: number;
  taskbarHeight: number;
}

export interface ScreenOverride {
  enabled: boolean;
  theme: ThemeId | 'default';
}

export interface AtmosConfig {
  enabled: boolean;
  theme: ThemeId;
  intensity: number; // 0.1 - 1.5
  wind: number;      // -1.0 - 1.0
  speed: number;     // 0.5 - 1.8
  taskbarAccumulation: boolean;
  topAccumulation: boolean;
  cursorClearZone: boolean;
  cursorSweepSnow: boolean;
  lightningFlash: boolean;
  christmasLights: boolean;
  liveWeatherEnabled: boolean;
  liveWeatherCity: string;
  toggleShortcut: string;
  regionMode: RegionMode;
  rainStyle: RainStyle;
  matrixOpacity: number; // 0.15 - 1.0
  snowStyle: SnowStyle;
  layerMode: LayerMode;
  perScreen?: Record<number, ScreenOverride>;
}

export interface ThemeDef {
  id: ThemeId;
  name: { en: string; tr: string };
  desc: { en: string; tr: string };
  accent: string;
  previewGradient: string;
}

export interface LiveWeatherResult {
  city: string;
  temperatureC: number;
  windKmh: number;
  weatherCode: number;
  isDay: boolean;
  suggestedTheme: ThemeId;
  suggestedWind: number;
}
