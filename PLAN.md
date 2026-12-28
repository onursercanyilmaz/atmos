# Atmos — Implementation Plan

> **Open-source, click-through desktop weather & ambient soundscape overlay for Windows, macOS & Linux.**

## 1. Vision & Viral Hook
Modern cozy desktop tools are either paid, heavy on GPU (`Wallpaper Engine`), or audio-only (`Noisli` / `Endel`). **Atmos** combines a **featherlight transparent click-through overlay** with a **real-time ambient audio mixer** so:
- **Rain** falls gently across your screen, **splashes right on top of the taskbar**, and slides down the edges.
- **Snow** drifts with soft wind physics and **accumulates softly along the top edge of your taskbar** (melting slowly & scattering when the cursor brushes across it).
- **Autumn / Sakura** leaves/petals tumble in organic arcs across the screen.
- **Cozy Ambient Mixer** plays layered procedural/looped **Rain**, **Thunder**, **Wind**, **Fireplace**, and **Brown Noise** independently.
- **Click-through (`ignoreCursorEvents: true`)**: never blocks a click, scroll, drag, or shortcut in your browser, IDE, or games.

---

## 2. Tech Stack & Architecture
Same proven, tiny, cross-platform stack as **TakTak** & **ChartApp**:
- **Shell:** Tauri v2 (Rust)
- **UI & Particle Engine:** React 19 + TypeScript + Tailwind CSS v4 + HTML5 Canvas 2D (`requestAnimationFrame` capped & DPR-scaled)
- **Audio Engine:** Web Audio API procedural soundscape synthesizer (rain pink-noise + bandpass droplets, soft rumble thunder, filtered wind gusts, warm fireplace crackle, deep brown noise) — **zero external copyright risk, zero bloat, seamless infinite looping!**
- **Dual-Window Tauri Design:**
  1. **`overlay` window:** frameless, `transparent: true`, `decorations: false`, `alwaysOnTop: true` (or desktop-level behind windows mode), `skipTaskbar: true`, `set_ignore_cursor_events(true)`, sized dynamically to the active monitor **work area** (`monitor.work_area()` on Tauri v2 gives the exact taskbar/dock top edge!).
  2. **`control` window:** compact sleek dark popover (`380×560`) opened from the **system tray** to switch themes, adjust intensity/wind/speed, layer ambient audio sliders, toggle *Above Windows* vs *Behind Windows*, pause/resume, and switch `EN / TR`.

```
┌──────────────────────────────────────────────────────────┐
│                  Atmos Desktop (Tauri v2)                │
│                                                          │
│  ┌────────────────────────┐   ┌───────────────────────┐  │
│  │  Control Window        │   │  Overlay Window       │  │
│  │  • Theme Picker        │   │  • Full-screen Canvas │  │
│  │  • Intensity / Wind    │◄─►│  • Click-through      │  │
│  │  • Layer Mode          │IPC│  • Taskbar collision  │  │
│  │  • Ambient Audio Mixer │   │  • Snow accumulation  │  │
│  │  • EN / TR Toggle      │   │  • Cursor scatter     │  │
│  └────────────────────────┘   └───────────────────────┘  │
│                                                          │
│  ┌────────────────────────────────────────────────────┐  │
│  │  System Tray (icon + Pause/Resume + Theme + Quit)  │  │
│  └────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────┘
```

---

## 3. Themes (v1 Launch)
| Theme | Visual Effect | Taskbar Interaction | Default Audio |
| --- | --- | --- | --- |
| **Rain** | Slanted rain streaks + soft depth layers | Micro splash rings & trickling edge drops on top of taskbar | Rain `65%` + distant Thunder `15%` |
| **Winter / Snow** | Layered soft snowflakes + subtle wind drift | **Real-time snow mound accumulation** along taskbar edge + slow melt | Wind `35%` + Fireplace `30%` |
| **Christmas / Cozy** | Warm golden bokeh lights + gentle snow | Snow accumulation + faint warm edge glow | Fireplace `55%` + Wind `20%` |
| **Autumn** | Drifting amber/crimson leaves with tumble rotation | Leaves briefly settle & drift away | Wind `45%` + Rain `20%` |
| **Sakura** | Soft pink cherry blossom petals | Gentle breeze scatter | Wind `30%` |
| **Night / Fireflies** | Floating warm glowing orbs | Soft horizon reflection | Brown Noise `40%` |

