import { Component, OnInit, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { SafeAreaProvider, SafeAreaView, Text, View, Pressable } from '@ng-native/components';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Couple } from '../models/Couple';
import { User } from '../models/User';
import { QuestionListView } from './question-list';
import { QuestionAnswerView } from './question-answer';
import { GameListComponent } from './game-list';
import { QuestionWithAnswers } from '../models/Question';

type ViewState = 'home' | 'questions' | 'answer' | 'games';

@Component({
  imports: [SafeAreaProvider, SafeAreaView, Text, View, Pressable, QuestionListView, QuestionAnswerView, GameListComponent],
  selector: 'app-registered-coupled',
  template: `
    <safe-area-provider>
      <safe-area-view class="screen">
        @if (currentView() === 'home') {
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

            @if (daysTogether() > 0) {
              <view class="days-together">
                <text class="days-number">{{ daysTogether() }}</text>
                <text class="days-label">Days Together</text>
              </view>
            }

            <pressable class="questions-button" (press)="navigateTo('questions')" accessibilityRole="button" accessibilityLabel="Open daily questions">
              <text class="button-text">Daily Questions</text>
              <text class="button-arrow">›</text>
            </pressable>

            <pressable class="games-button" (press)="navigateTo('games')" accessibilityRole="button" accessibilityLabel="Open games">
              <text class="button-text">Games</text>
              <text class="button-arrow">›</text>
            </pressable>
          </view>
        }
        @else if (currentView() === 'games') {
          <app-game-list 
            [coupleId]="parsedCoupleId()"
            (back)="navigateTo('home')"
          ></app-game-list>
        }
        @else if (currentView() === 'questions') {
          <view class="header-bar">
            <pressable (press)="navigateTo('home')" accessibilityRole="button" accessibilityLabel="Back to home">
              <text class="back-button">‹</text>
            </pressable>
            <text class="header-title">Questions</text>
            <view style="width: 44px;"></view>
          </view>
          <app-question-list></app-question-list>
        }
        @else if (currentView() === 'answer' && selectedQuestion()) {
          <view class="header-bar">
            <pressable (press)="navigateTo('questions')" accessibilityRole="button" accessibilityLabel="Back to questions">
              <text class="back-button">‹</text>
            </pressable>
            <text class="header-title">Answer Question</text>
            <view style="width: 44px;"></view>
          </view>
          <app-question-answer 
            [question]="selectedQuestion()"
            [coupleId]="coupleId"
            [partnerName]="partnerName() || ''"
          ></app-question-answer>
        }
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
      margin-bottom: 32px;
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
    .days-together {
      background-color: #ffffff;
      border-radius: 12px;
      padding: 32px 16px;
      gap: 8px;
      align-items: center;
      justify-content: center;
      margin-bottom: 24px;
    }
    .days-number {
      color: #007aff;
      font-size: 48px;
      font-weight: 700;
    }
    .days-label {
      color: #666666;
      font-size: 16px;
      font-weight: 500;
    }
    .questions-button {
      background-color: #007aff;
      border-radius: 12px;
      padding: 16px;
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      margin-top: 16px;
    }
    .games-button {
      background-color: #34c759;
      border-radius: 12px;
      padding: 16px;
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      margin-top: 12px;
    }
    .button-text {
      color: #ffffff;
      font-size: 16px;
      font-weight: 600;
    }
    .button-arrow {
      color: #ffffff;
      font-size: 24px;
    }
    .header-bar {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      background-color: #ffffff;
      padding: 12px 16px;
      border-bottom-width: 1px;
      border-bottom-color: #e5e5ea;
    }
    .back-button {
      font-size: 28px;
      color: #007aff;
      width: 44px;
      text-align: center;
    }
    .header-title {
      font-size: 18px;
      font-weight: 600;
      color: #101014;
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
      .days-together {
        background-color: #1f1f23;
      }
      .days-number {
        color: #0a84ff;
      }
      .days-label {
        color: #999999;
      }
      .header-bar {
        background-color: #1f1f23;
        border-bottom-color: #3f3f43;
      }
      .header-title {
        color: #ffffff;
      }
    }
  `,
})
export class RegisteredCoupledView implements OnInit {
  currentUserName = signal<string | null>(null);
  partnerName = signal<string | null>(null);
  currentView = signal<ViewState>('home');
  selectedQuestion = signal<QuestionWithAnswers | null>(null);
  daysTogether = signal<number>(0);
  coupleId: string | null = null;
  private currentUserId: string | null = null;

  constructor(private http: HttpClient) {}

  parsedCoupleId() {
    return this.coupleId ? parseInt(this.coupleId, 10) : null;
  }

  ngOnInit(): void {
    this.loadPartnerInfo();
  }

  navigateTo(view: ViewState): void {
    this.currentView.set(view);
  }

  private async loadPartnerInfo(): Promise<void> {
    try {
      this.currentUserId = await AsyncStorage.getItem('userId');
      this.coupleId = await AsyncStorage.getItem('userCoupleId');

      if (!this.currentUserId || !this.coupleId) {
        console.error('User ID or Couple ID not found in storage');
        return;
      }

      const couple = await this.fetchCouple(this.coupleId);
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
          next: (couple) => {
            if (couple.CreatedDate) {
              this.calculateDaysTogether(couple.CreatedDate);
            }
            resolve(couple);
          },
          error: (err) => {
            console.error('Failed to fetch couple:', err);
            resolve(null);
          },
        });
    });
  }

  private calculateDaysTogether(createdDate: string): void {
    try {
      const created = new Date(createdDate);
      const now = new Date();
      const diff = now.getTime() - created.getTime();
      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      this.daysTogether.set(Math.max(0, days));
    } catch (err) {
      console.error('Error calculating days together:', err);
    }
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
