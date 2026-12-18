import { Component, Output, EventEmitter, signal } from '@angular/core';
import { Pressable, SafeAreaProvider, SafeAreaView, Text, TextInput, View } from '@ng-native/components';
import AsyncStorage from '@react-native-async-storage/async-storage';

@Component({
  imports: [Pressable, SafeAreaProvider, SafeAreaView, Text, TextInput, View],
  selector: 'app-unregistered',
  template: `
    <safe-area-provider>
      <safe-area-view class="screen">
        <view class="body">
          <text class="title">You are not registered.</text>
          
          <text class="hint">Username:</text>
          <text-input [(value)]="username" />
          <pressable (press)="registerUser()" accessibilityRole="button">
            <text class="label">Register</text>
          </pressable>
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
export class UnregisteredView {
  protected readonly username = signal('');
  @Output() userRegistered = new EventEmitter<void>();

  async registerUser() {    
    const username = this.username();
    const user = {
      name: username,
      userId: "0"
    }

    const response = await fetch('https://dash.willc-dev.net/user', {
      method: "POST",
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(user)
    });
    
    if (!response.ok) {
      const errorText = await response.text();
      console.error("Error response:", errorText);
    }

    if (response.ok) {
      const responseData = await response.json();
      await AsyncStorage.setItem('userId', responseData.userId.toString());
      this.userRegistered.emit();
    }
  }
}
