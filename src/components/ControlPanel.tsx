import { useState } from 'react';
import {
  CloudLightning,
  CloudRain,
  CloudSun,
  Keyboard,
  Layers,
  Power,
  RefreshCw,
  Snowflake,
  Sparkles,
  Trash2,
  Wind,
} from 'lucide-react';
import { formatShortcutLabel } from '../lib/tauriBridge';
import {
  AtmosConfig,
  Language,
  LiveWeatherResult,
  MonitorInfo,
  ScreenOverride,
  ThemeId,
} from '../types';
import { THEMES } from '../engine/themes';
import { t } from '../i18n/translations';

interface ControlPanelProps {
  config: AtmosConfig;
  monitors: MonitorInfo[];
  lang: Language;
  native: boolean;
  autostart: boolean;
  weatherSyncing: boolean;
  weatherInfo: LiveWeatherResult | null;
  onToggleLang: () => void;
  onChange: (patch: Partial<AtmosConfig>) => void;
  onSelectTheme: (theme: ThemeId) => void;
  onScreenChange: (index: number, override: ScreenOverride) => void;
  onRefreshScreens: () => void;
  onSyncWeather: (city: string) => void;
  onToggleAutostart: (enabled: boolean) => void;
  onChangeShortcut: (shortcut: string) => void;
  onClearSnow: () => void;
}

