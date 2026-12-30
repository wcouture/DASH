import { Component, OnInit, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { SafeAreaProvider, SafeAreaView, Text, View, Pressable, ScrollView } from '@ng-native/components';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Couple } from '../models/Couple';
import { User } from '../models/User';
import { QuestionListView } from './question-list';
import { QuestionAnswerView } from './question-answer';
import { GameListComponent } from './game-list';
import { QuestionWithAnswers } from '../models/Question';
import { environment } from '../environment';
import { SoundFeedbackDirective } from '../services/SoundService';
import { BackgroundSurfaceDirective } from './shared/app-backdrop';
import { BackgroundMenu } from './shared/background-menu';

type ViewState = 'home' | 'questions' | 'answer' | 'games';

@Component({
  imports: [SafeAreaProvider, SafeAreaView, Text, View, Pressable, ScrollView, QuestionListView, QuestionAnswerView, GameListComponent, SoundFeedbackDirective, BackgroundSurfaceDirective, BackgroundMenu],
  selector: 'app-registered-coupled',
  template: `
    <safe-area-provider>
      <safe-area-view class="screen" appBackgroundSurface [class.home-screen]="currentView() === 'home'">
        @if (currentView() === 'home') {
          <scroll-view class="home-scroll" contentContainerClass="body">
            <view class="home-intro">
              <view class="home-top">
                <view class="eyebrow-row">
                  <view class="eyebrow-dot"></view>
                  <text class="eyebrow">YOUR SPACE, TOGETHER</text>
                </view>
                <app-background-menu />
              </view>
              <text class="title">Your Partner</text>
              <text class="subtitle">A little more connection, every day.</text>
            </view>

            <view class="connection-card">
              <view class="card-orb card-orb-one"></view>
              <view class="card-orb card-orb-two"></view>
              <view class="connection-heading">
                <text class="card-kicker">BETTER TOGETHER</text>
                <text class="connection-symbol">✦</text>
              </view>
              <text class="connection-title">Your story</text>
              <text class="connection-subtitle">Made for the two of you.</text>

              <view class="people">
                @if (currentUserName()) {
                  <view class="person">
                    <text class="person-label">YOU</text>
                    <text class="person-name">{{ currentUserName() }}</text>
                  </view>
                }
                @if (partnerName()) {
                  <view class="person">
                    <text class="person-label">PARTNER</text>
                    <text class="person-name">{{ partnerName() }}</text>
                  </view>
                }
              </view>
              @if (!currentUserName() || !partnerName()) {
                <text class="loading">Loading partner information...</text>
              }

              @if (daysTogether() > 0) {
                <view class="days-together">
                  <text class="days-number">{{ daysTogether() }}</text>
                  <view class="days-copy">
                    <text class="days-label">Days Together</text>
                    <text class="days-caption">and counting</text>
                  </view>
                </view>
              }
            </view>

            <view class="explore">
              <text class="section-kicker">MAKE TIME FOR US</text>
              <text class="section-title">Connect, your way</text>

              <pressable appSound class="action-card" (press)="navigateTo('questions')" accessibilityRole="button" accessibilityLabel="Open daily questions">
                <view class="action-icon questions-icon"><text class="icon-text">?</text></view>
                <view class="action-copy">
                  <text class="action-title">Daily Questions</text>
                  <text class="action-subtitle">A conversation worth having</text>
                </view>
                <view class="arrow-circle"><text class="button-arrow">›</text></view>
              </pressable>

              <pressable appSound class="action-card" (press)="navigateTo('games')" accessibilityRole="button" accessibilityLabel="Open games">
                <view class="action-icon games-icon"><text class="icon-text">✦</text></view>
                <view class="action-copy">
                  <text class="action-title">Games</text>
                  <text class="action-subtitle">A little play, just for two</text>
                </view>
                <view class="arrow-circle"><text class="button-arrow">›</text></view>
              </pressable>
            </view>
          </scroll-view>
        }
        @else if (currentView() === 'games') {
          <app-game-list 
            [coupleId]="parsedCoupleId()"
            (back)="navigateTo('home')"
          ></app-game-list>
        }
        @else if (currentView() === 'questions') {
          <view class="header-bar">
            <pressable appSound (press)="navigateTo('home')" accessibilityRole="button" accessibilityLabel="Back to home">
              <text class="back-button">‹</text>
            </pressable>
            <text class="header-title">Questions</text>
            <view style="width: 44px;"></view>
          </view>
          <app-question-list (questionSelected)="selectQuestion($event)"></app-question-list>
        }
        @else if (currentView() === 'answer' && selectedQuestion()) {
          <view class="header-bar">
            <pressable appSound (press)="navigateTo('questions')" accessibilityRole="button" accessibilityLabel="Back to questions">
              <text class="back-button">‹</text>
            </pressable>
            <text class="header-title">Answer Question</text>
            <view style="width: 44px;"></view>
          </view>
          <app-question-answer 
            [question]="selectedQuestion()"
            [coupleId]="coupleId"
            [partnerName]="partnerName() || ''"
            [partnerId]="partnerId()"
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
    .home-screen {
      background-color: #f3f5fc;
    }
    .home-scroll {
      flex: 1;
    }
    .body {
      padding: 28px 22px 40px;
      gap: 25px;
    }
    .home-intro {
      gap: 7px;
      animation: rise-in 450ms ease-out;
    }
    .home-top {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .eyebrow-row {
      flex-direction: row;
      align-items: center;
      gap: 8px;
      margin-bottom: 5px;
    }
    .eyebrow-dot {
      width: 7px;
      height: 7px;
      border-radius: 4px;
      background-color: #5b65d8;
    }
    .eyebrow, .section-kicker {
      color: #5865ac;
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 1.5px;
    }
    .title {
      color: #171d3b;
      font-size: 34px;
      font-weight: 700;
      letter-spacing: -0.8px;
    }
    .subtitle {
      color: #626d89;
      font-size: 15px;
      line-height: 22px;
    }
    .connection-card {
      position: relative;
      overflow: hidden;
      background-color: #242f6a;
      background-image: linear-gradient(135deg, #303f8d, #20264f);
      border-radius: 26px;
      padding: 24px;
      border-width: 1px;
      border-color: #5865a1;
      animation: rise-in 550ms ease-out;
    }
    .card-orb {
      position: absolute;
      border-radius: 150px;
      border-width: 1px;
      border-color: #7383c4;
      opacity: 0.3;
    }
    .card-orb-one {
      width: 190px;
      height: 190px;
      right: -65px;
      top: -85px;
    }
    .card-orb-two {
      width: 130px;
      height: 130px;
      right: -35px;
      top: -55px;
    }
    .connection-heading {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 17px;
    }
    .card-kicker {
      color: #c1ccff;
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 1.5px;
    }
    .connection-symbol {
      color: #d7dfff;
      font-size: 20px;
    }
    .connection-title {
      color: #ffffff;
      font-size: 26px;
      font-weight: 700;
      letter-spacing: -0.4px;
    }
    .connection-subtitle {
      color: #c8d1f6;
      font-size: 14px;
      margin-top: 4px;
    }
    .people {
      flex-direction: row;
      flex-wrap: wrap;
      gap: 10px;
      margin-top: 22px;
    }
    .person {
      flex-grow: 1;
      flex-basis: 110px;
      background-color: #414d86;
      border-radius: 16px;
      border-width: 1px;
      border-color: #6571a6;
      padding: 13px 15px;
      gap: 5px;
    }
    .person-label {
      color: #c7d0f7;
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 1px;
    }
    .person-name {
      color: #ffffff;
      font-size: 16px;
      font-weight: 700;
    }
    .loading {
      color: #d7defa;
      font-size: 13px;
      margin-top: 12px;
    }
    .days-together {
      flex-direction: row;
      align-items: center;
      gap: 12px;
      border-top-width: 1px;
      border-top-color: #6672a4;
      margin-top: 20px;
      padding-top: 16px;
    }
    .days-number {
      color: #ffffff;
      font-size: 38px;
      font-weight: 700;
      letter-spacing: -1px;
    }
    .days-copy {
      gap: 2px;
      flex-shrink: 1;
    }
    .days-label {
      color: #ffffff;
      font-size: 14px;
      font-weight: 700;
    }
    .days-caption {
      color: #c8d1f6;
      font-size: 12px;
    }
    .explore {
      gap: 10px;
      animation: rise-in 650ms ease-out;
    }
    .section-title {
      color: #171d3b;
      font-size: 22px;
      font-weight: 700;
      letter-spacing: -0.4px;
      margin-bottom: 5px;
    }
    .action-card {
      flex-direction: row;
      align-items: center;
      gap: 14px;
      background-color: #ffffff;
      border-radius: 20px;
      border-width: 1px;
      border-color: #e2e6f4;
      padding: 15px;
      transition: transform 160ms ease-out, opacity 160ms ease-out;
    }
    .action-card:active {
      transform: scale(0.98);
      opacity: 0.85;
    }
    .action-icon {
      width: 48px;
      height: 48px;
      align-items: center;
      justify-content: center;
      border-radius: 15px;
    }
    .questions-icon {
      background-color: #e9ebff;
    }
    .games-icon {
      background-color: #e5efff;
    }
    .icon-text {
      color: #495ac3;
      font-size: 23px;
      font-weight: 700;
    }
    .action-copy {
      flex: 1;
      gap: 4px;
    }
    .action-title {
      color: #1b2342;
      font-size: 16px;
      font-weight: 700;
    }
    .action-subtitle {
      color: #66718a;
      font-size: 13px;
      line-height: 18px;
    }
    .arrow-circle {
      width: 32px;
      height: 32px;
      align-items: center;
      justify-content: center;
      border-radius: 16px;
      background-color: #f0f2fb;
    }
    .button-arrow {
      color: #5261b5;
      font-size: 23px;
    }
    @keyframes rise-in {
      from { opacity: 0; transform: translateY(10px); }
      to { opacity: 1; transform: translateY(0px); }
    }
    @media (prefers-reduced-motion: reduce) {
      .home-intro, .connection-card, .explore {
        animation: none;
      }
      .action-card {
        transition: none;
      }
      .action-card:active {
        transform: none;
      }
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
      .home-screen { background-color: #0c1020; }
      .title, .section-title { color: #f5f6ff; }
      .subtitle, .action-subtitle { color: #a7b0cd; }
      .eyebrow, .section-kicker { color: #aab8ff; }
      .eyebrow-dot { background-color: #9aa8ff; }
      .action-card {
        background-color: #171e35;
        border-color: #303a5a;
      }
      .action-title { color: #f5f6ff; }
      .questions-icon { background-color: #303761; }
      .games-icon { background-color: #273d61; }
      .icon-text { color: #c4ceff; }
      .arrow-circle { background-color: #293451; }
      .button-arrow { color: #c4ceff; }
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
  partnerId = signal<number | null>(null);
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

  selectQuestion(question: QuestionWithAnswers): void {
    this.selectedQuestion.set(question);
    this.currentView.set('answer');
  }

  private async loadPartnerInfo(): Promise<void> {
    try {
      this.currentUserId = await AsyncStorage.getItem('userId');
      this.coupleId = await AsyncStorage.getItem('userCoupleId');

      if (!this.currentUserId || !this.coupleId) {
        console.error('User ID or Couple ID not found in storage');
        return;
      }

      const couple = await this.fetchCouple(this.currentUserId);
      if (!couple) return;

      const partnerId = couple.user1Id.toString() === this.currentUserId ? couple.user2Id : couple.user1Id;
      this.partnerId.set(partnerId);

      await Promise.all([
        this.loadCurrentUserInfo(),
        this.loadPartnerInfo2(partnerId),
      ]);
    } catch (err) {
      console.error('Error loading partner info:', err);
    }
  }

  private fetchCouple(userId: string): Promise<Couple | null> {
    return new Promise((resolve) => {
      this.http
        .get<Couple>(`${environment.apiUrl}/couple/${userId}`)
        .subscribe({
          next: (couple) => {
            if (couple.createdDate) {
              this.calculateDaysTogether(couple.createdDate);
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
          .get<User>(`${environment.apiUrl}/user/${this.currentUserId}`)
          .subscribe({
            next: (user) => resolve(user),
            error: (err) => {
              console.error('Failed to fetch current user:', err);
              resolve(null as unknown as User);
            },
          });
      });

      if (user) {
        this.currentUserName.set(user.name);
      }
    } catch (err) {
      console.error('Error loading current user info:', err);
    }
  }

  private async loadPartnerInfo2(partnerId: number): Promise<void> {
    try {
      const user = await new Promise<User>((resolve) => {
        this.http
          .get<User>(`${environment.apiUrl}/user/${partnerId}`)
          .subscribe({
            next: (user) => resolve(user),
            error: (err) => {
              console.error('Failed to fetch partner:', err);
              resolve(null as unknown as User);
            },
          });
      });

      if (user) {
        this.partnerName.set(user.name);
      }
    } catch (err) {
      console.error('Error loading partner info:', err);
    }
  }
}
