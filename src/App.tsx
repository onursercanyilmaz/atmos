import { useEffect, useState } from 'react';
import {
  AtmosConfig,
  Language,
  LiveWeatherResult,
  MonitorInfo,
  ScreenOverride,
  ThemeId,
} from './types';
import { getThemeById } from './engine/themes';
import { fetchLiveWeatherByCity } from './engine/liveWeather';
import {
  broadcastClearSnow,
  broadcastConfig,
  getAutostart,
  getOverlayIndex,
  getTaskbarHeight,
  getWindowLabel,
  isTauri,
  listMonitors,
  loadLocalConfig,
  refreshMonitors,
  setAutostart,
  setOverlayLayerMode,
  subscribeClearSnow,
  subscribeConfig,
  subscribeTrayAction,
  updateToggleShortcut,
} from './lib/tauriBridge';
import { ControlPanel } from './components/ControlPanel';
import { OverlayView } from './components/OverlayView';

export function App() {
  const windowLabel = getWindowLabel();
  const overlayIndex = getOverlayIndex(windowLabel);
  const native = isTauri();
  const [config, setConfig] = useState<AtmosConfig>(() => loadLocalConfig());
  const [monitors, setMonitors] = useState<MonitorInfo[]>([]);
  const [taskbarHeight, setTaskbarHeight] = useState<number>(48);
  const [clearSignal, setClearSignal] = useState(0);
  const [autostart, setAutostartState] = useState(false);
  const [weatherSyncing, setWeatherSyncing] = useState(false);
  const [weatherInfo, setWeatherInfo] = useState<LiveWeatherResult | null>(null);
  const [lang, setLang] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem('atmos_lang');
      if (saved === 'en' || saved === 'tr') return saved;
      return navigator.language.toLowerCase().startsWith('tr') ? 'tr' : 'en';
    } catch {
      return 'en';
    }
  });

  useEffect(() => {
    void listMonitors().then(setMonitors);
    if (!native) return;
    if (overlayIndex === null) {
      void getAutostart().then(setAutostartState);
    }
    void getTaskbarHeight(overlayIndex ?? 0).then(setTaskbarHeight);

    let cleanCfg: (() => void) | undefined;
    let cleanSnow: (() => void) | undefined;
    let cleanTray: (() => void) | undefined;

    void subscribeConfig((cfg) => setConfig(cfg)).then((fn) => {
      cleanCfg = fn;
    });
    void subscribeClearSnow(() => setClearSignal((s) => s + 1)).then((fn) => {
      cleanSnow = fn;
    });
    if (overlayIndex === null) {
      void subscribeTrayAction((action) => {
        if (action === 'refresh_monitors') {
          void listMonitors().then(setMonitors);
        } else if (action === 'set_enabled:true' || action === 'set_enabled:false') {
          const nextEnabled = action === 'set_enabled:true';
          setConfig((prev) => {
            const next = { ...prev, enabled: nextEnabled };
            void broadcastConfig(next);
            return next;
          });
        } else if (action === 'toggle_enabled') {
          setConfig((prev) => {
            const next = { ...prev, enabled: !prev.enabled };
            void broadcastConfig(next);
            return next;
          });
        } else if (action.startsWith('theme:')) {
          const nextTheme = action.slice('theme:'.length) as ThemeId;
          setConfig((prev) => {
            const next = { ...prev, theme: nextTheme, enabled: true };
            void broadcastConfig(next);
            return next;
          });
        }
      }).then((fn) => {
        cleanTray = fn;
      });
    }

    return () => {
      cleanCfg?.();
      cleanSnow?.();
      cleanTray?.();
    };
  }, [native, overlayIndex]);

  const commitConfig = (next: AtmosConfig) => {
    setConfig(next);
    void broadcastConfig(next);
    if (next.layerMode !== config.layerMode) {
      void setOverlayLayerMode(next.layerMode);
    }
  };

  const handlePatch = (patch: Partial<AtmosConfig>) => {
    commitConfig({ ...config, ...patch });
  };

  const handleSelectTheme = (theme: ThemeId) => {
    commitConfig({ ...config, theme });
  };

  const handleScreenChange = (index: number, override: ScreenOverride) => {
    commitConfig({
      ...config,
      perScreen: {
        ...(config.perScreen ?? {}),
        [index]: override,
      },
    });
  };

  const handleRefreshScreens = () => {
    void refreshMonitors().then(setMonitors);
  };

  const handleSyncWeather = async (city: string) => {
    setWeatherSyncing(true);
    try {
      const result = await fetchLiveWeatherByCity(city);
      if (result) {
        setWeatherInfo(result);
        commitConfig({
          ...config,
          liveWeatherEnabled: true,
          liveWeatherCity: result.city,
          theme: result.suggestedTheme,
          wind: result.suggestedWind,
        });
      }
    } finally {
      setWeatherSyncing(false);
    }
  };

  const handleToggleAutostart = (enabled: boolean) => {
    setAutostartState(enabled);
    void setAutostart(enabled).then((ok) => {
      if (!ok) void getAutostart().then(setAutostartState);
    });
  };

  const handleChangeShortcut = (shortcut: string) => {
    void updateToggleShortcut(shortcut).then((saved) => {
      if (saved) {
        commitConfig({ ...config, toggleShortcut: saved });
      }
    });
  };

  const handleClearSnow = () => {
    setClearSignal((s) => s + 1);
    void broadcastClearSnow();
  };

  const toggleLang = () => {
    const next: Language = lang === 'en' ? 'tr' : 'en';
    setLang(next);
    try {
      localStorage.setItem('atmos_lang', next);
    } catch {
      // ignore
    }
  };

  if (native && overlayIndex !== null) {
    const screenOverride = config.perScreen?.[overlayIndex];
    const effectiveConfig: AtmosConfig = screenOverride
      ? {
          ...config,
          enabled: config.enabled && screenOverride.enabled,
          theme: screenOverride.theme === 'default' ? config.theme : screenOverride.theme,
        }
      : config;

    return (
      <OverlayView
        config={effectiveConfig}
        taskbarHeight={taskbarHeight}
        clearSignal={clearSignal}
      />
    );
  }

  if (native) {
    return (
      <ControlPanel
        config={config}
        monitors={monitors}
        lang={lang}
        native
        autostart={autostart}
        weatherSyncing={weatherSyncing}
        weatherInfo={weatherInfo}
        onToggleLang={toggleLang}
        onChange={handlePatch}
        onSelectTheme={handleSelectTheme}
        onScreenChange={handleScreenChange}
        onRefreshScreens={handleRefreshScreens}
        onSyncWeather={(city) => void handleSyncWeather(city)}
        onToggleAutostart={handleToggleAutostart}
        onChangeShortcut={handleChangeShortcut}
        onClearSnow={handleClearSnow}
      />
    );
  }

  const theme = getThemeById(config.theme);

  return (
    <div
      className="relative h-screen w-screen overflow-hidden"
      style={{ background: theme.previewGradient }}
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_30%_25%,rgba(255,255,255,0.06),transparent_50%)]" />

      <OverlayView
        config={config}
        taskbarHeight={48}
        clearSignal={clearSignal}
      />

      <div
        className={`pointer-events-none fixed left-8 top-10 hidden w-[min(56vw,680px)] rounded-2xl border border-white/10 bg-[#0d111a]/75 shadow-2xl backdrop-blur-md transition-opacity lg:block ${
          config.layerMode === 'behind' ? 'z-30' : 'z-10'
        }`}
      >
        <div className="flex items-center gap-2 border-b border-white/[0.07] px-4 py-2.5">
          <span className="h-2.5 w-2.5 rounded-full bg-rose-400/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-amber-400/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/70" />
          <span className="ml-3 rounded-md bg-white/[0.06] px-3 py-0.5 text-[11px] text-zinc-400">
            atmos.desktop — live preview
          </span>
        </div>
        <div className="flex flex-col gap-3 p-6">
          <div className="h-3 w-44 rounded-full bg-white/15" />
          <div className="h-2.5 w-full rounded-full bg-white/[0.08]" />
          <div className="h-2.5 w-4/5 rounded-full bg-white/[0.08]" />
          <div className="mt-3 grid grid-cols-3 gap-3">
            <div className="h-24 rounded-xl border border-white/[0.06] bg-white/[0.03]" />
            <div className="h-24 rounded-xl border border-white/[0.06] bg-white/[0.03]" />
            <div className="h-24 rounded-xl border border-white/[0.06] bg-white/[0.03]" />
          </div>
          <div className="h-2.5 w-3/5 rounded-full bg-white/[0.07]" />
        </div>
      </div>

      <aside className="fixed right-4 top-4 bottom-16 z-40 w-[356px] max-w-[calc(100vw-32px)] overflow-hidden rounded-2xl border border-white/15 shadow-[0_24px_80px_-20px_rgba(0,0,0,0.85)]">
        <ControlPanel
          config={config}
          monitors={monitors}
          lang={lang}
          native={false}
          autostart={autostart}
          weatherSyncing={weatherSyncing}
          weatherInfo={weatherInfo}
          onToggleLang={toggleLang}
          onChange={handlePatch}
          onSelectTheme={handleSelectTheme}
          onScreenChange={handleScreenChange}
          onRefreshScreens={handleRefreshScreens}
          onSyncWeather={(city) => void handleSyncWeather(city)}
          onToggleAutostart={handleToggleAutostart}
          onChangeShortcut={handleChangeShortcut}
          onClearSnow={handleClearSnow}
        />
      </aside>

      <footer className="fixed bottom-0 left-0 right-0 z-10 flex h-12 items-center justify-between border-t border-white/10 bg-[#0b0e14]/88 px-4 backdrop-blur-xl">
        <div className="flex items-center gap-3">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-500/20 text-[11px] font-bold text-sky-300">
            ❖
          </div>
          <div className="h-7 w-36 rounded-lg border border-white/[0.07] bg-white/[0.04]" />
        </div>
        <div className="flex items-center gap-2">
          <img src="/favicon.svg" alt="" className="h-5 w-5" />
          <span className="font-mono text-[11px] text-zinc-400">
            {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
        </div>
      </footer>
    </div>
  );
}

export default App;
