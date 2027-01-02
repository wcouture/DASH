import { Component, output, signal } from '@angular/core';
import { Pressable, SafeAreaProvider, SafeAreaView, ScrollView, Text, TextInput, View, Modal } from '@ng-native/components';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { environment } from '../environment';
import { User } from '../models/User';
import { SoundFeedbackDirective, SoundService } from '../services/SoundService';
import { BackgroundSurfaceDirective } from './shared/app-backdrop';
import { BackgroundMenu } from './shared/background-menu';

@Component({
  imports: [Pressable, SafeAreaProvider, SafeAreaView, ScrollView, Text, TextInput, View, Modal, SoundFeedbackDirective, BackgroundSurfaceDirective, BackgroundMenu],
  selector: 'app-unregistered',
  template: `
    <safe-area-provider>
      <safe-area-view class="screen" testID="registration-screen" appBackgroundSurface>
        <scroll-view class="scroll" [contentContainerStyle]="{ flexGrow: 1 }" keyboardShouldPersistTaps="handled" [automaticallyAdjustKeyboardInsets]="true">
        <view class="body">
          <view class="brand-row">
            <view class="brand-mark"><text class="brand-symbol">✦</text></view>
            <text class="brand-name">DASH</text>
            <app-background-menu />
          </view>

          <view class="intro">
            <text class="title" accessibilityRole="header">Create your profile</text>
          </view>

          <view class="card">
            <text class="eyebrow">STEP {{ step() }} OF 2</text>
            @if (step() === 1) {
              <text class="card-title">First name</text>
              <text-input class="name-input" [(value)]="firstName" accessibilityLabel="First name"
                placeholder="Enter your first name" autoComplete="given-name" autoCapitalize="words"
                returnKeyType="next" (submitEditing)="next()" />
              <pressable appSound (press)="next()" accessibilityRole="button" class="primary-button"
                [disabled]="!firstName().trim()" [accessibilityState]="{ disabled: !firstName().trim() }">
                <text class="button-label">Next</text>
              </pressable>
            } @else {
              <text class="card-title">Last name</text>
              <text-input class="name-input" [(value)]="lastName" accessibilityLabel="Last name"
                placeholder="Enter your last name" autoComplete="family-name" autoCapitalize="words"
                returnKeyType="done" [editable]="!registering()" (submitEditing)="registerUser()" />
              @if (registrationFailed()) {
                <text class="feedback" accessibilityRole="alert">Couldn't create your profile. Please try again.</text>
              }
              <pressable appSound (press)="registerUser()" accessibilityRole="button" class="primary-button"
                [disabled]="!lastName().trim() || registering()"
                [accessibilityState]="{ disabled: !lastName().trim() || registering() }">
                <text class="button-label">{{ registering() ? 'Creating profile…' : 'Create profile' }}</text>
              </pressable>
              <pressable appSound (press)="step.set(1)" accessibilityRole="button" class="back-button" [disabled]="registering()">
                <text class="eyebrow">Back</text>
              </pressable>
            }
          </view>
        </view>
        </scroll-view>
      </safe-area-view>

      <modal [visible]="showSuccessModal()" [transparent]="true" animationType="fade" (requestClose)="closeModal()">
        <view class="modal-overlay">
          <view class="modal-content">
            <view class="success-badge"><text class="success-icon">✓</text></view>
            <text class="modal-title">You're all set</text>
            <text class="modal-description">Next up: connect with your partner.</text>
            <pressable appSound (press)="closeModal()" accessibilityRole="button" class="primary-button modal-button">
              <text class="button-label">Continue</text>
            </pressable>
          </view>
        </view>
      </modal>
    </safe-area-provider>
  `,
  styles: `
    :host { flex: 1; }
    .screen { flex: 1; background-color: #f7f5f1; }
    .scroll { flex: 1; }
    .body { flex: 1; justify-content: center; padding: 24px; gap: 28px; }
    .brand-row { flex-direction: row; align-items: center; gap: 10px; }
    .brand-mark { width: 38px; height: 38px; border-radius: 13px; align-items: center; justify-content: center; background-color: var(--dash-primary, #242046); }
    .brand-symbol { color: #e3dcff; font-size: 21px; }
    .brand-name { color: #242046; font-size: 15px; font-weight: 800; letter-spacing: 3px; flex: 1; }
    .intro { gap: 12px; animation: reveal 400ms ease-out; }
    .eyebrow { color: var(--dash-ink, #6b59b4); font-size: 11px; font-weight: 800; letter-spacing: 1.7px; }
    .title { color: #25213b; font-size: 37px; line-height: 43px; font-weight: 800; letter-spacing: -1px; }
    .card { background-color: var(--dash-surface, #ffffff); border-width: 1px; border-color: var(--dash-outline, #eae6f0); border-radius: 24px; padding: 22px; gap: 16px; animation: reveal 500ms ease-out; }
    .card-title { color: #25213b; font-size: 21px; font-weight: 700; }
    .name-input { color: #25213b; background-color: var(--dash-soft, #f8f7fa); border-width: 1px; border-color: var(--dash-outline, #e9e6ef); border-radius: 14px; padding: 15px; font-size: 16px; transition: border-color 180ms ease, background-color 180ms ease; }
    .name-input:focus { border-color: var(--dash-ink, #8c78d5); }
    .primary-button { min-height: 56px; padding: 16px 18px; border-radius: 15px; background-color: var(--dash-primary, #6552a8); justify-content: center; align-items: center; transition: transform 160ms ease, opacity 160ms ease; }
    .primary-button:active { transform: scale(0.97); opacity: 0.85; }
    .primary-button:disabled { opacity: 0.55; }
    .button-label { color: #ffffff; font-size: 15px; font-weight: 700; }
    .back-button { min-height: 44px; align-items: center; justify-content: center; border-radius: 15px; background-color: var(--dash-soft, transparent); }
    .feedback { color: #b14356; font-size: 13px; line-height: 19px; }
    .modal-overlay { flex: 1; background-color: rgba(25, 20, 42, 0.65); justify-content: center; align-items: center; padding: 24px; }
    .modal-content { width: 100%; max-width: 420px; background-color: var(--dash-surface, #ffffff); border-radius: 26px; padding: 26px; gap: 14px; align-items: center; }
    .success-badge { width: 62px; height: 62px; border-radius: 22px; background-color: #e8f4ed; align-items: center; justify-content: center; }
    .success-icon { font-size: 30px; color: #388963; font-weight: 700; }
    .modal-title { font-size: 26px; font-weight: 800; color: #25213b; text-align: center; }
    .modal-description { color: #777285; font-size: 14px; line-height: 21px; text-align: center; }
    .modal-button { width: 100%; }
    @keyframes reveal {
      from { opacity: 0; transform: translateY(10px); }
      to { opacity: 1; transform: translateY(0); }
    }
    @media (prefers-color-scheme: dark) {
      .screen { background-color: #15131d; }
      .brand-mark { background-color: var(--dash-soft, #ded5ff); }
      .brand-symbol { color: var(--dash-ink, #3e315f); }
      .brand-name, .title, .card-title, .modal-title { color: #f5f1ff; }
      .eyebrow { color: var(--dash-ink, #c5b5ff); }
      .modal-description { color: #b5afc3; }
      .card, .modal-content { background-color: var(--dash-surface, #24212f); border-color: var(--dash-outline, #383344); }
      .name-input { color: #f5f1ff; background-color: var(--dash-soft, #1b1924); border-color: var(--dash-outline, #464052); }
      .name-input:focus { border-color: var(--dash-ink, #b5a2ff); }
      .primary-button { background-color: var(--dash-primary, #7965bd); }
      .feedback { color: #ffabb7; }
      .success-badge { background-color: #203d32; }
      .success-icon { color: #85d8a8; }
    }
    @media (prefers-reduced-motion: reduce) {
      .primary-button, .name-input { transition: none; }
      .primary-button:active { transform: none; }
      .intro, .card { animation: none; }
    }
  `,
})
export class UnregisteredView {
  constructor(private sounds: SoundService) {}
  protected readonly step = signal<1 | 2>(1);
  protected readonly firstName = signal('');
  protected readonly lastName = signal('');
  protected readonly showSuccessModal = signal(false);
  protected readonly registering = signal(false);
  protected readonly registrationFailed = signal(false);
  readonly userRegistered = output<void>();

  protected next(): void {
    if (this.firstName().trim()) this.step.set(2);
  }

  protected async registerUser(): Promise<void> {
    const first = this.firstName().trim();
    const last = this.lastName().trim();
    if (this.registering() || this.showSuccessModal() || !first || !last) return;

    this.registering.set(true);
    this.registrationFailed.set(false);
    try {
      const response = await fetch(`${environment.apiUrl}/user`, {
        method: "POST",
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ name: `${first} ${last}`, userId: 0 }),
      });

      if (!response.ok) {
        throw new Error(`Create profile returned HTTP ${response.status}`);
      }

      const responseData: User = await response.json();
      await AsyncStorage.setItem('userId', responseData.userId.toString());
      this.showSuccessModal.set(true);
      this.sounds.success();
    } catch (error) {
      this.registrationFailed.set(true);
      console.error('Failed to create profile:', error);
    } finally {
      this.registering.set(false);
    }
  }

  closeModal() {
    this.showSuccessModal.set(false);
    this.userRegistered.emit();
  }
}
