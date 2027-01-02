import { Component, input, OnInit, output, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Pressable, ScrollView, Text, TextInput, View } from '@ng-native/components';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environment';
import { CoupleAnniversary } from '../../models/Couple';
import { SoundFeedbackDirective } from '../../services/SoundService';
import { BackgroundMenu } from './background-menu';

const dayMs = 86_400_000;

export function calendarDay(value: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000-')) return null;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
    ? date.getTime() / dayMs
    : null;
}

export function todayCalendarDay(): number {
  const today = new Date();
  return Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) / dayMs;
}

@Component({
  selector: 'app-couple-settings',
  imports: [Pressable, ScrollView, Text, TextInput, View, SoundFeedbackDirective, BackgroundMenu],
  host: { style: 'flex: 1' },
  template: `
    <scroll-view contentContainerClass="body" keyboardShouldPersistTaps="handled" [automaticallyAdjustKeyboardInsets]="true">
      <view class="top">
        <pressable appSound class="secondary" accessibilityRole="button" accessibilityLabel="Back to home"
          [disabled]="saving()" (press)="back.emit()"><text class="link">‹ Back</text></pressable>
        <app-background-menu />
      </view>
      <view class="intro">
        <text class="kicker">YOUR STORY</text>
        <text class="title" accessibilityRole="header">Couple settings</text>
      </view>
      <view class="card">
        <text class="card-title" accessibilityRole="header">When did you start dating?</text>
        <text class="hint">This date sets the Days Together counter for both of you.</text>
        <view class="fields">
          <view class="field">
            <text class="label">Month</text>
            <text-input class="date-input" [(value)]="month" accessibilityLabel="Month"
              placeholder="MM" keyboardType="number-pad" [maxLength]="2" [editable]="!saving()" />
          </view>
          <view class="field">
            <text class="label">Day</text>
            <text-input class="date-input" [(value)]="day" accessibilityLabel="Day"
              placeholder="DD" keyboardType="number-pad" [maxLength]="2" [editable]="!saving()" />
          </view>
          <view class="field year">
            <text class="label">Year</text>
            <text-input class="date-input" [(value)]="year" accessibilityLabel="Year"
              placeholder="YYYY" keyboardType="number-pad" [maxLength]="4" [editable]="!saving()" />
          </view>
        </view>
        @if (error(); as message) {
          <text class="error" accessibilityRole="alert">{{ message }}</text>
        }
        <pressable appSound class="primary" accessibilityRole="button" [disabled]="saving()" (press)="save()">
          <text class="primary-label">{{ saving() ? 'Saving…' : 'Save date' }}</text>
        </pressable>
        @if (anniversaryDate()) {
          <pressable appSound class="secondary reset" accessibilityRole="button" [disabled]="saving()" (press)="persist(null)">
            <text class="link">{{ joinedOn() ? 'Use DASH connection date' : 'Clear date' }}</text>
          </pressable>
        }
      </view>
    </scroll-view>
  `,
  styles: `
    .body { padding: 22px 22px 40px; gap: 22px; }
    .top { flex-direction: row; align-items: center; justify-content: space-between; gap: 10px; }
    .intro, .field { gap: 6px; }
    .kicker { font-size: 11px; font-weight: 800; letter-spacing: 1.5px; color: var(--dash-ink, #5865ac); }
    .title { color: #171d3b; font-size: 34px; font-weight: 800; letter-spacing: -0.8px; }
    .card { border-radius: 24px; padding: 20px; gap: 14px; background-color: var(--dash-surface, #fff); border: 1px solid var(--dash-outline, #e2e6f4); }
    .card-title { font-size: 21px; font-weight: 800; color: #171d3b; }
    .hint { font-size: 14px; line-height: 21px; color: #626d89; }
    .fields { flex-direction: row; gap: 8px; }
    .field { flex: 1; }
    .year { flex: 1.3; }
    .label { font-size: 13px; font-weight: 700; color: #171d3b; }
    .date-input { background-color: var(--dash-soft, #f3f5fc); border: 1px solid var(--dash-outline, #dfe3f3); border-radius: 12px; min-height: 46px; padding: 9px; color: #171d3b; font-size: 16px; }
    .date-input:focus { border-color: var(--dash-ink, #6552a8); }
    .primary, .secondary { min-height: 44px; padding: 10px 14px; border-radius: 13px; align-items: center; justify-content: center; }
    .primary { background-color: var(--dash-primary, #6552a8); }
    .primary-label, .link { font-size: 14px; font-weight: 700; }
    .primary-label { color: #fff; }
    .secondary { background-color: var(--dash-soft, #efedf8); }
    .reset { background-color: transparent; }
    .link { color: var(--dash-ink, #40337b); }
    .error { color: #a43052; font-size: 14px; }
    @media (prefers-color-scheme: dark) {
      .kicker, .link { color: var(--dash-ink, #c5b5ff); }
      .title, .card-title, .label, .date-input { color: #f5f6ff; }
      .hint { color: #a7b0cd; }
      .card { background-color: var(--dash-surface, #171e35); border-color: var(--dash-outline, #303a5a); }
      .date-input, .secondary { background-color: var(--dash-soft, #293451); border-color: var(--dash-outline, #485475); }
      .reset { background-color: transparent; }
      .date-input:focus { border-color: var(--dash-ink, #c5b5ff); }
      .error { color: #ffabb7; }
    }
  `,
})
export class CoupleSettings implements OnInit {
  readonly coupleId = input.required<number>();
  readonly userId = input.required<number>();
  readonly anniversaryDate = input.required<string | null>();
  readonly joinedOn = input.required<string | null>();
  readonly back = output<void>();
  readonly saved = output<string | null>();
  protected readonly year = signal('');
  protected readonly month = signal('');
  protected readonly day = signal('');
  protected readonly saving = signal(false);
  protected readonly error = signal('');

  constructor(private readonly http: HttpClient) {}

  ngOnInit(): void {
    const [year = '', month = '', day = ''] = (this.anniversaryDate() ?? this.joinedOn() ?? '').split('-');
    this.year.set(year);
    this.month.set(month);
    this.day.set(day);
  }

  protected async save(): Promise<void> {
    const value = `${this.year().trim()}-${this.month().trim().padStart(2, '0')}-${this.day().trim().padStart(2, '0')}`;
    const day = calendarDay(value);
    if (day === null) {
      this.error.set('Enter a valid month, day, and four-digit year.');
      return;
    }
    if (day > todayCalendarDay()) {
      this.error.set('Choose today or a date in the past.');
      return;
    }
    await this.persist(value);
  }

  protected async persist(value: string | null): Promise<void> {
    if (this.saving()) return;
    this.saving.set(true);
    this.error.set('');
    try {
      const { anniversaryDate } = await firstValueFrom(this.http.patch<CoupleAnniversary>(
        `${environment.apiUrl}/couple/${this.coupleId()}/anniversary`,
        { userId: this.userId(), anniversaryDate: value },
      ));
      this.saved.emit(anniversaryDate);
    } catch (error) {
      console.error('Failed to save dating start date:', error);
      this.error.set("Couldn't save your date. Please try again.");
    } finally {
      this.saving.set(false);
    }
  }
}