---

## 4. Platform Compatibility & Guardrails
- **Taskbar / Dock Geometry (`src-tauri/src/lib.rs`):**
  - Uses Tauri `window.current_monitor()` → `size()` vs `work_area()` to calculate the exact taskbar height and position (Bottom, Top, Left, or Right).
- **Zero-Interference Overlay:**
  - `window.set_ignore_cursor_events(true)` so clicks pass through to Chrome/VS Code/desktop.
  - System tray quick **Pause / Resume** shortcut & toggle.
- **Performance Guardrails:**
  - Pure Canvas 2D with pre-sized typed particle pools (no per-frame GC spikes).
  - Target `< 2%` CPU & `< 40 MB` RAM in normal desktop use.
  - **Pause when hidden/paused** (`0%` animation loop when paused).
- **Multi-OS Support:**
  - **Windows:** `.exe` / `.msi` (transparent layered window + click-through native via Tauri v2).
  - **macOS:** `.dmg` (transparent window + `set_ignore_cursor_events`).
  - **Linux:** `.AppImage` / `.deb` (X11 compositors + Wayland where supported).

---

## 5. Folder Structure
```
C:\Users\PRO3361\GitHub\atmos/
├── PLAN.md
├── package.json
├── vite.config.ts
├── tsconfig*.json
├── index.html
├── public/
│   ├── logo.svg
│   └── favicon.svg
├── src/
│   ├── main.tsx
│   ├── App.tsx                 # Routes between Control UI and Overlay Canvas by window label
│   ├── types.ts
│   ├── i18n/translations.ts    # EN / TR
│   ├── engine/
│   │   ├── themes.ts           # Theme definitions & default mixes
│   │   ├── weatherCanvas.ts    # Physics: Rain splash, Snow pile, Leaves, Sakura, Fireflies
│   │   ├── ambientAudio.ts     # Procedural Web Audio mixer (Rain, Thunder, Wind, Fire, Brown)
│   │   └── weatherCanvas.test.ts
│   ├── components/
│   │   ├── ControlPanel.tsx    # Compact control window UI
│   │   ├── OverlayView.tsx     # Transparent click-through weather canvas
│   │   ├── ThemeGrid.tsx       # Visual theme cards
│   │   └── AudioMixer.tsx      # Layered sound sliders
│   └── lib/
│       └── tauriBridge.ts      # Dual-window IPC event sync (control ↔ overlay) + Web preview mode
├── src-tauri/
│   ├── Cargo.toml
│   ├── build.rs
│   ├── tauri.conf.json         # Dual windows (`control` + `overlay`) + `macOSPrivateApi`
│   ├── capabilities/default.json
│   └── src/
│       ├── main.rs
│       └── lib.rs              # Tray icon, monitor work-area calc, click-through overlay setup
├── pages/                      # GitHub Pages single-page landing & download site
├── .github/workflows/
│   ├── ci.yml
│   ├── deploy.yml
│   └── release.yml
├── README.md
├── README.tr.md
└── LICENSE
```

---

## 6. Phases
1. **Phase 1 — Scaffold & Core Engines:** Project setup, Canvas 2D weather physics (Rain + taskbar splash, Snow + taskbar accumulation, Cozy/Christmas, Autumn, Sakura, Fireflies), procedural Web Audio ambient mixer, unit tests.
2. **Phase 2 — Dual-Window Tauri v2 Desktop App:** Transparent click-through `overlay` window synced with `control` window + system tray icon/menu + `work_area()` taskbar edge detection + `crate-type = ["rlib"]` for Windows GNU compatibility.
3. **Phase 3 — Branding, Tests & Open-Source Polish:** Custom Atmos logo/favicon, browser preview mode (showing a simulated desktop & taskbar so anyone can test it on the web!), EN/TR README, GitHub Pages landing site, CI + Windows/macOS/Linux release workflow.
