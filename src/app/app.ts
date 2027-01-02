import { Component, computed, effect, inject, signal } from '@angular/core';
import { Text, View } from '@ng-native/components';
import { AppState } from '@ng-native/device';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BackgroundService } from '../services/BackgroundService';
import { SoundService } from '../services/SoundService';
import { RegisteredCoupledView } from './registered-coupled';
import { RegisteredUncoupledView } from './registered-uncoupled';
import { UnregisteredView } from './unregistered';
import { AppBackdrop } from './shared/app-backdrop';
import { AppearanceTheme } from './shared/appearance-theme';
import { BlinkerReminder } from './shared/blinker-reminder';

@Component({
  imports: [Text, View, RegisteredCoupledView, RegisteredUncoupledView, UnregisteredView, AppBackdrop, AppearanceTheme, BlinkerReminder],
  selector: 'app-root',
  template: `
    @if (startupError()) {
      <text>Unable to initialize the app. Please restart it.</text>
    }
    @else if (initialized()) {
      <view style="flex: 1" [appTheme]="background.preference().background?.palette ?? null">
        @if (background.preference().background; as preference) {
          <app-backdrop [preference]="preference" [motion]="background.preference().motion" />
        }
        @if (userIsRegistered() && userIsCoupled()) {
          <app-registered-coupled (userOrCoupleChanged)="checkUserStatus()" />
        }
        @else if (userIsRegistered()) {
          <app-registered-uncoupled (userCoupled)="checkUserStatus()" />
        }
        @else {
          <app-unregistered (userRegistered)="checkUserStatus()" />
        }
        <app-blinker-reminder />
      </view>
    }
  `,
  host: { style: 'flex: 1' },
})
export class App {
  protected readonly background = inject(BackgroundService);
  protected readonly userIsRegistered = signal(false);
  protected readonly userIsCoupled = signal(false);
  protected readonly initialized = signal(false);
  protected readonly startupError = signal(false);
  private readonly appState = inject(AppState);
  private readonly sounds = inject(SoundService);
  private readonly activeTrack = computed(() => this.initialized() && this.appState.active()
    ? this.background.musicPreview() ?? this.background.preference().music
    : 'off');

  constructor() {
    effect(() => { void this.sounds.setAmbient(this.activeTrack()); });
    void this.initialize();
  }

  private async initialize() {
    try {
      await this.checkUserStatus();
      await this.background.load();
      this.initialized.set(true);
    } catch (error) {
      console.error('Failed to initialize app:', error);
      this.startupError.set(true);
    }
  }
  
  protected async checkUserStatus() {
    const value = await AsyncStorage.getItem('userId');
    this.userIsRegistered.set(value !== null);

    const coupledValue = await AsyncStorage.getItem('userCoupleId');
    this.userIsCoupled.set(coupledValue !== null);
  }
}
