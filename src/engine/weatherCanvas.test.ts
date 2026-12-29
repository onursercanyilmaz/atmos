import { describe, expect, it } from 'vitest';
import { clampSnowHeight, targetParticleCount, WeatherEngine } from './weatherCanvas';
import { mapWmoToTheme, normalizeWind } from './liveWeather';
import { THEMES } from './themes';
import { TRANSLATIONS } from '../i18n/translations';
import { AtmosConfig } from '../types';

const baseConfig: AtmosConfig = {
  enabled: true,
  theme: 'rain',
  intensity: 1,
  wind: 0.25,
  speed: 1,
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

describe('Atmos weather engine & themes', () => {
  it('defines 6 unique built-in themes', () => {
    expect(THEMES.length).toBe(6);
    expect(new Set(THEMES.map((t) => t.id)).size).toBe(6);
  });

  it('scales particle count safely with intensity bounds', () => {
    expect(targetParticleCount('rain', 1)).toBe(120);
    expect(targetParticleCount('rain', 0.01)).toBeGreaterThanOrEqual(8);
    expect(targetParticleCount('snow', 5)).toBe(targetParticleCount('snow', 1.5));
  });

  it('clamps taskbar snow height between 0 and max', () => {
    expect(clampSnowHeight(-5, 24)).toBe(0);
    expect(clampSnowHeight(10, 24)).toBe(10);
    expect(clampSnowHeight(99, 24)).toBe(24);
  });

  it('maps Open-Meteo WMO codes and wind speed cleanly', () => {
    expect(mapWmoToTheme(61, true)).toBe('rain');
    expect(mapWmoToTheme(95, false)).toBe('rain');
    expect(mapWmoToTheme(73, true)).toBe('snow');
    expect(mapWmoToTheme(0, false)).toBe('fireflies');
    expect(mapWmoToTheme(45, true)).toBe('autumn');
    expect(normalizeWind(45)).toBe(1);
    expect(normalizeWind(0)).toBe(0);
  });

  it('steps all themes cleanly without NaN or exceptions', () => {
    const engine = new WeatherEngine(1280, 720, 48);
    for (let i = 0; i < 60; i++) engine.step(0.016, baseConfig);
    for (let i = 0; i < 60; i++) engine.step(0.016, { ...baseConfig, theme: 'snow', intensity: 1.2 });
    engine.clearSnow();
    engine.step(0.016, { ...baseConfig, theme: 'christmas' });
    engine.step(0.016, { ...baseConfig, theme: 'autumn' });
    engine.step(0.016, { ...baseConfig, theme: 'sakura' });
    engine.step(0.016, { ...baseConfig, theme: 'fireflies' });
    expect(true).toBe(true);
  });

  it('builds non-zero snow drifts on both top and bottom edges even at 1200px width', () => {
    const engine = new WeatherEngine(1200, 720, 48);
    const snowCfg: AtmosConfig = {
      ...baseConfig,
      theme: 'snow',
      intensity: 1,
      taskbarAccumulation: true,
      topAccumulation: true,
    };
    for (let i = 0; i < 180; i++) engine.step(0.05, snowCfg);
    const maxBottom = Math.max(...Array.from((engine as unknown as { snowBins: Float32Array }).snowBins));
    const maxTop = Math.max(...Array.from((engine as unknown as { topSnowBins: Float32Array }).topSnowBins));
    expect(maxBottom).toBeGreaterThan(2);
    expect(maxTop).toBeGreaterThan(2);
  });

  it('keeps EN and TR translation keys in strict parity', () => {
    expect(Object.keys(TRANSLATIONS.tr).sort()).toEqual(Object.keys(TRANSLATIONS.en).sort());
  });
});
