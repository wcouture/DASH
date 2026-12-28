import { Component, OnInit, Output, EventEmitter, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { CommonModule } from '@angular/common';
import { Pressable, SafeAreaProvider, SafeAreaView, Text, View, ScrollView } from '@ng-native/components';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { User } from '../models/User';
import { Couple } from '../models/Couple';
import { CoupleRequest } from '../models/CoupleRequest';

@Component({
  imports: [Pressable, SafeAreaProvider, SafeAreaView, Text, View, ScrollView, CommonModule],
  selector: 'app-registered-uncoupled',
  template: `
    <safe-area-provider>
      <safe-area-view class="screen">
        <view class="body">
          <text class="title">Select a user to couple your account</text>
          <scroll-view class="list-container">
            @for (user of users(); track user.UserId) {
              @if (!isCurrentUser(user.UserId)) {
                <pressable (press)="sendCoupleRequest(user)" class="user-item" accessibilityRole="button">
                  <text class="user-name">{{ user.Name }}</text>
                </pressable>
              }
            }
          </scroll-view>

          <text class="subtitle">Incoming couple requests</text>
          <scroll-view class="list-container">
            @for (request of coupleRequests(); track request.RequestId) {
              <pressable (press)="createCouple(request)" class="request-item" accessibilityRole="button">
                <text class="request-name">{{ request.UserName }}</text>
              </pressable>
            }
          </scroll-view>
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
      gap: 12px;
      padding: 24px;
    }
    .title {
      color: #101014;
      font-size: 28px;
      font-weight: 700;
      margin-bottom: 12px;
    }
    .subtitle {
      color: #101014;
      font-size: 18px;
      font-weight: 600;
      margin-top: 20px;
      margin-bottom: 8px;
    }
    .list-container {
      flex: 1;
    }
    .user-item {
      padding: 16px;
      background-color: #ffffff;
      border-radius: 12px;
      margin-bottom: 8px;
      border-left-width: 4px;
      border-left-color: #3b6ef5;
    }
    .user-item:active {
      opacity: 0.7;
    }
    .user-name {
      color: #101014;
      font-size: 16px;
      font-weight: 500;
    }
    .request-item {
      padding: 16px;
      background-color: #e8f0ff;
      border-radius: 12px;
      margin-bottom: 8px;
      border-left-width: 4px;
      border-left-color: #3b6ef5;
    }
    .request-item:active {
      opacity: 0.7;
    }
    .request-name {
      color: #3b6ef5;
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
      .subtitle {
        color: #ffffff;
      }
      .user-item {
        background-color: #1f1f23;
        border-left-color: #6fa3ff;
      }
      .user-name {
        color: #ffffff;
      }
      .request-item {
        background-color: #1a2847;
        border-left-color: #6fa3ff;
      }
      .request-name {
        color: #6fa3ff;
      }
    }
  `,
})
export class RegisteredUncoupledView implements OnInit {
  users = signal<User[]>([]);
  coupleRequests = signal<CoupleRequest[]>([]);
  currentUserId = signal<string | null>(null);
  @Output() userCoupled = new EventEmitter<void>();

  constructor(private http: HttpClient) {}

  ngOnInit(): void {
    this.loadCurrentUserId();
    this.loadUsers();
    this.loadCoupleRequests();
  }

  private async loadCurrentUserId(): Promise<void> {
    try {
      const userId = await AsyncStorage.getItem('userId');
      this.currentUserId.set(userId);
    } catch (err) {
      console.error('Error loading current user ID:', err);
    }
  }

  private loadUsers(): void {
    this.http
      .get<User[]>('https://dash.willc-dev.net/users')
      .subscribe({
        next: (users) => this.users.set(users),
        error: (err) => console.error('Failed to fetch users:', err),
      });
  }

  private async loadCoupleRequests(): Promise<void> {
    try {
      const userId = await AsyncStorage.getItem('userId');
      if (!userId) {
        console.error('User ID not found in storage');
        return;
      }

      this.http
        .get<CoupleRequest[]>(`https://dash.willc-dev.net/request/${userId}`)
        .subscribe({
          next: (requests) => this.coupleRequests.set(requests),
          error: (err) => console.error('Failed to fetch couple requests:', err),
        });
    } catch (err) {
      console.error('Error loading couple requests:', err);
    }
  }

  async sendCoupleRequest(selectedUser: User): Promise<void> {
    try {
      const userIdFrom = await AsyncStorage.getItem('userId');
      if (!userIdFrom) {
        console.error('User ID not found in storage');
        return;
      }

      const params = new URLSearchParams({
        userIdFrom,
        userIdTo: selectedUser.UserId,
      });

      const response = await fetch(
        `https://dash.willc-dev.net/request/send?${params}`,
        { method: 'POST' }
      );

      if (response.ok) {
        console.log(`Successfully sent couple request to ${selectedUser.Name}`);
      } else {
        console.error('Failed to send couple request');
      }
    } catch (err) {
      console.error('Error sending couple request:', err);
    }
  }

  async createCouple(request: CoupleRequest): Promise<void> {
    try {
      const currentUserId = await AsyncStorage.getItem('userId');
      if (!currentUserId) {
        console.error('User ID not found in storage');
        return;
      }

      const couple: Couple = {
        CoupleId: '0',
        User1Id: currentUserId,
        User2Id: request.UserIdFrom,
      };

      const response = await fetch('https://dash.willc-dev.net/couple', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(couple),
      });

      if (response.ok) {
        console.log(`Successfully created couple with ${request.UserName}`);
        const responseObj = await response.json();
        await AsyncStorage.setItem('userCoupleId', responseObj.CoupleId.toString());
        this.userCoupled.emit();
      } else {
        console.error('Failed to create couple');
      }
    } catch (err) {
      console.error('Error creating couple:', err);
    }
  }

  isCurrentUser(userId: string): boolean {
    return userId === this.currentUserId();
  }
}
