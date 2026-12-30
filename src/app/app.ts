import { Component, signal } from '@angular/core';
import { Text } from '@ng-native/components';
import AsyncStorage from '@react-native-async-storage/async-storage';
import appConfig from '../../app.json';
import { RegisteredCoupledView } from './registered-coupled';
import { RegisteredUncoupledView } from './registered-uncoupled';
import { UnregisteredView } from './unregistered';

@Component({
  imports: [Text, RegisteredCoupledView, RegisteredUncoupledView, UnregisteredView],
  selector: 'app-root',
  template: `
    @if (startupError()) {
      <text>Unable to initialize the app. Please restart it.</text>
    }
    @else if (initialized()) {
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
  protected readonly userIsRegistered = signal(false);
  protected readonly userIsCoupled = signal(false);
  protected readonly initialized = signal(false);
  protected readonly startupError = signal(false);

  constructor() {
    void this.initialize();
  }

  private async initialize() {
    try {
      const version = appConfig.expo.version;
      const storedVersion = await AsyncStorage.getItem('appVersion');
      if (storedVersion !== version) {
        await AsyncStorage.removeItem('userId');
        await AsyncStorage.removeItem('userCoupleId');
        await AsyncStorage.setItem('appVersion', version);
      }
      await this.checkUserStatus();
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
