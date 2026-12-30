import { Component, inject, signal } from '@angular/core';
import { Modal, Pressable, SafeAreaView, ScrollView, Text, View } from '@ng-native/components';
import {
  backgroundDesigns, backgroundPalettes, BackgroundPreference, BackgroundService,
} from '../../services/BackgroundService';
import { SoundFeedbackDirective } from '../../services/SoundService';
import { AppBackdrop } from './app-backdrop';

@Component({
  selector: 'app-background-menu',
  imports: [Modal, Pressable, SafeAreaView, ScrollView, Text, View, SoundFeedbackDirective, AppBackdrop],
  template: `
    <pressable appSound class="trigger" accessibilityRole="button" accessibilityLabel="Style"
      [accessibilityState]="{ expanded: opened() }" (press)="open()">
      <text class="label">Style</text>
    </pressable>
    @if (opened()) {
      <modal [visible]="true" [transparent]="true" (requestClose)="close()">
        <safe-area-view class="overlay">
          <view class="sheet" accessibilityViewIsModal="true">
            <scroll-view contentContainerClass="body">
              <text class="title" accessibilityRole="header">Background style</text>
              <text class="hint">Only changes how DASH looks on this device.</text>
              <view class="preview" accessibilityElementsHidden="true" importantForAccessibility="no-hide-descendants">
                @if (draft(); as choice) {
                  <app-backdrop [preference]="choice" />
                }
                <view class="preview-card"><text class="label">Preview</text></view>
              </view>
              <text class="label" accessibilityRole="header">Design</text>
              <view class="options">
                <pressable appSound class="option" [class.selected]="!draft()" accessibilityRole="button"
                  [disabled]="saving()" [accessibilityState]="{ selected: !draft() }" (press)="draft.set(null)">
                  <text class="label">Default</text>
                </pressable>
                @for (design of designs; track design.id) {
                  <pressable appSound class="option" [class.selected]="draft()?.design === design.id"
                    accessibilityRole="button" [disabled]="saving()" [accessibilityState]="{ selected: draft()?.design === design.id }"
                    (press)="chooseDesign(design.id)">
                    <text class="label">{{ design.label }}</text>
                  </pressable>
                }
              </view>
              <text class="label" accessibilityRole="header">Color</text>
              <view class="options">
                @for (palette of palettes; track palette.id) {
                  <pressable appSound class="option" [class.selected]="draft()?.palette === palette.id"
                    accessibilityRole="button" [disabled]="saving()" [accessibilityState]="{ selected: draft()?.palette === palette.id }"
                    (press)="chooseColor(palette.id)">
                    <view class="swatch" [style]="{ backgroundColor: palette.swatch }" />
                    <text class="label">{{ palette.label }}</text>
                  </pressable>
                }
              </view>
              @if (saveError()) {
                <text class="error" accessibilityRole="alert">Couldn't save your background. Please try again.</text>
              } @else if (background.loadError()) {
                <text class="error" accessibilityRole="alert">Couldn't load your saved background. You can choose a new one.</text>
              }
              <view class="actions">
                <pressable appSound class="option" accessibilityRole="button" [disabled]="saving()" (press)="close()">
                  <text class="label">Cancel</text>
                </pressable>
                <pressable appSound class="apply" accessibilityRole="button" [disabled]="saving()" (press)="apply()">
                  <text class="apply-label">{{ saving() ? 'Saving...' : 'Apply background' }}</text>
                </pressable>
              </view>
            </scroll-view>
          </view>
        </safe-area-view>
      </modal>
    }
  `,
  styles: `
    :host { align-self: flex-end; }
    .trigger, .option, .apply { min-height: 44px; padding: 8px 13px; border-radius: 13px; justify-content: center; }
    .trigger, .option { background-color: #efedf8; border-width: 2px; border-color: transparent; }
    .option { flex-direction: row; align-items: center; gap: 7px; }
    .selected { border-color: #6552a8; background-color: #e8e1ff; }
    .label { font-size: 14px; font-weight: 700; color: #302658; }
    .overlay { flex: 1; padding: 16px; justify-content: center; align-items: center; background-color: rgba(18, 15, 33, 0.64); }
    .sheet { width: 100%; max-width: 480px; max-height: 100%; overflow: hidden; border-radius: 24px; background-color: #fff; }
    .body { padding: 20px; gap: 12px; }
    .title { color: #25213b; font-size: 25px; font-weight: 800; }
    .hint { color: #625c73; font-size: 14px; }
    .preview { height: 108px; overflow: hidden; border-radius: 16px; background-color: #f3f5fc; align-items: center; justify-content: center; }
    .preview-card { padding: 10px 16px; background-color: #fff; border-radius: 12px; }
    .options, .actions { flex-direction: row; flex-wrap: wrap; gap: 8px; }
    .actions { justify-content: flex-end; margin-top: 4px; }
    .swatch { width: 15px; height: 15px; border-radius: 8px; }
    .apply { background-color: #6552a8; align-items: center; padding: 8px 16px; }
    .apply-label { color: #fff; font-size: 14px; font-weight: 700; }
    .error { color: #a43052; font-size: 14px; }
    @media (prefers-color-scheme: dark) {
      .sheet, .preview-card { background-color: #24212f; }
      .preview { background-color: #0c1020; }
      .trigger, .option { background-color: #393149; }
      .selected { border-color: #c5b5ff; background-color: #493a65; }
      .title, .label { color: #f5f1ff; }
      .hint { color: #b5afc3; }
      .error { color: #ffabb7; }
    }
  `,
})
export class BackgroundMenu {
  protected readonly background = inject(BackgroundService);
  protected readonly designs = backgroundDesigns;
  protected readonly palettes = backgroundPalettes;
  protected readonly opened = signal(false);
  protected readonly draft = signal<BackgroundPreference | null>(null);
  protected readonly saving = signal(false);
  protected readonly saveError = signal(false);

  protected open(): void {
    this.draft.set(this.background.preference());
    this.saveError.set(false);
    this.opened.set(true);
  }

  protected close(): void {
    if (!this.saving()) this.opened.set(false);
  }

  protected chooseDesign(design: BackgroundPreference['design']): void {
    this.draft.update(choice => ({ design, palette: choice?.palette ?? this.palettes[0].id }));
  }

  protected chooseColor(palette: BackgroundPreference['palette']): void {
    this.draft.update(choice => ({ design: choice?.design ?? 'solid', palette }));
  }

  protected async apply(): Promise<void> {
    if (this.saving()) return;
    this.saving.set(true);
    this.saveError.set(false);
    try {
      await this.background.save(this.draft());
      this.opened.set(false);
    } catch (error) {
      console.error('Failed to save background preference:', error);
      this.saveError.set(true);
    } finally {
      this.saving.set(false);
    }
  }
}
