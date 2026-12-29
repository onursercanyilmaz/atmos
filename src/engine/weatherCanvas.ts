import { AtmosConfig, ThemeId } from '../types';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
  rot: number;
  vrot: number;
  depth: number;
  color: string;
}

interface Splash {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
}

interface Trickle {
  x: number;
  y: number;
  vy: number;
  life: number;
  maxLife: number;
  length: number;
}

interface Bokeh {
  x: number;
  y: number;
  r: number;
  phase: number;
  speed: number;
  spriteIdx: number;
}

const AUTUMN_COLORS = ['#f97316', '#ea580c', '#dc2626', '#f59e0b', '#b45309'];
const SAKURA_COLORS = ['#fbcfe8', '#f9a8d4', '#f472b6', '#fce7f3'];
const MATRIX_GLYPHS = '0123456789ABCDEFアイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン';
const BOKEH_COLORS = [
  'rgba(251,191,36,0.18)',
  'rgba(245,158,11,0.14)',
  'rgba(239,68,68,0.11)',
  'rgba(52,211,153,0.1)',
];

export function targetParticleCount(theme: ThemeId, intensity: number): number {
  const clamped = Math.max(0.1, Math.min(1.5, intensity));
  const base: Record<ThemeId, number> = {
    rain: 120,
    snow: 95,
    christmas: 80,
    autumn: 34,
    sakura: 42,
    fireflies: 28,
  };
  return Math.max(8, Math.round(base[theme] * clamped));
}

export function clampSnowHeight(value: number, maxHeight = 22): number {
  return Math.max(0, Math.min(maxHeight, value));
}

function buildDriftMask(count: number, seedOffset: number): Float32Array {
  const mask = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const t = i / Math.max(1, count - 1);
    const wave =
      0.5 +
      0.32 * Math.sin(t * Math.PI * 5.2 + seedOffset) +
      0.24 * Math.cos(t * Math.PI * 11.7 + seedOffset * 1.7) +
      0.16 * Math.sin(t * Math.PI * 19.3 - seedOffset);
    mask[i] = Math.max(0, Math.min(1, (wave - 0.28) / 0.72));
  }
  return mask;
}

/** Pre-rendered offscreen sprite canvases eliminate per-frame gradient allocations. */
interface SpriteAtlas {
  softSnow: HTMLCanvasElement;
  crystalSnow: HTMLCanvasElement;
  firefly: HTMLCanvasElement;
  bokehs: HTMLCanvasElement[];
  matrixAtlas: HTMLCanvasElement | null;
  matrixCellW: number;
  matrixCellH: number;
}

function makeOffscreen(size: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  return c;
}

