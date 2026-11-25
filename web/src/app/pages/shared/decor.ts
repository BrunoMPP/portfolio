import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/**
 * SVG filters shared by every hand-drawn element. Rendered once in the app shell.
 * "sketchy" displaces strokes with noise so lines look drawn with a pen, not by a machine.
 */
@Component({
  selector: 'app-sketch-filters',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg width="0" height="0" aria-hidden="true" focusable="false" style="position: absolute">
      <defs>
        <filter id="sketchy" x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="2" seed="7" result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="2.2" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </defs>
    </svg>
  `
})
export class SketchFilters {}

/** Small planet-with-ring logo. */
@Component({
  selector: 'app-brand-mark',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg viewBox="0 0 40 40" width="34" height="34" aria-hidden="true">
      <g filter="url(#sketchy)">
        <circle cx="20" cy="20" r="9" class="planet" />
        <ellipse cx="20" cy="20" rx="17" ry="6" transform="rotate(-20 20 20)" class="ring" />
      </g>
      <path d="M33 5 l1.2 3 3 1.2 -3 1.2 -1.2 3 -1.2 -3 -3 -1.2 3 -1.2z" class="star" />
    </svg>
  `,
  styles: `
    :host { display: inline-flex; }
    .planet { fill: var(--accent); }
    .ring { fill: none; stroke: var(--text); stroke-width: 2; }
    .star { fill: var(--star); }
  `
})
export class BrandMark {}

/** Four-point sparkle star, inline with text. */
@Component({
  selector: 'app-star',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true"><path d="M10 0 l2.4 7.6 7.6 2.4 -7.6 2.4 -2.4 7.6 -2.4 -7.6 -7.6 -2.4 7.6 -2.4z" /></svg>`,
  styles: `:host { display: inline-flex; vertical-align: -1px; } path { fill: var(--star); }`
})
export class Star {}

/**
 * The author's photo on an orbit, with a small planet going around it.
 * Without a photo it draws a moon with the initials, so the layout never looks broken.
 */
