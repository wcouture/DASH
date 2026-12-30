import { Component, Output, EventEmitter, signal } from '@angular/core';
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
            <text class="eyebrow">A LITTLE CLOSER, EVERY DAY</text>
            <text class="title">Good things start together.</text>
            <text class="description">Create your profile and make space for more moments that matter.</text>
            <text class="registration-status">You are not registered.</text>
          </view>

          <view class="card">
            <view class="card-heading">
              <view class="step-badge"><text class="step-number">01</text></view>
              <view class="heading-copy">
                <text class="card-title">Let's get to know you</text>
                <text class="card-description">First, tell us what to call you.</text>
              </view>
            </view>
            <text class="field-label">YOUR NAME</text>
            <text-input class="name-input" [(value)]="username" accessibilityLabel="Username" placeholder="Enter your name" />
            <pressable appSound (press)="registerUser()" accessibilityRole="button" accessibilityLabel="Register" class="primary-button">
              <text class="button-label">{{ registering() ? 'Creating profile…' : 'Create my profile' }}</text>
              <text class="button-arrow">→</text>
            </pressable>
            @if (registrationFailed()) {
              <text class="feedback">Couldn't create your profile. Please try again.</text>
            }
          </view>
          <text class="footer-note">A space for the two of you, made yours.</text>
        </view>
        </scroll-view>
      </safe-area-view>

      <modal [visible]="showSuccessModal()" [transparent]="true" animationType="fade">
        <view class="modal-overlay">
          <view class="modal-content">
            <view class="success-badge"><text class="success-icon">✓</text></view>
            <text class="eyebrow">YOU'RE ALL SET</text>
            <text class="modal-title">Welcome to DASH.</text>
            <text class="modal-description">Your profile is ready. Next up: finding your person.</text>
            <view class="user-details">
              <view class="detail-row">
                <text class="detail-label">Name</text>
                <text class="detail-value">{{ registeredUserName() }}</text>
              </view>
              <view class="detail-row">
                <text class="detail-label">ID</text>
                <text class="detail-value">{{ registeredUserId() }}</text>
              </view>
            </view>
            <pressable appSound (press)="closeModal()" accessibilityRole="button" class="primary-button modal-button">
              <text class="button-label">Continue</text><text class="button-arrow">→</text>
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
    .brand-mark { width: 38px; height: 38px; border-radius: 13px; align-items: center; justify-content: center; background-color: #242046; }
    .brand-symbol { color: #e3dcff; font-size: 21px; }
    .brand-name { color: #242046; font-size: 15px; font-weight: 800; letter-spacing: 3px; flex: 1; }
    .intro { gap: 12px; animation: reveal 400ms ease-out; }
    .eyebrow { color: #6b59b4; font-size: 11px; font-weight: 800; letter-spacing: 1.7px; }
    .title { color: #25213b; font-size: 37px; line-height: 43px; font-weight: 800; letter-spacing: -1px; }
    .description { color: #777285; font-size: 16px; line-height: 24px; }
    .registration-status { color: #777285; font-size: 12px; }
    .card { background-color: #ffffff; border-width: 1px; border-color: #eae6f0; border-radius: 24px; padding: 22px; gap: 16px; animation: reveal 500ms ease-out; }
    .card-heading { flex-direction: row; align-items: center; gap: 12px; margin-bottom: 4px; }
    .step-badge { width: 42px; height: 42px; border-radius: 15px; align-items: center; justify-content: center; background-color: #efeafa; }
    .step-number { color: #6b59b4; font-size: 13px; font-weight: 800; }
    .heading-copy { flex: 1; gap: 4px; }
    .card-title { color: #25213b; font-size: 17px; font-weight: 700; }
    .card-description { color: #858091; font-size: 13px; }
    .field-label { color: #777187; font-size: 11px; font-weight: 800; letter-spacing: 1.2px; }
    .name-input { color: #25213b; background-color: #f8f7fa; border-width: 1px; border-color: #e9e6ef; border-radius: 14px; padding: 15px; font-size: 16px; transition: border-color 180ms ease, background-color 180ms ease; }
    .name-input:focus { border-color: #8c78d5; }
    .primary-button { min-height: 56px; padding: 16px 18px; border-radius: 15px; background-color: #6552a8; flex-direction: row; justify-content: space-between; align-items: center; transition: transform 160ms ease, opacity 160ms ease, background-color 160ms ease; }
    .primary-button:active { transform: scale(0.97); opacity: 0.85; }
    .button-label { color: #ffffff; font-size: 15px; font-weight: 700; }
    .button-arrow { color: #ffffff; font-size: 21px; font-weight: 600; }
    .feedback { color: #b14356; font-size: 13px; line-height: 19px; }
    .footer-note { color: #9993a2; font-size: 12px; text-align: center; }
    .modal-overlay { flex: 1; background-color: rgba(25, 20, 42, 0.65); justify-content: center; align-items: center; padding: 24px; }
    .modal-content { width: 100%; max-width: 420px; background-color: #ffffff; border-radius: 26px; padding: 26px; gap: 14px; align-items: center; }
    .success-badge { width: 62px; height: 62px; border-radius: 22px; background-color: #e8f4ed; align-items: center; justify-content: center; }
    .success-icon { font-size: 30px; color: #388963; font-weight: 700; }
    .modal-title { font-size: 26px; font-weight: 800; color: #25213b; text-align: center; }
    .modal-description { color: #777285; font-size: 14px; line-height: 21px; text-align: center; }
    .user-details { width: 100%; gap: 12px; margin: 6px 0; background-color: #f8f7fa; border-radius: 16px; padding: 16px; }
    .detail-row { flex-direction: row; justify-content: space-between; gap: 12px; }
    .detail-label { color: #858091; font-size: 14px; flex: 1; }
    .detail-value { color: #25213b; font-size: 14px; font-weight: 700; text-align: right; flex: 1; }
    .modal-button { width: 100%; }
    @keyframes reveal {
      from { opacity: 0; transform: translateY(10px); }
      to { opacity: 1; transform: translateY(0); }
    }
    @media (prefers-color-scheme: dark) {
      .screen { background-color: #15131d; }
      .brand-mark { background-color: #ded5ff; }
      .brand-symbol { color: #3e315f; }
      .brand-name, .title, .card-title, .modal-title, .detail-value { color: #f5f1ff; }
      .eyebrow { color: #c5b5ff; }
      .description, .modal-description { color: #b5afc3; }
      .registration-status { color: #b5afc3; }
      .card, .modal-content { background-color: #24212f; border-color: #383344; }
      .step-badge { background-color: #393149; }
      .step-number { color: #d3c5ff; }
      .card-description, .field-label, .detail-label { color: #b3aabd; }
      .name-input, .user-details { color: #f5f1ff; background-color: #1b1924; border-color: #464052; }
      .name-input:focus { border-color: #b5a2ff; }
      .primary-button { background-color: #7965bd; }
      .feedback { color: #ffabb7; }
      .footer-note { color: #9c94aa; }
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
  protected readonly username = signal('');
  protected readonly showSuccessModal = signal(false);
  protected readonly registeredUserName = signal('');
  protected readonly registeredUserId = signal('');
  protected readonly registering = signal(0);
  protected readonly registrationFailed = signal(false);
  @Output() userRegistered = new EventEmitter<void>();

  async registerUser() {    
    const username = this.username();
    const user = {
      name: username,
      userId: 0
    }

    this.registering.update(count => count + 1);
    this.registrationFailed.set(false);
    try {
      const response = await fetch(`${environment.apiUrl}/user`, {
        method: "POST",
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(user)
      });

      if (!response.ok) {
        this.registrationFailed.set(true);
        const errorText = await response.text();
        console.error("Error response:", errorText);
      }

      if (response.ok) {
        const responseData: User = await response.json();

        await AsyncStorage.setItem('userId', responseData.userId.toString());
        this.registeredUserName.set(responseData.name);
        this.registeredUserId.set(responseData.userId.toString());
        this.showSuccessModal.set(true);
        this.sounds.success();
      }
    } catch (error) {
      this.registrationFailed.set(true);
      throw error;
    } finally {
      this.registering.update(count => count - 1);
    }
  }

  closeModal() {
    this.showSuccessModal.set(false);
    this.username.set('');
    this.userRegistered.emit();
  }
}
