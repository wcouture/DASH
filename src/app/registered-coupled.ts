import { Component, OnInit, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { SafeAreaProvider, SafeAreaView, Text, View } from '@ng-native/components';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Couple } from '../models/Couple';
import { User } from '../models/User';

@Component({
  imports: [SafeAreaProvider, SafeAreaView, Text, View],
  selector: 'app-registered-coupled',
  template: `
    <safe-area-provider>
      <safe-area-view class="screen">
        <view class="body">
          <text class="title">Your Partner</text>
          <view class="user-info">
            @if (currentUserName()) {
              <view class="user-item">
                <text class="label">You</text>
                <text class="name">{{ currentUserName() }}</text>
              </view>
            }
            @if (partnerName()) {
              <view class="user-item">
                <text class="label">Partner</text>
                <text class="name">{{ partnerName() }}</text>
              </view>
            }
            @if (!currentUserName() || !partnerName()) {
              <text class="loading">Loading partner information...</text>
            }
          </view>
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
      margin-bottom: 24px;
    }
    .user-info {
      gap: 16px;
    }
    .user-item {
      background-color: #ffffff;
      border-radius: 8px;
      padding: 16px;
      gap: 8px;
    }
    .label {
      color: #666666;
      font-size: 12px;
      font-weight: 500;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    .name {
      color: #101014;
      font-size: 18px;
      font-weight: 600;
    }
    .loading {
      color: #666666;
      font-size: 16px;
      text-align: center;
      margin-top: 24px;
    }
    @media (prefers-color-scheme: dark) {
      .screen {
        background-color: #101014;
      }
      .title {
        color: #ffffff;
      }
      .user-item {
        background-color: #1f1f23;
      }
      .label {
        color: #999999;
      }
      .name {
        color: #ffffff;
      }
      .loading {
        color: #999999;
      }
    }
  `,
})
export class RegisteredCoupledView implements OnInit {
  currentUserName = signal<string | null>(null);
  partnerName = signal<string | null>(null);
  private currentUserId: string | null = null;

  constructor(private http: HttpClient) {}

  ngOnInit(): void {
    this.loadPartnerInfo();
  }

  private async loadPartnerInfo(): Promise<void> {
    try {
      this.currentUserId = await AsyncStorage.getItem('userId');
      const coupleId = await AsyncStorage.getItem('userCoupleId');

      if (!this.currentUserId || !coupleId) {
        console.error('User ID or Couple ID not found in storage');
        return;
      }

      const couple = await this.fetchCouple(coupleId);
      if (!couple) return;

      const partnerId = couple.User1Id === this.currentUserId ? couple.User2Id : couple.User1Id;

      await Promise.all([
        this.loadCurrentUserInfo(),
        this.loadPartnerInfo2(partnerId),
      ]);
    } catch (err) {
      console.error('Error loading partner info:', err);
    }
  }

  private fetchCouple(coupleId: string): Promise<Couple | null> {
    return new Promise((resolve) => {
      this.http
        .get<Couple>(`https://dash.willc-dev.net/couple?id=${coupleId}`)
        .subscribe({
          next: (couple) => resolve(couple),
          error: (err) => {
            console.error('Failed to fetch couple:', err);
            resolve(null);
          },
        });
    });
  }

  private async loadCurrentUserInfo(): Promise<void> {
    if (!this.currentUserId) return;

    try {
      const user = await new Promise<User>((resolve) => {
        this.http
          .get<User>(`https://dash.willc-dev.net/user?id=${this.currentUserId}`)
          .subscribe({
            next: (user) => resolve(user),
            error: (err) => {
              console.error('Failed to fetch current user:', err);
              resolve(null as unknown as User);
            },
          });
      });

      if (user) {
        this.currentUserName.set(user.Name);
      }
    } catch (err) {
      console.error('Error loading current user info:', err);
    }
  }

  private async loadPartnerInfo2(partnerId: string): Promise<void> {
    try {
      const user = await new Promise<User>((resolve) => {
        this.http
          .get<User>(`https://dash.willc-dev.net/user?id=${partnerId}`)
          .subscribe({
            next: (user) => resolve(user),
            error: (err) => {
              console.error('Failed to fetch partner:', err);
              resolve(null as unknown as User);
            },
          });
      });

      if (user) {
        this.partnerName.set(user.Name);
      }
    } catch (err) {
      console.error('Error loading partner info:', err);
    }
  }
}
