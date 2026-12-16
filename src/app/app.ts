import { Component, signal } from '@angular/core';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { RegisteredCoupledView } from './registered-coupled';
import { RegisteredUncoupledView } from './registered-uncoupled';
import { UnregisteredView } from './unregistered';

@Component({
  imports: [RegisteredCoupledView, RegisteredUncoupledView, UnregisteredView],
  selector: 'app-root',
  template: `
    @if (userIsRegistered() && userIsCoupled()) {
      <app-registered-coupled />
    }
    @else if (userIsRegistered()) {
      <app-registered-uncoupled (userCoupled)="checkUserStatus()" />
    }
    @else {
      <app-unregistered (userRegistered)="checkUserStatus()" />
    }
  `,
  host: { style: 'flex: 1' },
})
export class App {
  protected readonly userIsRegistered = signal(false);
  protected readonly userIsCoupled = signal(false);

  constructor() {
    this.checkUserStatus();
  }
  
  protected async checkUserStatus() {
    const value = await AsyncStorage.getItem('userId');
    this.userIsRegistered.set(value !== null);

    const coupledValue = await AsyncStorage.getItem('userCoupleId');
    this.userIsCoupled.set(coupledValue !== null);
  }
}
