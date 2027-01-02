import { Component, effect, inject, OnDestroy, signal } from '@angular/core';
import { Modal, Pressable, ScrollView, Text, View } from '@ng-native/components';
import { Accessibility, AppState, Keyboard } from '@ng-native/device';
import { EMPTY, interval, Subscription } from 'rxjs';
import { PollingService } from '../../services/PollingService';
import { SoundService } from '../../services/SoundService';

const reminderMs = 5 * 60_000;
const holdSeconds = 10;

@Component({
  selector: 'app-blinker-reminder',
  imports: [Modal, Pressable, ScrollView, Text, View],
  host: { style: 'flex: 0' },
  template: `
    @if (due() && appState.active()) {
      <modal [visible]="true" [transparent]="true" (requestClose)="cancelHold()">
        <scroll-view class="overlay" contentContainerClass="center">
          <view class="card" [accessibilityViewIsModal]="true">
            <view class="beacon"><view class="light" /></view>
            <text class="kicker">ALERT! ALERT!</text>
            <text class="title" accessibilityRole="header">Blinker time!</text>
            <text class="hint">Hold the button for 10 seconds to reset the timer.</text>
            <pressable class="hold" accessibilityRole="button" accessibilityLabel="I assert I hit the blinker"
              accessibilityHint="Press and hold for ten seconds" [minPressDuration]="0"
              (pressIn)="beginHold()" (pressOut)="cancelHold()" (touchCancel)="cancelHold()">
              <text class="label">I assert I hit the blinker</text>
              <text class="count">{{ remaining() }}s</text>
            </pressable>
            <view class="track">
              <view class="fill" [style]="{ width: (1 - remaining() / holdSeconds) * 100 + '%' }" />
            </view>
          </view>
        </scroll-view>
      </modal>
    }
  `,
  styles: `
    .overlay { flex: 1; background-color: rgba(16, 19, 40, 0.72); }
    .center { flex-grow: 1; padding: 24px; justify-content: center; align-items: center; }
    .card { width: 100%; max-width: 400px; padding: 26px; align-items: center; gap: 12px; border-radius: 28px; background-color: var(--dash-surface, #fff); }
    .beacon { width: 62px; height: 62px; border-radius: 31px; background-color: var(--dash-soft, #ede9fc); align-items: center; justify-content: center; }
    .light { width: 28px; height: 28px; border-radius: 14px; background-color: var(--dash-ink, #6552a8); animation: pulse 2s ease-in-out infinite; }
    @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.35; } }
    @media (prefers-reduced-motion: reduce) { .light { animation: none; } }
    .kicker { font-size: 12px; font-weight: 800; letter-spacing: 2px; color: var(--dash-ink, #6552a8); }
    .title { font-size: 30px; font-weight: 800; color: #25213b; text-align: center; }
    .hint { font-size: 16px; line-height: 23px; color: #625c73; text-align: center; }
    .hold { width: 100%; padding: 16px; align-items: center; gap: 4px; border-radius: 16px; background-color: var(--dash-primary, #6552a8); }
    .hold:active { background-color: var(--dash-deep, #40337b); }
    .label, .count { font-size: 16px; color: #fff; font-weight: 700; text-align: center; }
    .count { font-size: 22px; }
    .track { width: 100%; height: 6px; border-radius: 3px; overflow: hidden; background-color: var(--dash-soft, #ede9fc); }
    .fill { height: 100%; background-color: var(--dash-ink, #6552a8); }
    @media (prefers-color-scheme: dark) {
      .card { background-color: var(--dash-surface, #24212f); }
      .beacon, .track { background-color: var(--dash-soft, #393149); }
      .light, .fill { background-color: var(--dash-ink, #c5b5ff); }
      .kicker { color: var(--dash-ink, #c5b5ff); }
      .title { color: #f5f1ff; }
      .hint { color: #c5bed5; }
    }
  `,
})
export class BlinkerReminder implements OnDestroy {
  protected readonly appState = inject(AppState);
  private readonly polling = inject(PollingService);
  private readonly sounds = inject(SoundService);
  private readonly accessibility = inject(Accessibility);
  private readonly keyboard = inject(Keyboard);
  protected readonly due = signal(false);
  protected readonly holdSeconds = holdSeconds;
  protected readonly remaining = signal(holdSeconds);
  private hold?: Subscription;

  constructor() {
    effect(onCleanup => {
      if (!this.appState.active()) {
        this.cancelHold();
        return;
      }
      if (!this.due()) {
        const timer = this.polling.after(reminderMs, () => this.due.set(true));
        onCleanup(() => timer.unsubscribe());
        return;
      }

      this.keyboard.dismiss();
      const alerts = this.polling.watch(() => {
        if (!this.hold) {
          this.sounds.success();
          this.accessibility.announce('Alert! Alert! Blinker time!');
        }
        return EMPTY;
      }, 5000);
      onCleanup(() => alerts.unsubscribe());
    });
  }

  protected beginHold(): void {
    if (this.hold || !this.appState.active()) return;
    this.hold = this.polling.after(holdSeconds * 1000, () => {
      this.cancelHold();
      if (this.appState.active()) this.due.set(false);
    });
    this.hold.add(interval(1000).subscribe(() => this.remaining.update(seconds => seconds - 1)));
  }

  protected cancelHold(): void {
    this.hold?.unsubscribe();
    this.hold = undefined;
    this.remaining.set(holdSeconds);
  }

  ngOnDestroy(): void {
    this.cancelHold();
  }
}