function createSpriteAtlas(): SpriteAtlas | null {
  if (typeof document === 'undefined') return null;

  const softSnow = makeOffscreen(32);
  const crystalSnow = makeOffscreen(40);
  const firefly = makeOffscreen(48);
  if (!softSnow || !crystalSnow || !firefly) return null;

  // Soft radial snowflake
  const sCtx = softSnow.getContext('2d');
  if (sCtx) {
    const g = sCtx.createRadialGradient(16, 16, 0, 16, 16, 15);
    g.addColorStop(0, 'rgba(255,255,255,0.96)');
    g.addColorStop(0.55, 'rgba(226,232,240,0.52)');
    g.addColorStop(1, 'rgba(226,232,240,0)');
    sCtx.fillStyle = g;
    sCtx.fillRect(0, 0, 32, 32);
  }

  // 6-pointed geometric crystal flake
  const cCtx = crystalSnow.getContext('2d');
  if (cCtx) {
    cCtx.translate(20, 20);
    cCtx.strokeStyle = '#f8fafc';
    cCtx.lineWidth = 2.2;
    cCtx.lineCap = 'round';
    cCtx.beginPath();
    const r = 15;
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const cos = Math.cos(a);
      const sin = Math.sin(a);
      cCtx.moveTo(0, 0);
      cCtx.lineTo(cos * r, sin * r);
      const bx = cos * r * 0.58;
      const by = sin * r * 0.58;
      const bl = r * 0.34;
      cCtx.moveTo(bx, by);
      cCtx.lineTo(bx + Math.cos(a + 0.65) * bl, by + Math.sin(a + 0.65) * bl);
      cCtx.moveTo(bx, by);
      cCtx.lineTo(bx + Math.cos(a - 0.65) * bl, by + Math.sin(a - 0.65) * bl);
    }
    cCtx.stroke();
  }

  // Firefly warm glow
  const fCtx = firefly.getContext('2d');
  if (fCtx) {
    const g = fCtx.createRadialGradient(24, 24, 0, 24, 24, 22);
    g.addColorStop(0, 'rgba(217,249,157,0.98)');
    g.addColorStop(0.32, 'rgba(163,230,53,0.38)');
    g.addColorStop(1, 'rgba(163,230,53,0)');
    fCtx.fillStyle = g;
    fCtx.fillRect(0, 0, 48, 48);
  }

  const bokehs: HTMLCanvasElement[] = [];
  for (const color of BOKEH_COLORS) {
    const b = makeOffscreen(128);
    if (!b) continue;
    const bCtx = b.getContext('2d');
    if (bCtx) {
      bCtx.fillStyle = color;
      bCtx.beginPath();
      bCtx.arc(64, 64, 58, 0, Math.PI * 2);
      bCtx.fill();
    }
    bokehs.push(b);
  }

  // Pre-rendered Matrix glyph sprite sheet (3 rows: head, mid, tail)
  // Eliminates 1,000+ slow CPU fillText() calls per frame on Windows WebView2!
  const matrixCellW = 14;
  const matrixCellH = 16;
  const matrixAtlas = makeOffscreen(MATRIX_GLYPHS.length * matrixCellW);
  if (matrixAtlas) {
    matrixAtlas.height = matrixCellH * 3;
    const mCtx = matrixAtlas.getContext('2d');
    if (mCtx) {
      mCtx.font = '700 13px Consolas, "Courier New", monospace';
      mCtx.textAlign = 'center';
      mCtx.textBaseline = 'middle';
      const rowColors = ['#dcfce7', '#4ade80', '#16a34a'];
      for (let r = 0; r < 3; r++) {
        mCtx.fillStyle = rowColors[r];
        for (let g = 0; g < MATRIX_GLYPHS.length; g++) {
          mCtx.fillText(
            MATRIX_GLYPHS[g],
            g * matrixCellW + matrixCellW * 0.5,
            r * matrixCellH + matrixCellH * 0.5 + 0.5
          );
        }
      }
    }
  }

  return { softSnow, crystalSnow, firefly, bokehs, matrixAtlas, matrixCellW, matrixCellH };
}

export class WeatherEngine {
  private width = 1280;
  private height = 720;
  private taskbarHeight = 48;
  private particles: Particle[] = [];
  private splashes: Splash[] = [];
  private trickles: Trickle[] = [];
  private bokehs: Bokeh[] = [];
  private snowBins: Float32Array = new Float32Array(0);
  private topSnowBins: Float32Array = new Float32Array(0);
  private bottomDriftMask: Float32Array = new Float32Array(0);
  private topDriftMask: Float32Array = new Float32Array(0);
  private spriteAtlas: SpriteAtlas | null = null;
  private time = 0;
  private lastTheme: ThemeId = 'rain';
  private pointerX = -9999;
  private pointerY = -9999;
  private flashAlpha = 0;
  private nextFlashIn = 6.5;

  constructor(width = 1280, height = 720, taskbarHeight = 48) {
    this.spriteAtlas = createSpriteAtlas();
    this.resize(width, height, taskbarHeight);
    this.seedBokeh();
  }

  private get groundY(): number {
    return Math.max(40, this.height - this.taskbarHeight);
  }

  private buildDriftCheck(count: number): void {
    this.snowBins = new Float32Array(count);
    this.topSnowBins = new Float32Array(count);
    this.bottomDriftMask = buildDriftMask(count, 0.9);
    this.topDriftMask = buildDriftMask(count, 3.4);
  }

  resize(width: number, height: number, taskbarHeight = 48): void {
    this.width = Math.max(100, width);
    this.height = Math.max(100, height);
    this.taskbarHeight = Math.max(0, taskbarHeight);
    const binCount = Math.max(48, Math.min(200, Math.floor(this.width / 10)));
    if (this.snowBins.length !== binCount || this.bottomDriftMask.length !== binCount) {
      this.buildDriftCheck(binCount);
    }
    this.seedBokeh();
  }

  setPointer(x: number, y: number): void {
    this.pointerX = x;
    this.pointerY = y;
  }

  clearSnow(): void {
    this.snowBins.fill(0);
    this.topSnowBins.fill(0);
    this.splashes.length = 0;
    this.trickles.length = 0;
  }

  private seedBokeh(): void {
    this.bokehs = Array.from({ length: 14 }, (_, i) => ({
      x: Math.random() * this.width,
      y: Math.random() * this.height,
      r: 36 + Math.random() * 64,
      phase: Math.random() * Math.PI * 2,
      speed: 0.4 + Math.random() * 0.65,
      spriteIdx: i % BOKEH_COLORS.length,
    }));
  }

