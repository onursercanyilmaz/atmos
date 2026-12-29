<p align="center">
  <img src="public/logo.svg" width="96" height="96" alt="Atmos logo" />
</p>

<h1 align="center">Atmos</h1>

<p align="center">
  <strong>Lightweight, open-source click-through desktop weather overlay for Windows, macOS & Linux.</strong>
</p>

<p align="center">
  <a href="https://onursercanyilmaz.github.io/atmos/"><strong>Website & Downloads</strong></a> ·
  <a href="https://github.com/onursercanyilmaz/atmos/releases/latest"><strong>Releases</strong></a> ·
  <a href="README.tr.md">Türkçe</a> ·
  <span>English</span>
</p>

<p align="center">
  <img src="public/demo.gif" width="820" alt="Atmos animated demo — rain splashes, snow drifts and Christmas LED lights" />
</p>

---

## Features

- **Click-Through Multi-Monitor Overlays** — spawns one transparent overlay per monitor (`overlay-0`, `overlay-1`, …) with independent per-screen theme selection (*e.g. Rain on Display 1, Snow on Display 2*) and hot-plug refresh.
- **Taskbar & Edge Physics** — rain splashes & trickles down the taskbar edge; snow builds natural localized drifts on both top and bottom edges; optional *Edges / Taskbar only* mode keeps the middle of your screen clean.
- **Interactive Cursor Physics** — native OS cursor tracking (`atmos://cursor`) lets you softly clear weather around your pointer and **sweep snow drifts aside** with your mouse.
- **6 Built-in Themes & Rich Effects** — *Midnight Rain* (with soft lightning flashes), *Winter Snow* (`Soft`, `Flurry`, `Crystal`), *Cozy Christmas* (warm bokeh + taskbar fairy LED lights), *Autumn Breeze*, *Sakura*, and *Fireflies*.
- **Live Local Weather Sync** — optional zero-API-key **Open-Meteo** integration automatically matches your city's real weather and wind speed.
- **System Tray & Autostart** — right-click tray menu for instant theme switching, pause/resume, clear snow, refresh screens, and launch-at-startup (Windows).
- **High Performance** — pre-rendered offscreen sprite atlas, zero-GC particle recycling, DPR `1` capping, and `~45 FPS` loop.
- **Bilingual UI** — English & Turkish (`EN / TR`).

## Development

```bash
npm install
npm test
npm run dev      # Interactive web preview with simulated desktop & taskbar
npm run build
npx tauri dev    # Launch native multi-monitor desktop app
npx tauri build  # Build OS installer (.exe/.msi/.dmg/.AppImage/.deb)
```

## License

MIT — see [LICENSE](LICENSE).