function ToggleRow({
  label,
  desc,
  checked,
  onToggle,
  icon,
}: {
  label: string;
  desc: string;
  checked: boolean;
  onToggle: () => void;
  icon?: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between border-t border-white/[0.06] pt-2">
      <div>
        <div className="flex items-center gap-1.5 text-[11.5px] font-medium text-zinc-200">
          {icon}
          <span>{label}</span>
        </div>
        <div className="text-[10px] text-zinc-500">{desc}</div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={onToggle}
        className={`relative h-5 w-9 shrink-0 rounded-full border transition ${
          checked ? 'border-sky-400/60 bg-sky-500' : 'border-white/15 bg-white/10'
        }`}
      >
        <span
          className={`absolute left-0.5 top-0.5 h-3.5 w-3.5 rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-4' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );
}

export function ControlPanel({
  config,
  monitors,
  lang,
  native,
  autostart,
  weatherSyncing,
  weatherInfo,
  onToggleLang,
  onChange,
  onSelectTheme,
  onScreenChange,
  onRefreshScreens,
  onSyncWeather,
  onToggleAutostart,
  onChangeShortcut,
  onClearSnow,
}: ControlPanelProps) {
  const isSnow = config.theme === 'snow' || config.theme === 'christmas';
  const [recordingHotkey, setRecordingHotkey] = useState(false);

  const handleHotkeyKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return;
    if (e.key === 'Escape') {
      setRecordingHotkey(false);
      return;
    }
    const parts: string[] = [];
    if (e.ctrlKey || e.metaKey) parts.push('CommandOrControl');
    if (e.shiftKey) parts.push('Shift');
    if (e.altKey) parts.push('Alt');
    const keyName = e.key.length === 1 ? e.key.toUpperCase() : e.key;
    parts.push(keyName);
    setRecordingHotkey(false);
    onChangeShortcut(parts.join('+'));
  };

  return (
    <div className="flex h-full w-full flex-col gap-3 overflow-y-auto bg-[#0f131c]/95 p-4 text-zinc-100 backdrop-blur-xl">
      {/* Header */}
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <img
            src="/logo.svg"
            alt="Atmos"
            className="h-9 w-9 rounded-xl border border-white/10 shadow-lg"
          />
          <div>
            <h1 className="text-[16px] font-bold leading-tight tracking-tight text-white">Atmos</h1>
            <p className="text-[11px] text-zinc-400">{t(lang, 'subtitle')}</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleLang}
            className="rounded-lg border border-white/10 bg-white/[0.05] px-2.5 py-1.5 text-[11px] font-semibold uppercase text-zinc-200 transition hover:bg-white/[0.1]"
          >
            {lang}
          </button>

          <button
            type="button"
            onClick={() => onChange({ enabled: !config.enabled })}
            className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition active:scale-95 ${
              config.enabled
                ? 'border-sky-400/50 bg-sky-500/15 text-sky-300 shadow-[0_0_16px_-6px_rgba(56,189,248,0.65)]'
                : 'border-white/10 bg-white/[0.04] text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Power className="h-3.5 w-3.5" />
            <span>{t(lang, config.enabled ? 'active' : 'paused')}</span>
          </button>
        </div>
      </header>

      {/* Theme Selector */}
      <section className="flex flex-col gap-2">
        <div className="flex items-center justify-between px-0.5">
          <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            <Sparkles className="h-3 w-3 text-sky-400" />
            {t(lang, 'themes')}
          </span>
          {isSnow && (
            <button
              type="button"
              onClick={onClearSnow}
              className="flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-medium text-zinc-300 transition hover:border-sky-400/40 hover:text-sky-200"
            >
              <Trash2 className="h-2.5 w-2.5" />
              {t(lang, 'clearSnow')}
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          {THEMES.map((theme) => {
            const active = config.theme === theme.id;
            return (
              <button
                key={theme.id}
                type="button"
                onClick={() => onSelectTheme(theme.id)}
                className={`group flex flex-col gap-1 rounded-xl border p-2.5 text-left transition active:scale-[0.98] ${
                  active
                    ? 'border-sky-400/60 bg-sky-500/[0.12] shadow-[0_0_0_1px_rgba(56,189,248,0.2)]'
                    : 'border-white/[0.08] bg-white/[0.03] hover:border-white/[0.18] hover:bg-white/[0.06]'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span
                    className="h-3 w-3 shrink-0 rounded-full border border-white/30"
                    style={{
                      backgroundColor: theme.accent,
                      boxShadow: active ? `0 0 10px ${theme.accent}` : undefined,
                    }}
                  />
                  <span className="text-[12px] font-semibold text-zinc-100">{theme.name[lang]}</span>
                </div>
                <p className="text-[10px] leading-snug text-zinc-400">{theme.desc[lang]}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Physics & Visual Effects */}
      <section className="flex flex-col gap-2.5 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-3">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
          <Wind className="h-3 w-3 text-sky-400" />
          {t(lang, 'controls')}
        </div>

        <label className="flex flex-col gap-1">
          <div className="flex justify-between text-[11px]">
            <span className="text-zinc-300">{t(lang, 'intensity')}</span>
            <span className="font-mono text-zinc-400">{Math.round(config.intensity * 100)}%</span>
          </div>
          <input
            type="range"
            min={0.1}
            max={1.5}
            step={0.05}
            value={config.intensity}
            onChange={(e) => onChange({ intensity: Number(e.target.value) })}
            className="atmos-slider w-full"
          />
        </label>

        <label className="flex flex-col gap-1">
          <div className="flex justify-between text-[11px]">
            <span className="text-zinc-300">{t(lang, 'wind')}</span>
            <span className="font-mono text-zinc-400">
              {config.wind > 0 ? `+${config.wind.toFixed(1)}` : config.wind.toFixed(1)}
            </span>
          </div>
          <input
            type="range"
            min={-1}
            max={1}
            step={0.05}
            value={config.wind}
            onChange={(e) => onChange({ wind: Number(e.target.value) })}
            className="atmos-slider w-full"
          />
        </label>

        <label className="flex flex-col gap-1">
          <div className="flex justify-between text-[11px]">
            <span className="text-zinc-300">{t(lang, 'speed')}</span>
            <span className="font-mono text-zinc-400">{config.speed.toFixed(1)}x</span>
          </div>
          <input
            type="range"
            min={0.5}
            max={1.8}
            step={0.1}
            value={config.speed}
            onChange={(e) => onChange({ speed: Number(e.target.value) })}
            className="atmos-slider w-full"
          />
        </label>

        <ToggleRow
          label={t(lang, 'taskbarEffect')}
          desc={t(lang, 'taskbarEffectDesc')}
          checked={config.taskbarAccumulation}
          onToggle={() => onChange({ taskbarAccumulation: !config.taskbarAccumulation })}
          icon={
            isSnow ? (
              <Snowflake className="h-3 w-3 text-sky-300" />
            ) : (
              <CloudRain className="h-3 w-3 text-sky-300" />
            )
          }
        />

        {isSnow && (
          <>
            <ToggleRow
              label={t(lang, 'topSnow')}
              desc={t(lang, 'topSnowDesc')}
              checked={config.topAccumulation}
              onToggle={() => onChange({ topAccumulation: !config.topAccumulation })}
              icon={<Snowflake className="h-3 w-3 text-sky-200" />}
            />
            <ToggleRow
              label={t(lang, 'cursorSweep')}
              desc={t(lang, 'cursorSweepDesc')}
              checked={config.cursorSweepSnow}
              onToggle={() => onChange({ cursorSweepSnow: !config.cursorSweepSnow })}
            />
            <div className="flex items-center justify-between border-t border-white/[0.06] pt-2">
              <span className="text-[11px] font-medium text-zinc-300">{t(lang, 'snowStyle')}</span>
              <div className="flex gap-1">
                {(
                  [
                    ['soft', 'snowSoft'],
                    ['flurry', 'snowFlurry'],
                    ['crystal', 'snowCrystal'],
                  ] as const
                ).map(([val, labelKey]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => onChange({ snowStyle: val })}
                    className={`rounded-md border px-2 py-1 text-[10px] font-medium transition ${
                      config.snowStyle === val
                        ? 'border-sky-400/50 bg-sky-500/20 text-sky-200'
                        : 'border-white/10 bg-white/[0.03] text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {t(lang, labelKey)}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {config.theme === 'rain' && (
          <>
            <div className="flex items-center justify-between border-t border-white/[0.06] pt-2">
              <span className="text-[11px] font-medium text-zinc-300">{t(lang, 'rainStyle')}</span>
              <div className="flex gap-1">
                {(
                  [
                    ['classic', 'rainClassic'],
                    ['matrix', 'rainMatrix'],
                  ] as const
                ).map(([val, labelKey]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => onChange({ rainStyle: val })}
                    className={`rounded-md border px-2 py-1 text-[10px] font-medium transition ${
                      config.rainStyle === val
                        ? val === 'matrix'
                          ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-300'
                          : 'border-sky-400/50 bg-sky-500/20 text-sky-200'
                        : 'border-white/10 bg-white/[0.03] text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {t(lang, labelKey)}
                  </button>
                ))}
              </div>
            </div>
            {config.rainStyle === 'matrix' && (
              <label className="flex flex-col gap-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-emerald-300/90">{t(lang, 'matrixOpacity')}</span>
                  <span className="font-mono text-zinc-400">
                    {Math.round(config.matrixOpacity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.15}
                  max={1.0}
                  step={0.05}
                  value={config.matrixOpacity}
                  onChange={(e) => onChange({ matrixOpacity: Number(e.target.value) })}
                  className="atmos-slider w-full"
                />
              </label>
            )}
            <ToggleRow
              label={t(lang, 'lightning')}
              desc={t(lang, 'lightningDesc')}
              checked={config.lightningFlash}
              onToggle={() => onChange({ lightningFlash: !config.lightningFlash })}
              icon={<CloudLightning className="h-3 w-3 text-sky-300" />}
            />
          </>
        )}

        {config.theme === 'christmas' && (
          <ToggleRow
            label={t(lang, 'fairyLights')}
            desc={t(lang, 'fairyLightsDesc')}
            checked={config.christmasLights}
            onToggle={() => onChange({ christmasLights: !config.christmasLights })}
            icon={<Sparkles className="h-3 w-3 text-amber-400" />}
          />
        )}

        <ToggleRow
          label={t(lang, 'cursorClear')}
          desc={t(lang, 'cursorClearDesc')}
          checked={config.cursorClearZone}
          onToggle={() => onChange({ cursorClearZone: !config.cursorClearZone })}
        />

        <div className="flex items-center justify-between border-t border-white/[0.06] pt-2">
          <span className="text-[11px] font-medium text-zinc-300">{t(lang, 'regionMode')}</span>
          <div className="flex gap-1">
            {(['fullscreen', 'edges'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => onChange({ regionMode: r })}
                className={`rounded-md border px-2 py-1 text-[10px] font-medium transition ${
                  config.regionMode === r
                    ? 'border-sky-400/50 bg-sky-500/20 text-sky-200'
                    : 'border-white/10 bg-white/[0.03] text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {t(lang, r)}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-white/[0.06] pt-2">
          <span className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-300">
            <Layers className="h-3 w-3 text-sky-400" />
            {t(lang, 'layerMode')}
          </span>
          <div className="flex gap-1">
            {(['above', 'behind'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => onChange({ layerMode: m })}
                className={`rounded-md border px-2 py-1 text-[10px] font-medium transition ${
                  config.layerMode === m
                    ? 'border-sky-400/50 bg-sky-500/20 text-sky-200'
                    : 'border-white/10 bg-white/[0.03] text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {t(lang, m)}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Live Local Weather Sync (Open-Meteo, free, no API key) */}
      <section className="flex flex-col gap-2 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-3">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
          <CloudSun className="h-3 w-3 text-amber-300" />
          {t(lang, 'liveWeather')}
        </div>
        <p className="text-[10px] text-zinc-500">{t(lang, 'liveWeatherDesc')}</p>
        <div className="flex gap-1.5">
          <input
            type="text"
            value={config.liveWeatherCity}
            onChange={(e) => onChange({ liveWeatherCity: e.target.value })}
            placeholder={t(lang, 'cityPlaceholder')}
            className="min-w-0 flex-1 rounded-lg border border-white/10 bg-black/30 px-2.5 py-1.5 text-[11px] text-zinc-100 placeholder-zinc-500 outline-none focus:border-sky-400/50"
          />
          <button
            type="button"
            disabled={weatherSyncing}
            onClick={() => onSyncWeather(config.liveWeatherCity)}
            className="shrink-0 rounded-lg border border-sky-400/40 bg-sky-500/20 px-3 py-1.5 text-[11px] font-semibold text-sky-200 transition hover:bg-sky-500/30 disabled:opacity-50"
          >
            {t(lang, weatherSyncing ? 'syncing' : 'syncNow')}
          </button>
        </div>
        {weatherInfo && (
          <div className="rounded-lg border border-white/[0.06] bg-black/20 px-2.5 py-1.5 text-[10.5px] text-zinc-300">
            <strong>{weatherInfo.city}</strong> · {weatherInfo.temperatureC.toFixed(1)}°C ·{' '}
            {weatherInfo.windKmh.toFixed(0)} km/h →{' '}
            <span className="text-sky-300">{weatherInfo.suggestedTheme}</span>
          </div>
        )}
      </section>

      {/* Per-Monitor Screen Selector + Hot-plug refresh */}
      <section className="flex flex-col gap-2 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-3">
        <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
          <span>
            {t(lang, 'screens')} ({monitors.length})
          </span>
          <button
            type="button"
            onClick={onRefreshScreens}
            className="flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-medium normal-case text-zinc-300 transition hover:border-sky-400/40 hover:text-sky-200"
          >
            <RefreshCw className="h-2.5 w-2.5" />
            {t(lang, 'refreshScreens')}
          </button>
        </div>
        <div className="flex flex-col gap-2">
          {monitors.map((m) => {
            const cur: ScreenOverride = config.perScreen?.[m.index] ?? {
              enabled: true,
              theme: 'default',
            };
            return (
              <div
                key={m.index}
                className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.06] bg-black/20 px-2.5 py-2"
              >
                <div className="min-w-0">
                  <div className="truncate text-[11px] font-medium text-zinc-200">
                    {m.index + 1}. {m.name}
                  </div>
                  <div className="text-[10px] text-zinc-500">
                    {m.width}×{m.height}
                  </div>
                </div>
                <select
                  value={cur.enabled ? cur.theme : 'off'}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === 'off') {
                      onScreenChange(m.index, { enabled: false, theme: cur.theme });
                    } else {
                      onScreenChange(m.index, {
                        enabled: true,
                        theme: val as ThemeId | 'default',
                      });
                    }
                  }}
                  className="shrink-0 rounded-md border border-white/10 bg-[#141a26] px-2 py-1 text-[10px] text-zinc-200 outline-none focus:border-sky-400/50"
                >
                  <option value="default">{t(lang, 'sameAsMain')}</option>
                  {THEMES.map((th) => (
                    <option key={th.id} value={th.id}>
                      {th.name[lang]}
                    </option>
                  ))}
                  <option value="off">{t(lang, 'screenOff')}</option>
                </select>
              </div>
            );
          })}
        </div>
      </section>

      {/* Global Toggle Hotkey */}
      <section className="flex items-center justify-between gap-2 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-3">
        <div>
          <div className="flex items-center gap-1.5 text-[11.5px] font-medium text-zinc-200">
            <Keyboard className="h-3.5 w-3.5 text-sky-400" />
            {t(lang, 'hotkey')}
          </div>
          <div className="text-[10px] text-zinc-500">{t(lang, 'hotkeyDesc')}</div>
        </div>
        <button
          type="button"
          onClick={() => setRecordingHotkey((r) => !r)}
          onKeyDown={recordingHotkey ? handleHotkeyKeyDown : undefined}
          onBlur={() => setRecordingHotkey(false)}
          className={`shrink-0 rounded-lg border px-2.5 py-1.5 font-mono text-[10.5px] font-semibold transition ${
            recordingHotkey
              ? 'border-amber-400/70 bg-amber-500/20 text-amber-200'
              : 'border-white/15 bg-black/30 text-sky-200 hover:border-sky-400/50'
          }`}
        >
          {recordingHotkey ? t(lang, 'hotkeyRecording') : formatShortcutLabel(config.toggleShortcut)}
        </button>
      </section>

      {/* Autostart (native desktop only) */}
      {native && (
        <section className="rounded-2xl border border-white/[0.08] bg-white/[0.03] px-3 pb-3 pt-1">
          <ToggleRow
            label={t(lang, 'autostart')}
            desc={t(lang, 'autostartDesc')}
            checked={autostart}
            onToggle={() => onToggleAutostart(!autostart)}
          />
        </section>
      )}

      <footer className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2 text-[10px] leading-snug text-zinc-400">
        {t(lang, native ? 'nativeNote' : 'webPreview')}
      </footer>
    </div>
  );
}
