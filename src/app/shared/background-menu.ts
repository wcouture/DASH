import { Component, inject, OnDestroy, signal } from '@angular/core';
import { Modal, Pressable, SafeAreaView, ScrollView, Text, View } from '@ng-native/components';
import {
  backgroundDesigns, backgroundPalettes, backgroundScenes, BackgroundPreference, BackgroundService, StylePreference,
} from '../../services/BackgroundService';
import { ambientTracks } from '../../services/ambient-tracks';
import { SoundFeedbackDirective, SoundService } from '../../services/SoundService';
import { AppBackdrop } from './app-backdrop';
import { AppearanceTheme } from './appearance-theme';

const sections = ['Designs', 'Colors', 'Music'] as const;

@Component({
  selector: 'app-background-menu',
  imports: [Modal, Pressable, SafeAreaView, ScrollView, Text, View, SoundFeedbackDirective, AppBackdrop, AppearanceTheme],
  template: `
    <pressable appSound class="trigger" accessibilityRole="button" accessibilityLabel="Style"
      [accessibilityState]="{ expanded: opened() }" (press)="open()">
      <text class="label">Style</text>
    </pressable>
    @if (opened()) {
      <modal [visible]="true" [transparent]="true" (requestClose)="close()">
        <safe-area-view class="overlay">
          <view class="sheet" [appTheme]="draft().background?.palette ?? null" accessibilityViewIsModal="true">
            <view class="heading">
              <text class="title" accessibilityRole="header">Style studio</text>
              <text class="hint">Make DASH feel like yours, on this device.</text>
              <view class="preview" accessibilityElementsHidden="true" importantForAccessibility="no-hide-descendants">
                @if (draft().background; as choice) {
                  <app-backdrop [preference]="choice" [motion]="draft().motion" [preview]="true" />
                }
                <view class="preview-card"><text class="preview-label">Preview</text></view>
              </view>
              <view class="tabs">
                @for (tab of sections; track tab) {
                  <pressable appSound class="option tab" [class.selected]="section() === tab"
                    accessibilityRole="button" [accessibilityState]="{ selected: section() === tab }" (press)="section.set(tab)">
                    <text class="label">{{ tab }}</text>
                  </pressable>
                }
              </view>
            </view>
            @switch (section()) {
              @case ('Designs') {
                <scroll-view class="scroller" contentContainerClass="body">
                  <text class="label" accessibilityRole="header">Window scenes</text>
                  <view class="options">
                    @for (scene of scenes; track scene.id) {
                      <pressable appSound class="option" [class.selected]="draft().background?.design === scene.id"
                        accessibilityRole="button" [disabled]="saving()" [accessibilityState]="{ selected: draft().background?.design === scene.id }"
                        (press)="chooseDesign(scene.id)">
                        <text class="label">{{ scene.label }}</text>
                      </pressable>
                    }
                  </view>
                  <pressable appSound class="option motion" [class.selected]="draft().motion"
                    accessibilityRole="switch" accessibilityLabel="Scene motion"
                    [disabled]="saving()" [accessibilityState]="{ checked: draft().motion }" (press)="toggleMotion()">
                    <text class="label">Scene motion</text>
                    <text class="hint">{{ draft().motion ? 'On' : 'Off' }}</text>
                  </pressable>
                  <text class="hint">Window scenes respect your device's Reduce Motion setting.</text>
                  <text class="label" accessibilityRole="header">Patterns</text>
                  <view class="options">
                    <pressable appSound class="option" [class.selected]="!draft().background" accessibilityRole="button"
                      [disabled]="saving()" [accessibilityState]="{ selected: !draft().background }" (press)="chooseDesign(null)">
                      <text class="label">Default</text>
                    </pressable>
                    @for (design of designs; track design.id) {
                      <pressable appSound class="option" [class.selected]="draft().background?.design === design.id"
                        accessibilityRole="button" [disabled]="saving()" [accessibilityState]="{ selected: draft().background?.design === design.id }"
                        (press)="chooseDesign(design.id)">
                        <text class="label">{{ design.label }}</text>
                      </pressable>
                    }
                  </view>
                </scroll-view>
              }
              @case ('Colors') {
                <scroll-view class="scroller" contentContainerClass="body">
                  <text class="hint">Every palette adapts to light and dark mode.</text>
                  <view class="options">
                    @for (palette of palettes; track palette.id) {
                      <pressable appSound class="option" [class.selected]="draft().background?.palette === palette.id"
                        accessibilityRole="button" [disabled]="saving()" [accessibilityState]="{ selected: draft().background?.palette === palette.id }"
                        (press)="chooseColor(palette.id)">
                        <view class="swatch" [style]="{ backgroundColor: palette.swatch }" />
                        <text class="label">{{ palette.label }}</text>
                      </pressable>
                    }
                  </view>
                </scroll-view>
              }
              @case ('Music') {
                <scroll-view class="scroller" contentContainerClass="body">
                  <text class="hint">Tap to listen. Apply to keep your choice or Cancel to go back.</text>
                  @if (sounds.ambientError()) {
                    <text class="error" accessibilityRole="alert">Couldn't play background music. Try another track.</text>
                  }
                  @for (track of tracks; track track.id) {
                    <pressable appSound class="option track" [class.selected]="draft().music === track.id"
                      accessibilityRole="button" [accessibilityLabel]="track.label" [accessibilityHint]="track.description"
                      [disabled]="saving()" [accessibilityState]="{ selected: draft().music === track.id }"
                      (press)="chooseMusic(track.id)">
                      <text class="label">{{ track.label }}</text>
                      <text class="hint">{{ track.description }}</text>
                    </pressable>
                  }
                  <text class="hint">Recordings except After Rain by Kevin MacLeod (incompetech.com). Volume adjusted and re-encoded under CC BY 4.0: https://creativecommons.org/licenses/by/4.0/</text>
                </scroll-view>
              }
            }
            <view class="footer">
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
            </view>
          </view>
        </safe-area-view>
      </modal>
    }
  `,
  styles: `
    :host { align-self: flex-end; }
    .trigger, .option, .apply { min-height: 44px; padding: 8px 13px; border-radius: 13px; justify-content: center; }
    .trigger, .option { background-color: var(--dash-soft, #efedf8); border-width: 2px; border-color: transparent; }
    .option { flex-direction: row; align-items: center; gap: 7px; }
    .selected { border-color: var(--dash-ink, #6552a8); background-color: var(--dash-surface, #e8e1ff); }
    .label { font-size: 14px; font-weight: 700; color: var(--dash-ink, #302658); }
    .overlay { flex: 1; padding: 16px; justify-content: center; align-items: center; background-color: rgba(18, 15, 33, 0.64); }
    .sheet { width: 100%; max-width: 480px; height: 94%; max-height: 760px; overflow: hidden; border-radius: 24px; background-color: var(--dash-surface, #fff); }
    .heading, .footer { padding: 14px 16px; gap: 8px; }
    .body { padding: 6px 16px 14px; gap: 10px; }
    .scroller { flex: 1; }
    .title { color: #25213b; font-size: 25px; font-weight: 800; }
    .hint { color: #625c73; font-size: 14px; }
    .preview { height: 92px; overflow: hidden; border-radius: 16px; background-color: #f3f5fc; align-items: center; justify-content: center; }
    .preview-card { padding: 10px 16px; background-color: var(--dash-primary, #6552a8); border-radius: 12px; }
    .preview-label { color: #fff; font-size: 14px; font-weight: 700; }
    .options, .actions, .tabs { flex-direction: row; flex-wrap: wrap; gap: 8px; }
    .tab { flex: 1; }
    .motion { align-self: flex-start; gap: 16px; }
    .track { flex-direction: column; align-items: flex-start; gap: 2px; }
    .actions { justify-content: flex-end; margin-top: 4px; }
    .swatch { width: 15px; height: 15px; border-radius: 8px; }
    .apply { background-color: var(--dash-primary, #6552a8); align-items: center; padding: 8px 16px; }
    .apply-label { color: #fff; font-size: 14px; font-weight: 700; }
    .error { color: #a43052; font-size: 14px; }
    @media (prefers-color-scheme: dark) {
      .sheet { background-color: var(--dash-surface, #24212f); }
      .preview { background-color: #0c1020; }
      .trigger, .option { background-color: var(--dash-soft, #393149); }
      .selected { border-color: var(--dash-ink, #c5b5ff); background-color: var(--dash-surface, #493a65); }
      .title { color: #f5f1ff; }
      .label { color: var(--dash-ink, #f5f1ff); }
      .hint { color: #b5afc3; }
      .error { color: #ffabb7; }
    }
  `,
})
export class BackgroundMenu implements OnDestroy {
  protected readonly background = inject(BackgroundService);
  protected readonly sounds = inject(SoundService);
  protected readonly designs = backgroundDesigns;
  protected readonly scenes = backgroundScenes;
  protected readonly palettes = backgroundPalettes;
  protected readonly tracks = ambientTracks;
  protected readonly sections = sections;
  protected readonly section = signal<typeof sections[number]>('Designs');
  protected readonly opened = signal(false);
  protected readonly draft = signal(this.background.preference());
  protected readonly saving = signal(false);
  protected readonly saveError = signal(false);