  /** Mutates a particle in-place (zero GC allocations during steady-state animation). */
  private resetParticle(p: Particle, theme: ThemeId, spawnTop: boolean, cfg?: AtmosConfig): Particle {
    const depth = 0.45 + Math.random() * 0.85;
    p.x = Math.random() * (this.width + 160) - 80;
    p.y = spawnTop ? -20 - Math.random() * 50 : Math.random() * this.groundY;
    p.depth = depth;
    p.phase = Math.random() * Math.PI * 2;
    p.rot = Math.random() * Math.PI * 2;

    if (theme === 'rain') {
      p.vx = 0;
      p.vy = 520 * depth;
      p.size = 13 + depth * 12;
      p.alpha = 0.25 + depth * 0.45;
      p.vrot = 0;
      p.color = '#bae6fd';
    } else if (theme === 'snow' || theme === 'christmas') {
      const style = cfg?.snowStyle ?? 'soft';
      const isFlurry = style === 'flurry';
      const isCrystal = style === 'crystal';
      p.vx = 0;
      p.vy = isFlurry ? 64 + depth * 86 : isCrystal ? 26 + depth * 36 : 32 + depth * 46;
      p.size = isCrystal ? 5 + depth * 5 : isFlurry ? 1.6 + depth * 2.4 : 3.2 + depth * 4.8;
      p.alpha = isCrystal ? 0.55 + depth * 0.4 : 0.4 + depth * 0.52;
      p.vrot = (Math.random() * 2 - 1) * (isCrystal ? 1.1 : 0.35);
      p.color = '#f8fafc';
    } else if (theme === 'autumn') {
      p.vx = 0;
      p.vy = 42 + depth * 45;
      p.size = 7 + depth * 6;
      p.alpha = 0.78 + Math.random() * 0.2;
      p.vrot = (Math.random() * 2 - 1) * 2.2;
      p.color = AUTUMN_COLORS[Math.floor(Math.random() * AUTUMN_COLORS.length)];
    } else if (theme === 'sakura') {
      p.vx = 0;
      p.vy = 28 + depth * 34;
      p.size = 5 + depth * 4.5;
      p.alpha = 0.65 + Math.random() * 0.3;
      p.vrot = (Math.random() * 2 - 1) * 1.8;
      p.color = SAKURA_COLORS[Math.floor(Math.random() * SAKURA_COLORS.length)];
    } else {
      p.x = Math.random() * this.width;
      p.y = Math.random() * this.groundY;
      p.vx = (Math.random() * 2 - 1) * 18;
      p.vy = (Math.random() * 2 - 1) * 14;
      p.size = 2.6 + Math.random() * 2.6;
      p.alpha = 0.55;
      p.vrot = 0;
      p.color = '#bef264';
    }
    return p;
  }

  private createParticle(theme: ThemeId, spawnTop: boolean, cfg?: AtmosConfig): Particle {
    const p: Particle = {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 2,
      alpha: 1,
      phase: 0,
      rot: 0,
      vrot: 0,
      depth: 1,
      color: '#fff',
    };
    return this.resetParticle(p, theme, spawnTop, cfg);
  }

  private depositSnow(bins: Float32Array, mask: Float32Array, x: number, amount: number, maxCap: number): void {
    const idx = Math.floor((x / this.width) * bins.length);
    if (idx < 0 || idx >= bins.length) return;
    const cap = maxCap * mask[idx];
    if (cap <= 0.5) return;
    bins[idx] = clampSnowHeight(bins[idx] + amount * mask[idx], cap);
  }

  private spawnRainSplash(x: number, y: number): void {
    if (this.splashes.length < 48) {
      const count = Math.random() > 0.5 ? 2 : 1;
      for (let i = 0; i < count; i++) {
        this.splashes.push({
          x,
          y,
          vx: (Math.random() * 2 - 1) * 56,
          vy: -(28 + Math.random() * 48),
          life: 0,
          maxLife: 0.22 + Math.random() * 0.14,
          size: 1.4 + Math.random() * 1.2,
        });
      }
    }
    if (this.taskbarHeight > 8 && Math.random() < 0.06 && this.trickles.length < 24) {
      this.trickles.push({
        x,
        y,
        vy: 18 + Math.random() * 28,
        life: 0,
        maxLife: 0.75 + Math.random() * 0.75,
        length: 6 + Math.random() * 9,
      });
    }
  }

