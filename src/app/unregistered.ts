import { Component, Output, EventEmitter, signal } from '@angular/core';
import { Pressable, SafeAreaProvider, SafeAreaView, Text, TextInput, View, Modal } from '@ng-native/components';
import AsyncStorage from '@react-native-async-storage/async-storage';

@Component({
  imports: [Pressable, SafeAreaProvider, SafeAreaView, Text, TextInput, View, Modal],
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

      <modal [visible]="showSuccessModal()" [transparent]="true" animationType="fade">
        <view class="modal-overlay">
          <view class="modal-content">
            <text class="success-icon">✓</text>
            <text class="modal-title">Registration Successful</text>
            <view class="user-details">
              <view class="detail-row">
                <text class="detail-label">Name:</text>
                <text class="detail-value">{{ registeredUserName() }}</text>
              </view>
              <view class="detail-row">
                <text class="detail-label">ID:</text>
                <text class="detail-value">{{ registeredUserId() }}</text>
              </view>
            </view>
            <pressable (press)="closeModal()" accessibilityRole="button" class="modal-button">
              <text class="modal-button-text">Continue</text>
            </pressable>
          </view>
        </view>
      </modal>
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
    .modal-overlay {
      flex: 1;
      background-color: rgba(0, 0, 0, 0.5);
      justify-content: center;
      align-items: center;
      padding: 24px;
    }
    .modal-content {
      background-color: #ffffff;
      border-radius: 16px;
      padding: 32px 24px;
      gap: 16px;
      align-items: center;
    }
    .success-icon {
      font-size: 48px;
      color: #34c759;
      font-weight: 700;
    }
    .modal-title {
      font-size: 20px;
      font-weight: 600;
      color: #101014;
      text-align: center;
    }
    .user-details {
      width: 100%;
      gap: 12px;
      margin: 16px 0;
      background-color: #f5f5f7;
      border-radius: 12px;
      padding: 16px;
    }
    .detail-row {
      flex-direction: row;
      justify-content: space-between;
      gap: 12px;
    }
    .detail-label {
      color: #666666;
      font-size: 14px;
      font-weight: 500;
      flex: 1;
    }
    .detail-value {
      color: #101014;
      font-size: 14px;
      font-weight: 600;
      text-align: right;
      flex: 1;
    }
    .modal-button {
      background-color: #3b6ef5;
      border-radius: 10px;
      padding: 14px 32px;
      width: 100%;
      align-items: center;
      margin-top: 8px;
    }
    .modal-button-text {
      color: #ffffff;
      font-size: 16px;
      font-weight: 600;
    }
    @media (prefers-color-scheme: dark) {
      .modal-overlay {
        background-color: rgba(0, 0, 0, 0.7);
      }
      .modal-content {
        background-color: #1f1f23;
      }
      .modal-title {
        color: #ffffff;
      }
      .user-details {
        background-color: #2f2f33;
      }
      .detail-label {
        color: #999999;
      }
      .detail-value {
        color: #ffffff;
      }
    }
  `,
})
export class UnregisteredView {
  protected readonly username = signal('');
  protected readonly showSuccessModal = signal(false);
  protected readonly registeredUserName = signal('');
  protected readonly registeredUserId = signal('');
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

      await AsyncStorage.setItem('userId', responseData.UserId.toString());
      this.registeredUserName.set(responseData.Name);
      this.registeredUserId.set(responseData.UserId.toString());
      this.showSuccessModal.set(true);
    }
  }

  closeModal() {
    this.showSuccessModal.set(false);
    this.username.set('');
    this.userRegistered.emit();
  }
}
