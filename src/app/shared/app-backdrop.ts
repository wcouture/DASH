import { Component, Directive, inject, input } from '@angular/core';
import { View } from '@ng-native/components';
import { BackgroundPreference, BackgroundService } from '../../services/BackgroundService';

@Directive({
  selector: '[appBackgroundSurface]',
  host: { '[style.backgroundColor]': 'background.preference() ? "transparent" : null' },
})
export class BackgroundSurfaceDirective {
  protected readonly background = inject(BackgroundService);
}

@Component({
  selector: 'app-backdrop',
  imports: [View],
  template: `
    @if (preference(); as choice) {
      <view testID="app-backdrop" [class]="'backdrop ' + choice.palette + ' ' + choice.design"
        pointerEvents="none" accessibilityElementsHidden="true" importantForAccessibility="no-hide-descendants">
        @if (choice.design !== 'solid') {
          <view class="shape first" />
          <view class="shape second" />
        }
      </view>
    }
  `,
  styles: `
    :host, .backdrop { position: absolute; top: 0; right: 0; bottom: 0; left: 0; }
    .backdrop { overflow: hidden; background-color: var(--base); }
    .lavender { --base: #f5f0ff; --accent: #e7dafa; }
    .ocean { --base: #edf7ff; --accent: #d3eaf9; }
    .sage { --base: #eef8f1; --accent: #d8eee0; }
    .rose { --base: #fff1f4; --accent: #f9dce6; }
    .sand { --base: #fcf5e9; --accent: #f1e4c9; }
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
    @media (prefers-color-scheme: dark) {
      .lavender { --base: #191428; --accent: #28203c; }
      .ocean { --base: #101c2a; --accent: #192e43; }
      .sage { --base: #101f1b; --accent: #1d3129; }
      .rose { --base: #231521; --accent: #372333; }
      .sand { --base: #211b15; --accent: #33291e; }
    }
  `,
})
export class AppBackdrop {
  readonly preference = input.required<BackgroundPreference>();
}
