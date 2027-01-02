import { Component, inject, input, output, signal } from '@angular/core';
import { Modal, Pressable, ScrollView, Text, View } from '@ng-native/components';
import { Accessibility } from '@ng-native/device';
import { SoundFeedbackDirective } from '../services/SoundService';

@Component({
  selector: 'app-game-result',
  imports: [Modal, Pressable, ScrollView, Text, View, SoundFeedbackDirective],
  host: { style: 'flex: 0' },
  template: `
    @if (resultKey() !== null && resultKey() !== dismissed()) {
      <modal [visible]="true" [transparent]="true" [animationType]="accessibility.reduceMotion() ? 'none' : 'fade'" (requestClose)="dismiss()">
        <scroll-view class="overlay" [contentContainerStyle]="{ flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 24 }">
          <view class="card" [accessibilityViewIsModal]="true">
            <view class="badge"><text class="badge-text">{{ badge() }}</text></view>
            <text class="title" accessibilityRole="header">{{ title() }}</text>
            <text class="detail">{{ detail() }}</text>
            @if (actionLabel() && !actionDisabled()) {
              <pressable appSound class="primary" accessibilityRole="button" (press)="dismiss(); action.emit()">
                <text class="primary-text">{{ actionLabel() }}</text>
              </pressable>
            }
            <pressable appSound class="secondary" accessibilityRole="button" (press)="dismiss()">
              <text class="secondary-text">{{ reviewLabel() }}</text>
            </pressable>
          </view>
        </scroll-view>
      </modal>
    }
  `,
  styles: `
    .overlay { flex: 1; background-color: rgba(16, 19, 40, 0.72); }
    .card { width: 100%; max-width: 420px; padding: 26px; gap: 14px; align-items: center; border-radius: 28px; background-color: var(--dash-surface, #fff); border-width: 1px; border-color: var(--dash-outline, #e1e5f9); }
    .badge { padding: 8px 14px; border-radius: 18px; background-color: var(--dash-soft, #eceeff); }
    .badge-text { color: var(--dash-ink, #454ca8); font-size: 11px; font-weight: 800; letter-spacing: 1.5px; }
    .title { color: #202748; font-size: 29px; font-weight: 800; text-align: center; }
    .detail { color: #56617c; font-size: 15px; line-height: 22px; text-align: center; margin-bottom: 6px; }
    .primary, .secondary { width: 100%; padding: 14px; border-radius: 15px; align-items: center; background-color: var(--dash-primary, #505bd0); }
    .secondary { background-color: var(--dash-soft, #edefff); }
    .primary-text, .secondary-text { color: #fff; font-size: 15px; font-weight: 800; text-align: center; }
    .secondary-text { color: var(--dash-ink, #454ca8); }
    .primary:active, .secondary:active { opacity: 0.75; }
    @media (prefers-color-scheme: dark) {
      .card { background-color: var(--dash-surface, #1b2038); border-color: var(--dash-outline, #353e62); }
      .title { color: #f3f5ff; }
      .detail { color: #b6bfd9; }
      .badge, .secondary { background-color: var(--dash-soft, #2a3153); }
      .badge-text, .secondary-text { color: var(--dash-ink, #c1c7ff); }
    }
  `,
})
export class GameResultComponent {
  readonly resultKey = input.required<string | number | null>();
  readonly badge = input('MATCH COMPLETE');
  readonly title = input.required<string>();
  readonly detail = input.required<string>();
  readonly actionLabel = input('');
  readonly actionDisabled = input(false);
  readonly reviewLabel = input('Review board');
  readonly action = output<void>();
  protected readonly accessibility = inject(Accessibility);
  protected readonly dismissed = signal<string | number | null>(null);

  protected dismiss(): void {
    this.dismissed.set(this.resultKey());
  }
}
