import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { FlowExit } from '../../profile/profile';

const ROW = 110;
const FIRST_X = 90;
const GAP = 176;
const R = 24;
const EXIT_Y = 250;

interface PlottedExit {
  name: string;
  when: string;
  mark: FlowExit['mark'];
  /** Center of the exit's node. */
  x: number;
  branch: string;
  head: string;
  rejoin: string | null;
  rejoinHead: string | null;
  noteX: number;
  noteAnchor: 'start' | 'end';
}

/**
 * A lifecycle (a payment, an order) drawn like a page of a lab notebook: the happy path left to right
 * and its exits underneath — a branch from between two steps, or a curl out of the last step — with an
 * optional dashed arrow back into the path. Laid out for six steps and up to two exits.
 */
@Component({
  selector: 'app-lifecycle-flow',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg viewBox="0 0 1060 318" role="img" [attr.aria-label]="ariaLabel()">
      <g filter="url(#sketchy)">
        @for (n of nodes(); track n.name) {
          @if (!$last) {
            <path class="ink" [attr.d]="arrow(n.x)" />
          }
          <circle [attr.cx]="n.x" [attr.cy]="row" [attr.r]="r" class="node" [class.done]="$last" />
        }

        @for (e of plottedExits(); track e.name) {
          <path class="ink dashed" [attr.d]="e.branch" />
          <path class="ink" [attr.d]="e.head" />
          <circle [attr.cx]="e.x" [attr.cy]="exitY" r="19" class="node exit" />
          @if (e.mark === 'cancel') {
            <path class="ink muted" [attr.d]="cross(e.x)" />
          }
          @if (e.rejoin) {
            <path class="ink dashed" [attr.d]="e.rejoin" />
            <path class="ink" [attr.d]="e.rejoinHead" />
          }
        }

        <path class="ink accent" d="M176 62 C 168 74, 184 84, 176 98 M170 90 L176 100 L183 91" />
      </g>

      <text x="176" y="52" class="note" text-anchor="middle" transform="rotate(-4 176 52)">{{ happyLabel() }}</text>

      @for (n of nodes(); track n.name) {
        <text [attr.x]="n.x" [attr.y]="row + 9" class="num" [class.done]="$last">{{ $index + 1 }}</text>
        <text [attr.x]="n.x" [attr.y]="row + r + 32" class="name">{{ n.name }}</text>
      }
      <path class="star" [attr.d]="sparkle(lastX() + 30, row - 32, 9)" />
      <path class="star" [attr.d]="sparkle(44, 286, 5)" />
      <path class="star" [attr.d]="sparkle(28, 34, 4)" />

      @for (e of plottedExits(); track e.name) {
        @if (e.mark === 'return') {
          <text [attr.x]="e.x" [attr.y]="exitY + 9" class="mark">↩</text>
        }
        <text [attr.x]="e.x" [attr.y]="exitY + 50" class="name exit">{{ e.name }}</text>
        <text [attr.x]="e.noteX" y="206" class="note" [attr.text-anchor]="e.noteAnchor"
          [attr.transform]="'rotate(-3 ' + e.noteX + ' 206)'">{{ e.when }}</text>
      }
    </svg>
  `,
  styles: `
    :host { display: block; }
    svg { display: block; width: 100%; height: auto; overflow: visible; }
    .ink { fill: none; stroke: var(--text); stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
    .ink.dashed { stroke: var(--muted); stroke-dasharray: 6 6; }
    .ink.accent { stroke: var(--accent); }
    .ink.muted { stroke: var(--muted); stroke-width: 2; }
    .node { fill: var(--surface); stroke: var(--text); stroke-width: 1.6; }
    .node.done { fill: var(--accent); stroke: var(--accent); }
    .node.exit { stroke: var(--muted); stroke-dasharray: 4 4; }
    .num, .mark { font-family: var(--font-hand); font-size: 27px; font-weight: 600; fill: var(--accent); text-anchor: middle; }
    .num.done { fill: var(--accent-contrast); }
    .mark { fill: var(--muted); font-size: 25px; }
    .name { font-family: var(--font-display); font-size: 19px; font-weight: 600; fill: var(--text); text-anchor: middle; }
    .name.exit { font-size: 17px; fill: var(--muted); }
    .note { font-family: var(--font-hand); font-size: 23px; font-weight: 600; fill: var(--accent); }
    .star { fill: var(--star); }
  `
})
export class LifecycleFlow {
  readonly steps = input.required<string[]>();
  readonly exits = input<FlowExit[]>([]);
  readonly happyLabel = input('');
  readonly ariaLabel = input('');

  protected readonly row = ROW;
  protected readonly r = R;
  protected readonly exitY = EXIT_Y;

  protected readonly nodes = computed(() =>
    this.steps().map((name, i) => ({ name, x: FIRST_X + i * GAP })));
  protected readonly lastX = computed(() => FIRST_X + (this.steps().length - 1) * GAP);

  protected readonly plottedExits = computed<PlottedExit[]>(() => {
    const lastIndex = this.steps().length - 1;
    return this.exits().map((e, i) => {
      const rejoinX = e.rejoin === undefined ? null : FIRST_X + e.rejoin * GAP;
      const base = { name: e.name, when: e.when, mark: e.mark };

      if (e.at >= lastIndex) {
        // Curl out of the right side of the last step, clear of its label.
        const from = this.lastX();
        const x = from + 26;
        return {
          ...base, x, rejoin: null, rejoinHead: null,
          branch: `M${from + 20} ${ROW + 18} C ${from + 76} ${ROW + 36}, ${from + 74} ${ROW + 94}, ${x + 2} ${EXIT_Y - 25}`,
          head: `M${x - 6} ${EXIT_Y - 32} L${x + 1} ${EXIT_Y - 23} L${x + 9} ${EXIT_Y - 31}`,
          noteX: x - 30,
          noteAnchor: 'end' as const
        };
      }

      // Drop from the arrow between two steps.
      const x = FIRST_X + e.at * GAP;
      return {
        ...base, x,
        branch: `M${x} ${ROW + 4} C ${x - 4} ${ROW + 44}, ${x + 4} ${ROW + 84}, ${x} ${ROW + 114}`,
        head: `M${x - 7} ${ROW + 106} L${x} ${ROW + 117} L${x + 7} ${ROW + 106}`,
        rejoin: rejoinX === null ? null
          : `M${x + 22} ${EXIT_Y} C ${x + 170} ${EXIT_Y + 4}, ${rejoinX - 10} ${EXIT_Y - 6}, ${rejoinX} ${ROW + 12}`,
        rejoinHead: rejoinX === null ? null
          : `M${rejoinX - 7} ${ROW + 22} L${rejoinX} ${ROW + 11} L${rejoinX + 6} ${ROW + 23}`,
        // The first exit writes its note to the left, later ones to the right, so notes never collide.
        noteX: i === 0 ? x - 16 : x + 16,
        noteAnchor: i === 0 ? 'end' as const : 'start' as const
      };
    });
  });

  protected arrow(x: number): string {
    const from = x + R + 6;
    const to = x + GAP - R - 8;
    return `M${from} ${ROW} L${to} ${ROW} M${to - 9} ${ROW - 6} L${to} ${ROW} L${to - 9} ${ROW + 6}`;
  }

  protected cross(x: number): string {
    return `M${x - 6} ${EXIT_Y - 6} L${x + 6} ${EXIT_Y + 6} M${x + 6} ${EXIT_Y - 6} L${x - 6} ${EXIT_Y + 6}`;
  }

  protected sparkle(x: number, y: number, r: number): string {
    const k = r * 0.28;
    return `M${x} ${y - r} L${x + k} ${y - k} L${x + r} ${y} L${x + k} ${y + k} L${x} ${y + r} L${x - k} ${y + k} L${x - r} ${y} L${x - k} ${y - k}Z`;
  }
}
