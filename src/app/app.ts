import { Component, inject, signal } from '@angular/core';
import { Pressable, SafeAreaProvider, SafeAreaView, Text, View, TextInput } from '@ng-native/components';
import { StatusBar } from '@ng-native/device';
import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Element names are lowercase, and that is load-bearing rather than style: an uppercase name such
 * as <View> matches no component's selector, and the Metro transform fails the build on it.
 */
@Component({
  imports: [Pressable, SafeAreaProvider, SafeAreaView, Text, View, TextInput],
  selector: 'app-root',
  template: `
    <safe-area-provider>
      <safe-area-view class="screen">
        <view class="body">
          @if (userIsRegistered() && userIsCoupled()) {
            <text class="title">Welcome back!</text>
          }
          @else if (userIsRegistered()) {
            <text class="title">Please couple your account.</text>  
          }
          @else {
            <text class="title">You are not registered.</text>
            
            <text class="hint">Username:</text>
            <text-input [(value)]="username" />
            <pressable (press)="registerUser()">
              <text class="label">Register</text>
            </pressable>      
          }
        </view>
      </safe-area-view>
    </safe-area-provider>
  `,
  styles: `
    :host {
      flex: 1;
    }
    .screen {
      flex: 1;
      background-color: #f5f5f7;
    }
    .body {
      flex: 1;
      justify-content: center;
      gap: 12px;
      padding: 24px;
    }
    .title {
      color: #101014;
      font-size: 28px;
      font-weight: 700;
    }
    .hint {
      color: #5f5f6b;
      font-size: 15px;
    }
    pressable {
      align-items: center;
      margin-top: 8px;
      padding: 14px;
      border-radius: 10px;
      background-color: #3b6ef5;
    }
    .label {
      color: #ffffff;
      font-size: 16px;
      font-weight: 600;
    }
    @media (prefers-color-scheme: dark) {
      .screen {
        background-color: #101014;
      }
      .title {
        color: #ffffff;
      }
      .hint {
        color: #8b8b96;
      }
    }
    form {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    text-input {
      padding: 12px;
      border-radius: 8px;
      border: 1px solid #ccc;
      font-size: 16px;
      color: #101014;
      background-color: #ffffff;
    }
  `,
})
export class App {
  protected readonly userIsRegistered = signal(false);
  protected readonly userIsCoupled = signal(false);

  protected readonly username = signal('');

  constructor() {
    this.checkUserStatus();
  }
  
  private async checkUserStatus() {
    const value = await AsyncStorage.getItem('userIsRegistered');
    this.userIsRegistered.set(value === 'true');

    const coupledValue = await AsyncStorage.getItem('userIsCoupled');
    this.userIsCoupled.set(coupledValue === 'true');
  }

   async registerUser() {
    const username = this.username();
    if (username) {
      await AsyncStorage.setItem('userIsRegistered', 'true');
      this.userIsRegistered.set(true);
    }
  }
}