  step(dtRaw: number, cfg: AtmosConfig): void {
    const dt = Math.min(0.05, Math.max(0.001, dtRaw));
    this.time += dt;

    if (cfg.theme !== this.lastTheme) {
      this.lastTheme = cfg.theme;
      this.particles.length = 0;
      this.splashes.length = 0;
      this.trickles.length = 0;
      if (cfg.theme !== 'snow' && cfg.theme !== 'christmas') {
        this.snowBins.fill(0);
        this.topSnowBins.fill(0);
      }
    }

    const desiredBase = targetParticleCount(cfg.theme, cfg.intensity);
    const isMatrix = cfg.theme === 'rain' && cfg.rainStyle === 'matrix';
    const desired = isMatrix
      ? Math.max(
          20,
          Math.min(
            95,
            Math.round((this.width / 26) * Math.max(0.25, cfg.intensity))
          )
        )
      : cfg.snowStyle === 'flurry' && (cfg.theme === 'snow' || cfg.theme === 'christmas')
      ? Math.round(desiredBase * 1.35)
      : desiredBase;

    while (this.particles.length < desired) {
      this.particles.push(this.createParticle(cfg.theme, this.particles.length > 20, cfg));
    }
    if (this.particles.length > desired) {
      this.particles.length = desired;
    }

    const gY = this.groundY;
    const windPx = cfg.wind * 135;
    const isSnow = cfg.theme === 'snow' || cfg.theme === 'christmas';

    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];

      if (cfg.theme === 'rain') {
        if (isMatrix) {
          // Subtle readable digital rain speed + optional slight wind drift
          p.vx = windPx * 0.14;
          p.x += p.vx * dt * cfg.speed;
          p.y += p.vy * 0.42 * dt * cfg.speed;
          p.phase += dt * (4 + p.depth * 3); // drives glyph flicker

          if (p.y - p.size * 11 >= gY) {
            if (cfg.taskbarAccumulation) {
              this.spawnRainSplash(p.x, gY);
            }
            this.resetParticle(p, 'rain', true, cfg);
            continue;
          }
        } else {
          p.vx = windPx * 0.72;
          p.x += p.vx * dt * cfg.speed;
          p.y += p.vy * dt * cfg.speed;

          if (p.y >= gY) {
            if (cfg.taskbarAccumulation) {
              this.spawnRainSplash(p.x, gY);
            }
            this.resetParticle(p, 'rain', true, cfg);
            continue;
          }
        }
      } else if (isSnow) {
        const flurryBoost = cfg.snowStyle === 'flurry' ? 1.5 : 1;
        const wobble = Math.sin(this.time * 1.4 * flurryBoost + p.phase) * 24;
        p.vx = (windPx * 0.52 * flurryBoost + wobble) * p.depth;
        p.x += p.vx * dt * cfg.speed;
        p.y += p.vy * dt * cfg.speed;
        p.rot += p.vrot * dt;

        // Gentle physical scatter away from cursor
        const dx = p.x - this.pointerX;
        const dy = p.y - this.pointerY;
        const distSq = dx * dx + dy * dy;
        if (distSq < 11000 && distSq > 1) {
          const dist = Math.sqrt(distSq);
          p.x += (dx / dist) * (1 - dist / 105) * 145 * dt;
        }

        if (p.y >= gY) {
          if (cfg.taskbarAccumulation) {
            this.depositSnow(this.snowBins, this.bottomDriftMask, p.x, 0.5 * p.depth, 20);
          }
          this.resetParticle(p, cfg.theme, true, cfg);
          continue;
        }
      } else if (cfg.theme === 'autumn' || cfg.theme === 'sakura') {
        const sway = Math.sin(this.time * 1.8 + p.phase) * 44;
        p.x += (windPx * 0.55 + sway) * p.depth * dt * cfg.speed;
        p.y += p.vy * dt * cfg.speed;
        p.rot += p.vrot * dt;

        if (p.y >= gY + 14) {
          this.resetParticle(p, cfg.theme, true, cfg);
          continue;
        }
      } else {
        p.x += (p.vx + Math.sin(this.time * 0.8 + p.phase) * 14 + windPx * 0.12) * dt * cfg.speed;
        p.y += (p.vy + Math.cos(this.time * 0.65 + p.phase) * 10) * dt * cfg.speed;
        p.alpha = 0.25 + 0.65 * (0.5 + 0.5 * Math.sin(this.time * 2.2 + p.phase));

        if (p.y < 10) p.vy = Math.abs(p.vy);
        if (p.y > gY - 8) p.vy = -Math.abs(p.vy);
      }

