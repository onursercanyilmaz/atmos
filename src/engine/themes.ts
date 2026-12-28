import { ThemeDef, ThemeId } from '../types';

export const THEMES: ThemeDef[] = [
  {
    id: 'rain',
    name: { en: 'Midnight Rain', tr: 'Gece Yağmuru' },
    desc: { en: 'Slanted drops & taskbar splashes', tr: 'Eğimli damlalar & taskbar sıçramaları' },
    accent: '#38bdf8',
    previewGradient: 'linear-gradient(135deg, #0f172a 0%, #1e3a5f 100%)',
  },
  {
    id: 'snow',
    name: { en: 'Winter Snow', tr: 'Kış Karı' },
    desc: { en: 'Drifting flakes piling on taskbar', tr: 'Taskbar üstünde biriken kar taneleri' },
    accent: '#e2e8f0',
    previewGradient: 'linear-gradient(135deg, #1e293b 0%, #334155 100%)',
  },
  {
    id: 'christmas',
    name: { en: 'Cozy Christmas', tr: 'Noel / Cozy' },
    desc: { en: 'Warm golden bokeh & soft snow', tr: 'Sıcak altın bokeh & yumuşak kar' },
    accent: '#f59e0b',
    previewGradient: 'linear-gradient(135deg, #271a12 0%, #451a13 100%)',
  },
  {
    id: 'autumn',
    name: { en: 'Autumn Breeze', tr: 'Sonbahar' },
    desc: { en: 'Tumbling amber & crimson leaves', tr: 'Süzülen turuncu & kızıl yapraklar' },
    accent: '#f97316',
    previewGradient: 'linear-gradient(135deg, #2b1810 0%, #4c2313 100%)',
  },
  {
    id: 'sakura',
    name: { en: 'Sakura', tr: 'Sakura' },
    desc: { en: 'Soft cherry blossom petals', tr: 'Yumuşak kiraz çiçeği yaprakları' },
    accent: '#f472b6',
    previewGradient: 'linear-gradient(135deg, #2a1727 0%, #4a1f3d 100%)',
  },
  {
    id: 'fireflies',
    name: { en: 'Fireflies', tr: 'Ateşböcekleri' },
    desc: { en: 'Calm glowing night orbs', tr: 'Huzurlu gece ışıkları' },
    accent: '#a3e635',
    previewGradient: 'linear-gradient(135deg, #0d1b14 0%, #163022 100%)',
  },
];

export function getThemeById(id: ThemeId): ThemeDef {
  return THEMES.find((th) => th.id === id) ?? THEMES[0];
}