  protected open(): void {
    this.draft.set(this.background.preference());
    this.section.set('Designs');
    this.saveError.set(false);
    this.opened.set(true);
  }

  protected close(): void {
    if (this.saving()) return;
    this.background.musicPreview.set(null);
    this.opened.set(false);
  }

  ngOnDestroy(): void {
    if (this.opened()) this.background.musicPreview.set(null);
  }

  protected chooseDesign(design: BackgroundPreference['design'] | null): void {
    this.draft.update(choice => ({
      ...choice,
      background: design ? { design, palette: choice.background?.palette ?? this.palettes[0].id } : null,
    }));
  }

  protected chooseColor(palette: BackgroundPreference['palette']): void {
    this.draft.update(choice => ({ ...choice, background: { design: choice.background?.design ?? 'solid', palette } }));
  }

  protected toggleMotion(): void {
    this.draft.update(choice => ({ ...choice, motion: !choice.motion }));
  }

  protected chooseMusic(music: StylePreference['music']): void {
    this.draft.update(choice => ({ ...choice, music }));
    this.background.musicPreview.set(music);
  }

  protected async apply(): Promise<void> {
    if (this.saving()) return;
    this.saving.set(true);
    this.saveError.set(false);
    try {
      await this.background.save(this.draft());
      this.background.musicPreview.set(null);
      this.opened.set(false);
    } catch (error) {
      console.error('Failed to save background preference:', error);
      this.saveError.set(true);
    } finally {
      this.saving.set(false);
    }
  }
}