      if (p.x < -90) p.x = this.width + 70;
      if (p.x > this.width + 90) p.x = -70;
    }

    // Top localized snowdrifts
    if (isSnow && cfg.topAccumulation) {
      const rate = 1.2 * Math.max(0.3, cfg.intensity) * dt;
      for (let i = 0; i < this.topSnowBins.length; i++) {
        const target = 13 * this.topDriftMask[i];
        if (this.topSnowBins[i] < target) {
          this.topSnowBins[i] = Math.min(target, this.topSnowBins[i] + rate * (0.5 + this.topDriftMask[i]));
        }
      }
    } else {
      for (let i = 0; i < this.topSnowBins.length; i++) {
        if (this.topSnowBins[i] > 0) this.topSnowBins[i] = Math.max(0, this.topSnowBins[i] - 3.5 * dt);
      }
    }

    // Bottom taskbar localized snowdrifts
    if (isSnow && cfg.taskbarAccumulation) {
      const botRate = 1.15 * Math.max(0.3, cfg.intensity) * dt;
      for (let i = 0; i < this.snowBins.length; i++) {
        const target = 17 * this.bottomDriftMask[i];
        if (this.snowBins[i] < target) {
          this.snowBins[i] = Math.min(target, this.snowBins[i] + botRate * (0.45 + this.bottomDriftMask[i]));
        }
      }
    } else {
      for (let i = 0; i < this.snowBins.length; i++) {
        if (this.snowBins[i] > 0) this.snowBins[i] = Math.max(0, this.snowBins[i] - 2.6 * dt);
      }
    }

    if (isSnow && this.snowBins.length > 2) {
      for (let i = 1; i < this.snowBins.length - 1; i++) {
        this.snowBins[i] =
          this.snowBins[i] * 0.96 + (this.snowBins[i - 1] + this.snowBins[i + 1]) * 0.02;
      }
    }

    // Occasional soft lightning flash in Rain mode
    if (cfg.theme === 'rain' && cfg.lightningFlash) {
      this.nextFlashIn -= dt;
      if (this.nextFlashIn <= 0) {
        this.flashAlpha = 0.22 + Math.random() * 0.14;
        this.nextFlashIn = 7 + Math.random() * 11;
      }
      if (this.flashAlpha > 0) {
        this.flashAlpha = Math.max(0, this.flashAlpha - dt * 1.1);
      }
    } else {
      this.flashAlpha = 0;
    }

    // Interactive mouse snow-sweeping on top & bottom snow banks
    if (isSnow && cfg.cursorSweepSnow && this.pointerX > -500) {
      const sweepRadius = 56;
      const gY = this.groundY;
      if (Math.abs(this.pointerY - gY) < sweepRadius && this.snowBins.length > 0) {
        const centerIdx = Math.floor((this.pointerX / this.width) * this.snowBins.length);
        const span = Math.max(2, Math.round(sweepRadius / (this.width / this.snowBins.length)));
        for (let d = -span; d <= span; d++) {
          const idx = centerIdx + d;
          if (idx >= 0 && idx < this.snowBins.length) {
            const factor = 1 - Math.abs(d) / (span + 1);
            this.snowBins[idx] = Math.max(0, this.snowBins[idx] - 18 * factor * dt);
          }
        }
      }
      if (this.pointerY < sweepRadius && this.topSnowBins.length > 0) {
        const centerIdx = Math.floor((this.pointerX / this.width) * this.topSnowBins.length);
        const span = Math.max(2, Math.round(sweepRadius / (this.width / this.topSnowBins.length)));
        for (let d = -span; d <= span; d++) {
          const idx = centerIdx + d;
          if (idx >= 0 && idx < this.topSnowBins.length) {
            const factor = 1 - Math.abs(d) / (span + 1);
            this.topSnowBins[idx] = Math.max(0, this.topSnowBins[idx] - 18 * factor * dt);
          }
        }
      }
    }

    // Update rain splashes
    for (let i = this.splashes.length - 1; i >= 0; i--) {
      const s = this.splashes[i];
      s.life += dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 260 * dt;
      if (s.life >= s.maxLife) this.splashes.splice(i, 1);
    }

    // Update taskbar water trickles
    for (let i = this.trickles.length - 1; i >= 0; i--) {
      const tr = this.trickles[i];
      tr.life += dt;
      tr.y += tr.vy * dt;
      if (tr.life >= tr.maxLife || tr.y > this.height) {
        this.trickles.splice(i, 1);
      }
    }
  }

  private renderSnowBank(
    ctx: CanvasRenderingContext2D,
    bins: Float32Array,
    edgeY: number,
    downward: boolean
  ): void {
    let hasSnow = false;
    for (let i = 0; i < bins.length; i++) {
      if (bins[i] > 0.25) {
        hasSnow = true;
        break;
      }
    }
    if (!hasSnow) return;

    const stepX = this.width / (bins.length - 1);
    ctx.fillStyle = downward ? 'rgba(241, 245, 249, 0.88)' : 'rgba(248, 250, 252, 0.92)';
    const baseOffset = downward ? 0 : 1; // Keep bottom snow flush with taskbar top edge (no heavy bleed)
    ctx.beginPath();
    ctx.moveTo(0, edgeY + baseOffset);
    // Smooth quadratic curve through snow bins (eliminates jagged spikes)
    for (let i = 0; i < bins.length; i++) {
      const x = i * stepX;
      const y = downward ? edgeY + bins[i] : edgeY - Math.max(0, bins[i]);
      if (i === 0) {
        ctx.lineTo(x, y);
      } else {
        const px = (i - 1) * stepX;
        const py = downward ? edgeY + bins[i - 1] : edgeY - Math.max(0, bins[i - 1]);
        const midX = (px + x) * 0.5;
        const midY = (py + y) * 0.5;
        ctx.quadraticCurveTo(px, py, midX, midY);
      }
    }
    const lastY = downward
      ? edgeY + bins[bins.length - 1]
      : edgeY - Math.max(0, bins[bins.length - 1]);
    ctx.lineTo(this.width, lastY);
    ctx.lineTo(this.width, edgeY + baseOffset);
    ctx.closePath();
    ctx.fill();

    // Subtle, clean corner snow lip (max 6px down — never covers taskbar icons!)
    if (!downward) {
      const capW = Math.min(96, Math.round(this.width * 0.065));
      const leftH = Math.min(12, (bins[0] + (bins[1] ?? bins[0])) * 0.55);
      const rightH = Math.min(12, (bins[bins.length - 1] + (bins[bins.length - 2] ?? bins[bins.length - 1])) * 0.55);
      const leftLip = Math.min(6, leftH * 0.5);
      const rightLip = Math.min(6, rightH * 0.5);

      if (leftH > 1.5) {
        ctx.beginPath();
        ctx.moveTo(0, edgeY - leftH);
        ctx.quadraticCurveTo(capW * 0.4, edgeY - leftH * 0.4, capW, edgeY + 1);
        ctx.quadraticCurveTo(capW * 0.45, edgeY + leftLip, 0, edgeY + leftLip);
        ctx.closePath();
        ctx.fill();
      }

      if (rightH > 1.5) {
        ctx.beginPath();
        ctx.moveTo(this.width, edgeY - rightH);
        ctx.quadraticCurveTo(this.width - capW * 0.4, edgeY - rightH * 0.4, this.width - capW, edgeY + 1);
        ctx.quadraticCurveTo(this.width - capW * 0.45, edgeY + rightLip, this.width, edgeY + rightLip);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  /** Fast per-particle alpha fade near cursor (no costly destination-out full-screen readback). */
  private cursorFade(x: number, y: number, enabled: boolean): number {
    if (!enabled || this.pointerX < -500) return 1;
    const dx = x - this.pointerX;
    const dy = y - this.pointerY;
    const dSq = dx * dx + dy * dy;
    const clearSq = 13225; // 115 * 115
    if (dSq >= clearSq) return 1;
    return 0.14 + 0.86 * (dSq / clearSq);
  }

  render(ctx: CanvasRenderingContext2D, cfg: AtmosConfig): void {
    ctx.clearRect(0, 0, this.width, this.height);
    if (!cfg.enabled) return;

    const gY = this.groundY;
    const edgesOnly = cfg.regionMode === 'edges';
    const topBandH = Math.min(110, Math.round(this.height * 0.16));
    const botBandY = Math.max(topBandH + 20, gY - Math.min(130, Math.round(this.height * 0.18)));

    if (edgesOnly) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, this.width, topBandH);
      ctx.rect(0, botBandY, this.width, this.height - botBandY);
      ctx.clip();
    }

    // Pre-rendered bokeh sprites for Christmas
    if (cfg.theme === 'christmas' && this.spriteAtlas && this.spriteAtlas.bokehs.length > 0) {
      for (let i = 0; i < this.bokehs.length; i++) {
        const b = this.bokehs[i];
        const sp = this.spriteAtlas.bokehs[b.spriteIdx % this.spriteAtlas.bokehs.length];
        ctx.globalAlpha = 0.72 + 0.28 * Math.sin(this.time * b.speed + b.phase);
        const d = b.r * 2;
        ctx.drawImage(sp, b.x - b.r, b.y - b.r, d, d);
      }
      ctx.globalAlpha = 1;
    }

    // Soft lightning flash overlay
    if (this.flashAlpha > 0.005) {
      ctx.globalAlpha = this.flashAlpha;
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(0, 0, this.width, this.height);
      ctx.globalAlpha = 1;
    }

    // Warm fairy-light LED string along top edge of taskbar in Cozy Christmas mode
    if (cfg.theme === 'christmas' && cfg.christmasLights) {
      const bulbSpacing = 44;
      const bulbColors = ['#fbbf24', '#ef4444', '#34d399', '#f59e0b'];
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let x = 0; x <= this.width; x += 22) {
        const sag = Math.sin((x % bulbSpacing) / bulbSpacing * Math.PI) * 5;
        const y = gY + 2 + sag;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      let idx = 0;
      for (let x = 22; x < this.width; x += bulbSpacing) {
        const twinkle = 0.6 + 0.4 * Math.sin(this.time * 2.6 + idx * 1.3);
        const col = bulbColors[idx % bulbColors.length];
        ctx.globalAlpha = twinkle * 0.45;
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(x, gY + 6, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = Math.min(1, twinkle + 0.15);
        ctx.beginPath();
        ctx.arc(x, gY + 6, 2.7, 0, Math.PI * 2);
        ctx.fill();
        idx++;
      }
      ctx.globalAlpha = 1;
    }

    // Top & bottom localized snowdrifts
    this.renderSnowBank(ctx, this.topSnowBins, 0, true);
    this.renderSnowBank(ctx, this.snowBins, gY, false);

    // Particles (batched styles, sprite blitting, minimal save/restore)
    if (cfg.theme === 'rain') {
      if (cfg.rainStyle === 'matrix') {
        const opacity = Math.max(0.15, Math.min(1.0, cfg.matrixOpacity ?? 0.55));
        const step = 15;
        const trailLen = 10;
        const gLen = MATRIX_GLYPHS.length;
        const atlas = this.spriteAtlas?.matrixAtlas ?? null;
        const cw = this.spriteAtlas?.matrixCellW ?? 14;
        const ch = this.spriteAtlas?.matrixCellH ?? 16;

        if (atlas) {
          // Ultra-fast GPU sprite blitting (~10x faster than fillText on WebView2)
          for (let i = 0; i < this.particles.length; i++) {
            const p = this.particles[i];
            const fade = this.cursorFade(p.x, p.y, cfg.cursorClearZone) * opacity;
            const headIdx = Math.floor(p.phase);
            const dx = Math.round(p.x - cw * 0.5);
            for (let k = 0; k < trailLen; k++) {
              const gy = p.y - k * step;
              if (gy < -ch || gy > gY - 2) continue;
              if (edgesOnly && gy > topBandH && gy < botBandY) continue;
              const g = ((headIdx + k * 7 + i * 13) & 0x7fffffff) % gLen;
              const row = k === 0 ? 0 : k <= 3 ? 1 : 2;
              const t = 1 - k / trailLen;
              ctx.globalAlpha = k === 0 ? Math.min(1, 0.95 * fade) : Math.min(1, t * 0.72 * fade);
              ctx.drawImage(atlas, g * cw, row * ch, cw, ch, dx, gy | 0, cw, ch);
            }
          }
        } else {
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          ctx.font = '600 13px Consolas, "Courier New", monospace';
          for (let i = 0; i < this.particles.length; i++) {
            const p = this.particles[i];
            const fade = this.cursorFade(p.x, p.y, cfg.cursorClearZone) * opacity;
            const headIdx = Math.floor(p.phase);
            for (let k = 0; k < trailLen; k++) {
              const gy = p.y - k * step;
              if (gy < -16 || gy > gY - 2) continue;
              if (edgesOnly && gy > topBandH && gy < botBandY) continue;
              const g = ((headIdx + k * 7 + i * 13) & 0x7fffffff) % gLen;
              ctx.fillStyle = k === 0 ? '#dcfce7' : k <= 3 ? '#4ade80' : '#16a34a';
              ctx.globalAlpha = Math.min(1, (k === 0 ? 0.95 : (1 - k / trailLen) * 0.72) * fade);
              ctx.fillText(MATRIX_GLYPHS[g], p.x, gy);
            }
          }
        }
      } else {
        // Batched Classic Rain: 3 stroke() calls total instead of 150+!
        const slant = cfg.wind * 0.28;
        ctx.strokeStyle = '#bae6fd';
        ctx.lineCap = 'round';
        const buckets: Array<{ alpha: number; width: number; minD: number; maxD: number }> = [
          { alpha: 0.30, width: 1.0, minD: 0, maxD: 0.75 },
          { alpha: 0.50, width: 1.3, minD: 0.75, maxD: 1.05 },
          { alpha: 0.68, width: 1.6, minD: 1.05, maxD: 9.0 },
        ];
        for (let b = 0; b < buckets.length; b++) {
          const bk = buckets[b];
          ctx.globalAlpha = bk.alpha;
          ctx.lineWidth = bk.width;
          ctx.beginPath();
          for (let i = 0; i < this.particles.length; i++) {
            const p = this.particles[i];
            if (p.depth < bk.minD || p.depth >= bk.maxD) continue;
            if (edgesOnly && p.y > topBandH && p.y < botBandY) continue;
            if (cfg.cursorClearZone && this.cursorFade(p.x, p.y, true) < 0.35) continue;
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p.x - p.size * slant, p.y - p.size);
          }
          ctx.stroke();
        }
      }
    } else if (cfg.theme === 'snow' || cfg.theme === 'christmas') {
      if (cfg.snowStyle === 'soft' && this.spriteAtlas) {
        const sp = this.spriteAtlas.softSnow;
        for (let i = 0; i < this.particles.length; i++) {
          const p = this.particles[i];
          if (edgesOnly && p.y > topBandH && p.y < botBandY) continue;
          ctx.globalAlpha = p.alpha * this.cursorFade(p.x, p.y, cfg.cursorClearZone);
          const d = p.size * 2.8;
          ctx.drawImage(sp, p.x - d * 0.5, p.y - d * 0.5, d, d);
        }
      } else if (cfg.snowStyle === 'crystal' && this.spriteAtlas) {
        const sp = this.spriteAtlas.crystalSnow;
        for (let i = 0; i < this.particles.length; i++) {
          const p = this.particles[i];
          if (edgesOnly && p.y > topBandH && p.y < botBandY) continue;
          const d = p.size * 2.4;
          ctx.save();
          ctx.globalAlpha = p.alpha * this.cursorFade(p.x, p.y, cfg.cursorClearZone);
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.drawImage(sp, -d * 0.5, -d * 0.5, d, d);
          ctx.restore();
        }
      } else {
        ctx.fillStyle = '#f8fafc';
        for (let i = 0; i < this.particles.length; i++) {
          const p = this.particles[i];
          if (edgesOnly && p.y > topBandH && p.y < botBandY) continue;
          ctx.globalAlpha = p.alpha * this.cursorFade(p.x, p.y, cfg.cursorClearZone);
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (cfg.theme === 'autumn' || cfg.theme === 'sakura') {
      const ratio = cfg.theme === 'sakura' ? 0.52 : 0.45;
      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        if (edgesOnly && p.y > topBandH && p.y < botBandY) continue;
        ctx.save();
        ctx.globalAlpha = p.alpha * this.cursorFade(p.x, p.y, cfg.cursorClearZone);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size * ratio, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else if (this.spriteAtlas) {
      const sp = this.spriteAtlas.firefly;
      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        if (edgesOnly && p.y > topBandH && p.y < botBandY) continue;
        ctx.globalAlpha = p.alpha * this.cursorFade(p.x, p.y, cfg.cursorClearZone);
        const d = p.size * 7.5;
        ctx.drawImage(sp, p.x - d * 0.5, p.y - d * 0.5, d, d);
      }
    }

    // Rain splash droplets on taskbar edge (emerald tint in Matrix mode)
    if (this.splashes.length > 0) {
      ctx.fillStyle = cfg.theme === 'rain' && cfg.rainStyle === 'matrix' ? '#4ade80' : '#e0f2fe';
      for (let i = 0; i < this.splashes.length; i++) {
        const s = this.splashes[i];
        ctx.globalAlpha = (1 - s.life / s.maxLife) * 0.65;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Water trickles sliding down the taskbar
    if (this.trickles.length > 0) {
      ctx.strokeStyle = cfg.theme === 'rain' && cfg.rainStyle === 'matrix' ? '#22c55e' : '#bae6fd';
      ctx.lineWidth = 1.5;
      ctx.lineCap = 'round';
      for (let i = 0; i < this.trickles.length; i++) {
        const tr = this.trickles[i];
        ctx.globalAlpha = (1 - tr.life / tr.maxLife) * 0.45;
        ctx.beginPath();
        ctx.moveTo(tr.x, tr.y);
        ctx.lineTo(tr.x, Math.min(this.height, tr.y + tr.length));
        ctx.stroke();
      }
    }

    ctx.globalAlpha = 1;
    if (edgesOnly) ctx.restore();
  }
}
