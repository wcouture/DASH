import { Component, computed, Directive, inject, input } from '@angular/core';
import { View } from '@ng-native/components';
import { AppState, ColorScheme } from '@ng-native/device';
import { backgroundPalettes, backgroundScenes, BackgroundPreference, BackgroundService } from '../../services/BackgroundService';

const patternLines = [10, 22, 34, 46, 58, 70, 82, 94];
const patternCells = Array.from({ length: 48 }, (_, index) => {
  const row = Math.floor(index / 6);
  const column = index % 6;
  return {
    left: `${column * 17 + 3}%`,
    top: `${row * 13 + 3}%`,
    alternate: (row + column) % 2 !== 0,
    tilt: (row * 3 + column) % 4 === 0,
  };
});

const raindrops = [12, 31, 48, 62, 79, 91];

@Directive({
  selector: '[appBackgroundSurface]',
  host: { '[style.backgroundColor]': 'background.preference().background ? "transparent" : null' },
})
export class BackgroundSurfaceDirective {
  protected readonly background = inject(BackgroundService);
}

@Component({
  selector: 'app-backdrop',
  imports: [View],
  template: `
    <view testID="app-backdrop" [class]="'backdrop ' + preference().design"
      [class.moving]="motion() && appState.active()" [class.preview]="preview()"
      [style.--base]="colors()[0]" [style.--accent]="colors()[1]" [style.--tint]="palette().swatch"
      pointerEvents="none" [accessibilityElementsHidden]="true" importantForAccessibility="no-hide-descendants">
      @if (scene()) {
        <view class="window-frame">
          <view class="pane">
            @if (preference().design === 'moon') {
              <view class="moon-disc" />
              <view class="star one" /><view class="star two" /><view class="star three" />
            } @else if (preference().design === 'rain') {
              <view class="cloud" />
              @for (drop of drops; track drop; let index = $index) {
                <view class="drop" [class.late]="index % 2 === 0" [style.left.%]="drop" />
              }
            } @else {
              <view class="sun-disc" />
              <view class="cloud" />
            }
            <view class="hill far" /><view class="hill near" />
            <view class="mullion" /><view class="crossbar" />
            <!-- Last, to fly over the bars: a z-index would raise the whole backdrop over the app. -->
            @if (preference().design === 'window') {
              <view class="bird"><view class="body" /><view class="head" /><view class="beak" /><view class="tail" /></view>
            }
          </view>
          <view class="sill" />
        </view>
        <view class="plant">
          <view class="foliage">
            <view class="stem" />
            <view class="leaf lower" /><view class="leaf middle" /><view class="leaf upper" />
          </view>
          <view class="pot" /><view class="rim" />
        </view>
      } @else {
        @switch (preference().design) {
          @case ('solid') {}
          @case ('grid') {
            @for (line of lines; track line) {
              <view class="row-line" [style.top.%]="line" />
              <view class="column-line" [style.left.%]="line" />
            }
          }
          @case ('stripes') {
            @for (line of lines; track line) {
              <view class="column-line" [style.left.%]="line" />
            }
          }
          @case ('dots') {
            @for (cell of cells; track $index) {
              <view class="cell" [style.left]="cell.left" [style.top]="cell.top" />
            }
          }
          @case ('confetti') {
            @for (cell of cells; track $index) {
              <view class="cell" [class.tilt]="cell.tilt" [class.alternate]="cell.alternate"
                [style.left]="cell.left" [style.top]="cell.top" />
            }
          }
          @case ('tiles') {
            @for (cell of cells; track $index) {
              <view class="cell" [class.alternate]="cell.alternate" [style.left]="cell.left" [style.top]="cell.top" />
            }
          }
          @case ('checks') {
            @for (cell of checks; track $index) {
              <view class="cell" [style.left.%]="cell.left" [style.top.%]="cell.top" />
            }
          }
          @default {
          <view class="shape first" />
          <view class="shape second" />
          }
        }
      }
    </view>
  `,
  styles: `
    :host, .backdrop { position: absolute; top: 0; right: 0; bottom: 0; left: 0; }
    .backdrop { overflow: hidden; background-color: var(--base); }
    .shape { position: absolute; }
    .orbit .shape { width: 75%; aspect-ratio: 1; border-radius: 999px; border-width: 22px; border-color: var(--accent); }
    .orbit .first { top: -12%; right: -24%; }
    .orbit .second { bottom: -16%; left: -24%; }
    .ribbons .shape { width: 150%; height: 22%; background-color: var(--accent); transform: rotate(-24deg); }
    .ribbons .first { top: 18%; left: -25%; }
    .ribbons .second { bottom: 9%; right: -25%; }
    .bloom .shape { aspect-ratio: 1; border-radius: 999px; background-color: var(--accent); }
    .bloom .first { width: 66%; top: -8%; right: -14%; }
    .bloom .second { width: 88%; bottom: -12%; left: -25%; }
    .row-line, .column-line, .cell { position: absolute; background-color: var(--accent); }
    .row-line { left: 0; width: 100%; height: 1px; }
    .column-line { top: 0; height: 100%; width: 1px; }
    .stripes .column-line { width: 4px; }
    .dots .cell { width: 6px; height: 6px; border-radius: 3px; }
    .confetti .cell { width: 12px; height: 3px; border-radius: 2px; transform: rotate(28deg); }
    .confetti .tilt { transform: rotate(-48deg); }
    .confetti .alternate { opacity: 0.6; }
    .tiles .cell { width: 12px; height: 12px; transform: rotate(45deg); border-radius: 2px; }
    .tiles .alternate { background-color: transparent; border-width: 1px; border-color: var(--accent); }
    .checks .cell { width: 16.67%; height: 12.5%; }
    .steps .shape { background-color: var(--accent); border-radius: 24px; }
    .steps .first { width: 64%; height: 18%; right: -9%; top: 10%; }
    .steps .second { width: 72%; height: 24%; left: -9%; bottom: 11%; }
    .waves .shape { width: 165%; height: 35%; background-color: var(--accent); border-radius: 999px; transform: rotate(-12deg); }
    .waves .first { left: -35%; bottom: -16%; }
    .waves .second { right: -35%; top: -18%; }

    .window-frame { position: absolute; right: 7%; top: 13%; width: 134px; height: 144px; opacity: 0.65; }
    .pane { flex: 1; background-color: var(--accent); border: 5px solid var(--tint);
      border-top-left-radius: 58px; border-top-right-radius: 58px; overflow: hidden; }
    .sill { height: 5px; background-color: var(--tint); border-radius: 3px; margin: -2px -5px 0; }
    .mullion, .crossbar { position: absolute; background-color: var(--tint); opacity: 0.6; }
    .mullion { top: 0; bottom: 0; left: 49%; width: 3px; }
    .crossbar { left: 0; right: 0; top: 51%; height: 3px; }
    .sun-disc, .moon-disc { position: absolute; top: 19%; right: 19%; width: 20px; height: 20px; border-radius: 10px; background-color: var(--tint); }
    .moon-disc { background-color: transparent; border-right-width: 6px; border-right-color: var(--tint); }
    .star { position: absolute; width: 4px; height: 4px; border-radius: 2px; background-color: var(--tint); }
    .star.one { top: 25%; left: 27%; }
    .star.two { top: 36%; left: 37%; }
    .star.three { top: 40%; right: 15%; }
    .cloud { position: absolute; top: 24%; left: 12%; width: 42px; height: 11px; border-radius: 8px; background-color: var(--base); }
    .rain .cloud { left: 28%; width: 54px; }
    .drop { position: absolute; top: 36%; width: 2px; height: 9px; border-radius: 1px; background-color: var(--tint); opacity: 0.55; }
    .drop.late { top: 55%; }
    .hill { position: absolute; width: 110%; height: 60%; border-radius: 999px; background-color: var(--tint); }
    .hill.far { right: -36%; bottom: -31%; opacity: 0.45; }
    .hill.near { left: -37%; bottom: -35%; opacity: 0.7; }
    .bird { position: absolute; left: 34%; top: 44%; width: 20px; height: 13px; opacity: 0; }
    .bird .body, .bird .head, .bird .tail { position: absolute; background-color: var(--tint); }
    .bird .body { width: 13px; height: 8px; left: 3px; bottom: 0; border-radius: 7px; }
    .bird .head { width: 7px; height: 7px; right: 2px; top: 1px; border-radius: 4px; }
    .bird .beak { position: absolute; width: 4px; height: 2px; right: 0; top: 4px; background-color: var(--base); }
    .bird .tail { width: 8px; height: 3px; left: 0; bottom: 4px; transform: rotate(28deg); }

    .plant { position: absolute; left: 8%; bottom: 11%; width: 67px; height: 98px; opacity: 0.66; }
    .foliage { position: absolute; left: 0; right: 0; top: 0; bottom: 22px; transform-origin: center bottom; }
    .stem { position: absolute; left: 32px; bottom: 0; width: 3px; height: 57px; background-color: var(--tint); }
    .leaf { position: absolute; width: 28px; height: 13px; border-radius: 13px; background-color: var(--tint); }
    .leaf.lower { left: 8px; bottom: 16px; transform: rotate(28deg); }
    .leaf.middle { left: 31px; bottom: 33px; transform: rotate(-30deg); }
    .leaf.upper { left: 11px; bottom: 52px; transform: rotate(46deg); }
    .pot { position: absolute; left: 16px; bottom: 0; width: 36px; height: 27px; background-color: var(--accent);
      border: 2px solid var(--tint); border-bottom-left-radius: 9px; border-bottom-right-radius: 9px; }
    .rim { position: absolute; left: 13px; bottom: 24px; width: 42px; height: 5px; background-color: var(--tint); border-radius: 2px; }
    .preview .window-frame { top: 9px; right: 11px; transform: scale(0.55); transform-origin: right top; }
    .preview .plant { bottom: 7px; left: 12px; transform: scale(0.6); transform-origin: left bottom; }
    .moving .foliage { animation: sway 5s ease-in-out infinite alternate; }
    .moving .cloud { animation: drift 11s ease-in-out infinite alternate; }
    .moving .bird { animation: visit 27s linear infinite; }
    .preview.moving .bird { animation-duration: 11s; }
    .moving .drop { animation: rainfall 1.8s linear infinite; }
    .moving .drop.late { animation-delay: -900ms; }
    .moving .star { animation: twinkle 4s ease-in-out infinite alternate; }
    .moving .star.two { animation-delay: -2s; }
    @keyframes sway { from { transform: rotate(-6deg); } to { transform: rotate(7deg); } }
    @keyframes drift { from { transform: translateX(0px); } to { transform: translateX(42px); } }
    @keyframes rainfall {
      0% { opacity: 0; transform: translateY(-13px); }
      25% { opacity: 0.65; }
      100% { opacity: 0; transform: translateY(28px); }
    }
    @keyframes twinkle { from { opacity: 0.35; } to { opacity: 0.95; } }
    @keyframes visit {
      0%, 15% { opacity: 0; transform: translate(-64px, -28px) rotate(12deg); }
      18% { opacity: 1; }
      23%, 36% { opacity: 1; transform: translate(0px, 0px) rotate(0deg); }
      42% { opacity: 0; transform: translate(95px, -45px) rotate(-17deg); }
      100% { opacity: 0; transform: translate(95px, -45px) rotate(-17deg); }
    }
    @media (prefers-reduced-motion: reduce) {
      .moving .foliage, .moving .cloud, .moving .bird, .moving .drop, .moving .star { animation: none; }
    }
  `,
})
export class AppBackdrop {
  readonly preference = input.required<BackgroundPreference>();
  readonly motion = input(true);
  readonly preview = input(false);
  protected readonly appState = inject(AppState);
  private readonly scheme = inject(ColorScheme);
  protected readonly scene = computed(() => backgroundScenes.some(scene => scene.id === this.preference().design));
  protected readonly palette = computed(() => backgroundPalettes.find(palette => palette.id === this.preference().palette)!);
  protected readonly colors = computed(() => this.scheme.current() === 'dark' ? this.palette().dark : this.palette().light);
  protected readonly lines = patternLines;
  protected readonly cells = patternCells;
  protected readonly checks = patternCells.flatMap((cell, index) => cell.alternate
    ? [{ left: (index % 6) * 100 / 6, top: Math.floor(index / 6) * 12.5 }]
    : []);
  protected readonly drops = raindrops;
}
