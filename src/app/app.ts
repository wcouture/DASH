import { Component, inject, signal } from '@angular/core';
import { Text } from '@ng-native/components';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BackgroundService } from '../services/BackgroundService';
import { RegisteredCoupledView } from './registered-coupled';
import { RegisteredUncoupledView } from './registered-uncoupled';
import { UnregisteredView } from './unregistered';
import { AppBackdrop } from './shared/app-backdrop';

@Component({
  imports: [Text, RegisteredCoupledView, RegisteredUncoupledView, UnregisteredView, AppBackdrop],
  selector: 'app-root',
  template: `
    @if (startupError()) {
      <text>Unable to initialize the app. Please restart it.</text>
    }
    @else if (initialized()) {
      @if (background.preference(); as preference) {
        <app-backdrop [preference]="preference" />
      }
      @if (userIsRegistered() && userIsCoupled()) {
        <app-registered-coupled />
      }
      @else if (userIsRegistered()) {
        <app-registered-uncoupled (userCoupled)="checkUserStatus()" />
      }
      @else {
        <app-unregistered (userRegistered)="checkUserStatus()" />
      }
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

  constructor() {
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