@Component({
  selector: 'app-orbit-portrait',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="frame">
      <svg class="sky" viewBox="0 0 360 360" aria-hidden="true">
        <g filter="url(#sketchy)">
          <circle cx="180" cy="180" r="164" class="orbit faint" />
          <ellipse cx="180" cy="180" rx="176" ry="62" transform="rotate(-18 180 180)" class="orbit accent" />
        </g>
        <g class="spin">
          <circle cx="180" cy="16" r="7" class="planet" />
        </g>
        <path class="twinkle t1" d="M44 62 l2.4 7.6 7.6 2.4 -7.6 2.4 -2.4 7.6 -2.4 -7.6 -7.6 -2.4 7.6 -2.4z" />
        <path class="twinkle t2" d="M318 70 l1.6 5 5 1.6 -5 1.6 -1.6 5 -1.6 -5 -5 -1.6 5 -1.6z" />
        <path class="twinkle t3" d="M30 214 l2 6.4 6.4 2 -6.4 2 -2 6.4 -2 -6.4 -6.4 -2 6.4 -2z" />
        <circle cx="70" cy="290" r="2" class="dot" />
        <circle cx="250" cy="34" r="1.6" class="dot" />
      </svg>

      @if (photo()) {
        <img class="photo" [src]="photo()" [alt]="alt()" width="220" height="220" />
      } @else {
        <svg class="photo moon" viewBox="0 0 220 220" role="img" [attr.aria-label]="alt()">
          <g filter="url(#sketchy)">
            <circle cx="110" cy="110" r="104" class="moon-body" />
            <circle cx="70" cy="74" r="16" class="crater" />
            <circle cx="150" cy="140" r="22" class="crater" />
            <circle cx="132" cy="62" r="8" class="crater" />
            <circle cx="72" cy="156" r="10" class="crater" />
          </g>
          <text x="110" y="128" class="initials">{{ initials() }}</text>
        </svg>
      }

      @if (note()) {
        <span class="note">{{ note() }}
          <svg viewBox="0 0 60 40" width="46" height="30" aria-hidden="true"><path d="M56 30 C 40 32, 18 26, 8 8 M8 8 l1 10 M8 8 l9 4" /></svg>
        </span>
      }
    </div>
  `,
  styles: `
    :host { display: block; }
    .frame { position: relative; width: min(100%, 380px); aspect-ratio: 1; margin-inline: auto; }
    .sky { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
    .orbit { fill: none; stroke-width: 1.5; }
    .orbit.faint { stroke: var(--border); stroke-dasharray: 3 7; }
    .orbit.accent { stroke: var(--accent); stroke-dasharray: 10 6; opacity: .8; }
    .planet { fill: var(--accent); }
    .dot { fill: var(--muted); }
    .spin { transform-origin: 180px 180px; animation: orbit 48s linear infinite; }
    .twinkle { fill: var(--star); transform-box: fill-box; transform-origin: center; animation: twinkle 4s ease-in-out infinite; }
    .t2 { animation-delay: 1.3s; }
    .t3 { animation-delay: 2.6s; }
    .photo {
      position: absolute; top: 19%; left: 19%; width: 62%; height: 62%;
      border-radius: 50%; object-fit: cover; border: 3px solid var(--bg);
      box-shadow: 0 0 0 1.5px var(--text);
    }
    .moon { border: 0; box-shadow: none; overflow: visible; }
    .moon-body { fill: var(--surface-2); stroke: var(--text); stroke-width: 2; }
    .crater { fill: none; stroke: var(--muted); stroke-width: 1.5; }
    .initials { font-family: var(--font-hand); font-size: 56px; font-weight: 600; text-anchor: middle; fill: var(--accent); }
    .note {
      position: absolute; right: -8px; bottom: 2%; display: inline-flex; align-items: flex-end; gap: 2px;
      font-family: var(--font-hand); font-size: 1.4rem; color: var(--muted); transform: rotate(-6deg);
      flex-direction: row-reverse;
    }
    .note path { fill: none; stroke: var(--muted); stroke-width: 1.6; stroke-linecap: round; }
    @keyframes orbit { to { transform: rotate(360deg); } }
    @keyframes twinkle { 0%, 100% { opacity: 1; transform: scale(1); } 50% { opacity: .35; transform: scale(.7); } }
  `
})
export class OrbitPortrait {
  readonly photo = input('');
  readonly initials = input('BM');
  readonly alt = input('');
  readonly note = input('');
}

export interface ConstellationStar {
  label: string;
  year: number;
}

interface PlottedStar extends ConstellationStar {
  x: number;
  y: number;
  size: number;
  labelY: number;
}

/**
 * Career as a constellation: one star per role, placed by start year, sized by tenure,
 * joined by hand-drawn lines — and a hollow star for whatever comes next.
 */
@Component({
  selector: 'app-constellation',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg viewBox="0 0 900 270" role="img" [attr.aria-label]="ariaLabel()">
      <g class="grid" aria-hidden="true">
        <path d="M40 230 H860" />
        @for (tick of ticks(); track tick.year) {
          <path [attr.d]="'M' + tick.x + ' 226 V234'" />
          <text [attr.x]="tick.x" y="254" class="tick">{{ tick.year }}</text>
        }
      </g>

      <g filter="url(#sketchy)">
        <path class="line" [attr.d]="path()" pathLength="1" />
        @if (next(); as n) {
          <path class="line next" [attr.d]="'M' + last().x + ' ' + last().y + ' L' + n.x + ' ' + n.y" />
        }
      </g>

      @for (s of stars(); track s.label) {
        <path class="star" [attr.d]="sparkle(s.x, s.y, s.size)" />
        <text [attr.x]="s.x" [attr.y]="s.labelY" class="label">{{ s.label }}</text>
        <text [attr.x]="s.x" [attr.y]="s.labelY + 20" class="year">{{ s.year }}</text>
      }

      @if (next(); as n) {
        <path class="star hollow" [attr.d]="sparkle(n.x, n.y, 12)" />
        <text [attr.x]="n.x - 8" [attr.y]="n.y - 22" class="label next-label">{{ nextLabel() }}</text>
      }
    </svg>
  `,
  styles: `
    :host { display: block; }
    svg { display: block; width: 100%; height: auto; overflow: visible; }
    .grid path { stroke: var(--border); stroke-width: 1; fill: none; }
    .tick { font-family: var(--font-mono); font-size: 12px; fill: var(--muted); text-anchor: middle; }
    .line { fill: none; stroke: var(--muted); stroke-width: 1.6; stroke-linecap: round;
      stroke-dasharray: 1; stroke-dashoffset: 1; animation: draw 2.4s ease-out .3s forwards; }
    .line.next { stroke-dasharray: 6 7; stroke-dashoffset: 0; animation: none; opacity: .8; }
    .star { fill: var(--star); }
    .star.hollow { fill: none; stroke: var(--accent); stroke-width: 1.6; stroke-dasharray: 3 3; }
    .label { font-family: var(--font-hand); font-size: 27px; font-weight: 600; fill: var(--text); text-anchor: middle; }
    .next-label { fill: var(--accent); text-anchor: end; font-size: 24px; }
    .year { font-family: var(--font-mono); font-size: 13px; fill: var(--muted); text-anchor: middle; }
    @keyframes draw { to { stroke-dashoffset: 0; } }
  `
})
export class Constellation {
  readonly items = input.required<ConstellationStar[]>();
  readonly nextLabel = input('next?');
  readonly ariaLabel = input('Career timeline');

  private readonly ys = [168, 86, 150, 64, 120, 92];

  private readonly range = computed(() => {
    const years = this.items().map(i => i.year);
    const min = Math.min(...years);
    const max = Math.max(...years) + 1;
    return { min, max };
  });

  private x(year: number): number {
    const { min, max } = this.range();
    return 70 + ((year - min) / (max - min)) * 700;
  }

  protected readonly stars = computed<PlottedStar[]>(() => {
    const sorted = [...this.items()].sort((a, b) => a.year - b.year);
    const end = this.range().max;
    return sorted.map((item, i) => {
      const tenure = (sorted[i + 1]?.year ?? end) - item.year;
      const y = this.ys[i % this.ys.length];
      const size = 9 + Math.min(tenure, 5) * 2.4;
      return {
        ...item,
        x: this.x(item.year),
        y,
        size,
        // Low stars get their label above, high stars below, so text never covers a star or a line end.
        labelY: y > 120 ? y - size - 32 : y + size + 28
      };
    });
  });

  protected readonly last = computed(() => this.stars()[this.stars().length - 1]);
  protected readonly next = computed(() => (this.nextLabel() ? { x: 846, y: 40 } : null));

  protected readonly path = computed(() =>
    this.stars().map((s, i) => `${i === 0 ? 'M' : 'L'}${s.x.toFixed(1)} ${s.y}`).join(' '));

  protected readonly ticks = computed(() => {
    const { min, max } = this.range();
    const ticks = [];
    for (let year = min; year <= max; year++) {
      ticks.push({ year, x: this.x(year) });
    }
    return ticks;
  });

  protected sparkle(x: number, y: number, r: number): string {
    const k = r * 0.28;
    return `M${x} ${y - r} L${x + k} ${y - k} L${x + r} ${y} L${x + k} ${y + k} L${x} ${y + r} L${x - k} ${y + k} L${x - r} ${y} L${x - k} ${y - k}Z`;
  }
}
