import { Component, OnDestroy, OnInit, Output, EventEmitter, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { CommonModule } from '@angular/common';
import { Pressable, SafeAreaProvider, SafeAreaView, Text, View, ScrollView } from '@ng-native/components';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { User } from '../models/User';
import { Couple } from '../models/Couple';
import { CoupleRequest } from '../models/CoupleRequest';
import { environment } from '../environment';
import { PollingService } from '../services/PollingService';
import { catchError, concatMap, EMPTY, from, Observable, Subscription, tap } from 'rxjs';
import { SoundFeedbackDirective, SoundService } from '../services/SoundService';
import { BackgroundSurfaceDirective } from './shared/app-backdrop';
import { BackgroundMenu } from './shared/background-menu';

@Component({
  imports: [Pressable, SafeAreaProvider, SafeAreaView, Text, View, ScrollView, CommonModule, SoundFeedbackDirective, BackgroundSurfaceDirective, BackgroundMenu],
  selector: 'app-registered-uncoupled',
  template: `
    <safe-area-provider>
      <safe-area-view class="screen" appBackgroundSurface>
        <view class="body">
          <view class="brand-row">
            <view class="brand-mark"><text class="brand-symbol">✦</text></view>
            <text class="brand-name">DASH</text>
            <view class="step-pill"><text class="step-text">STEP 02</text></view>
            <app-background-menu />
          </view>

          <view class="intro">
            <text class="eyebrow">BETTER TOGETHER</text>
            <text class="title">Find your person.</text>
            <text class="description">Connect your accounts to start sharing the little things.</text>
          </view>

          @if (requestFeedback()) {
            <view class="feedback"><text class="feedback-text">{{ requestFeedback() }}</text></view>
          }

          <view class="section-heading">
            <view class="section-copy">
              <text class="section-title">Discover people</text>
              <text class="section-description">Select a user to couple your account</text>
            </view>
            <view class="count-badge"><text class="count-text">{{ users().length }}</text></view>
          </view>
          <scroll-view class="list-container">
            @for (user of users(); track user.userId) {
              <pressable appSound (press)="sendCoupleRequest(user)" class="person-card" accessibilityRole="button" [accessibilityLabel]="'Send couple request to ' + user.name">
                <view class="avatar"><text class="avatar-text">✦</text></view>
                <view class="person-copy"><text class="person-name">{{ user.name }}</text><text class="person-hint">Send a request</text></view>
                <view class="action-circle"><text class="action-arrow">↗</text></view>
              </pressable>
            } @empty {
              <view class="empty-card"><text class="empty-text">People will appear here when available.</text></view>
            }
          </scroll-view>

          <view class="section-heading requests-heading">
            <view class="section-copy">
              <text class="section-title">Incoming requests</text>
              <text class="section-description">Tap a request to connect.</text>
            </view>
            <view class="count-badge"><text class="count-text">{{ coupleRequests().length }}</text></view>
          </view>
          <scroll-view class="list-container">
            @for (request of coupleRequests(); track request.requestId) {
              <pressable appSound (press)="createCouple(request)" class="person-card request-card" accessibilityRole="button" [accessibilityLabel]="'Accept couple request from ' + requestUserName(request)">
                <view class="avatar request-avatar"><text class="avatar-text">♡</text></view>
                <view class="person-copy"><text class="person-name">{{ requestUserName(request) }}</text><text class="person-hint">Wants to connect</text></view>
                <view class="action-circle request-action"><text class="action-arrow">→</text></view>
              </pressable>
            } @empty {
              <view class="empty-card"><text class="empty-text">Your incoming requests will show up here.</text></view>
            }
          </scroll-view>
        </view>
      </safe-area-view>
    </safe-area-provider>
  `,
  styles: `
    :host { flex: 1; }
    .screen { flex: 1; background-color: #f7f5f1; }
    .body { flex: 1; padding: 22px 24px; gap: 12px; }
    .brand-row { flex-direction: row; align-items: center; gap: 10px; margin-bottom: 8px; }
    .brand-mark { width: 36px; height: 36px; border-radius: 12px; align-items: center; justify-content: center; background-color: #242046; }
    .brand-symbol { color: #e3dcff; font-size: 20px; }
    .brand-name { color: #242046; font-size: 15px; font-weight: 800; letter-spacing: 3px; flex: 1; }
    .step-pill { background-color: #eae5f5; border-radius: 20px; padding: 8px 11px; }
    .step-text { color: #6b59b4; font-size: 10px; font-weight: 800; letter-spacing: 1px; }
    .intro { gap: 7px; margin-bottom: 8px; animation: reveal 400ms ease-out; }
    .eyebrow { color: #6b59b4; font-size: 11px; font-weight: 800; letter-spacing: 1.7px; }
    .title { color: #25213b; font-size: 34px; line-height: 40px; font-weight: 800; letter-spacing: -1px; }
    .description { color: #777285; font-size: 15px; line-height: 22px; }
    .feedback { background-color: #eae5f5; border-radius: 12px; padding: 10px 14px; animation: reveal 220ms ease-out; }
    .feedback-text { color: #594795; font-size: 13px; font-weight: 600; }
    .section-heading { flex-direction: row; align-items: center; gap: 12px; }
    .requests-heading { margin-top: 6px; }
    .section-copy { flex: 1; gap: 3px; }
    .section-title { color: #25213b; font-size: 17px; font-weight: 800; }
    .section-description { color: #8a8494; font-size: 12px; }
    .count-badge { min-width: 29px; height: 29px; padding: 0 8px; border-radius: 15px; background-color: #eae5f5; align-items: center; justify-content: center; }
    .count-text { color: #6b59b4; font-size: 12px; font-weight: 800; }
    .list-container { flex: 1; }
    .person-card { flex-direction: row; align-items: center; gap: 12px; padding: 13px; margin-bottom: 8px; background-color: var(--dash-surface, #ffffff); border-width: 1px; border-color: var(--dash-outline, #eae6f0); border-radius: 18px; transition: transform 160ms ease, opacity 160ms ease, background-color 160ms ease; }
    .person-card:active { transform: scale(0.98); opacity: 0.78; }
    .avatar { width: 44px; height: 44px; border-radius: 15px; align-items: center; justify-content: center; background-color: var(--dash-soft, #eee9fa); }
    .avatar-text { color: var(--dash-ink, #705fb0); font-size: 21px; font-weight: 700; }
    .person-copy { flex: 1; gap: 3px; }
    .person-name { color: #25213b; font-size: 15px; font-weight: 700; }
    .person-hint { color: #918a9c; font-size: 12px; }
    .action-circle { width: 34px; height: 34px; border-radius: 17px; align-items: center; justify-content: center; background-color: var(--dash-soft, #f4f1fa); }
    .action-arrow { color: var(--dash-ink, #6b59b4); font-size: 19px; font-weight: 700; }
    .request-card { background-color: var(--dash-soft, #f1edf9); border-color: var(--dash-outline, #e5dcf5); }
    .request-avatar { background-color: var(--dash-surface, #e1d7f5); }
    .request-action { background-color: var(--dash-surface, #ffffff); }
    .empty-card { padding: 16px; border-width: 1px; border-color: #eae6f0; border-radius: 16px; background-color: #fdfcfb; }
    .empty-text { color: #8a8494; font-size: 13px; line-height: 19px; }
    @keyframes reveal {
      from { opacity: 0; transform: translateY(8px); }
      to { opacity: 1; transform: translateY(0); }
    }
    @media (prefers-color-scheme: dark) {
      .screen { background-color: #15131d; }
      .brand-mark { background-color: #ded5ff; }
      .brand-symbol { color: #3e315f; }
      .brand-name, .title, .section-title, .person-name { color: #f5f1ff; }
      .eyebrow, .step-text, .count-text { color: #c5b5ff; }
      .description { color: #b5afc3; }
      .section-description, .person-hint, .empty-text { color: #aaa2b5; }
      .step-pill, .count-badge, .feedback { background-color: #393149; }
      .feedback-text { color: #dfd4ff; }
      .person-card, .empty-card { background-color: var(--dash-surface, #24212f); border-color: var(--dash-outline, #383344); }
      .avatar, .action-circle { background-color: var(--dash-soft, #393149); }
      .avatar-text, .action-arrow { color: var(--dash-ink, #cbbcff); }
      .request-card { background-color: var(--dash-soft, #30283e); border-color: var(--dash-outline, #4a3c60); }
      .request-avatar, .request-action { background-color: var(--dash-surface, #473959); }
    }
    @media (prefers-reduced-motion: reduce) {
      .person-card { transition: none; }
      .person-card:active { transform: none; }
      .intro, .feedback { animation: none; }
    }
  `,
})
export class RegisteredUncoupledView implements OnInit, OnDestroy {
  users = signal<User[]>([]);
  coupleRequests = signal<CoupleRequest[]>([]);
  currentUserId = signal<string | null>(null);
  protected readonly requestFeedback = signal('');
  @Output() userCoupled = new EventEmitter<void>();
  private readonly subscriptions = new Subscription();
  private savingCouple = false;
  private destroyed = false;

  constructor(private http: HttpClient, private polling: PollingService, private sounds: SoundService) {}

  ngOnInit(): void {
    void this.loadCurrentUserId().then(() => {
      if (this.destroyed) return;
      const userId = this.currentUserId();
      if (userId) {
        this.subscriptions.add(this.polling.watch(() => this.checkCouple(userId)));
        this.subscriptions.add(this.polling.watch(() => this.loadCoupleRequests(userId)));
        this.subscriptions.add(this.polling.watch(() => this.loadUsers(userId), 5000));
      } else {
        console.error('User ID not found in storage');
      }
    });
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.subscriptions.unsubscribe();
  }

  private checkCouple(userId: string): Observable<unknown> {
    if (this.savingCouple || this.destroyed) return EMPTY;
    return this.http.get<{ coupleId: number }>(`${environment.apiUrl}/couple/find/${encodeURIComponent(userId)}`)
      .pipe(
        concatMap((result) => {
          if (!Number.isInteger(result?.coupleId) || result.coupleId <= 0) {
            console.error('Invalid couple lookup response:', result);
            return EMPTY;
          }
          return from(this.saveCouple(result.coupleId));
        }),
        catchError((err) => {
          if (!(err instanceof HttpErrorResponse && err.status === 404)) {
            console.error('Failed to find couple:', err);
          }
          return EMPTY;
        })
      );
  }

  private async saveCouple(coupleId: number): Promise<void> {
    if (this.savingCouple || this.destroyed) return;
    this.savingCouple = true;
    try {
      await AsyncStorage.setItem('userCoupleId', coupleId.toString());
      if (!this.destroyed) {
        this.subscriptions.unsubscribe();
        this.sounds.success();
        this.userCoupled.emit();
      }
    } catch (err) {
      if (this.requestFeedback().startsWith('Connecting with ')) {
        this.requestFeedback.set('Could not save your connection. Please try again.');
      }
      console.error('Error saving couple ID:', err);
    } finally {
      this.savingCouple = false;
    }
  }

  private async loadCurrentUserId(): Promise<void> {
    try {
      const userId = await AsyncStorage.getItem('userId');

      var isError = false;
      const user = await new Promise<User>((resolve) => {
        this.http
          .get<User>(`${environment.apiUrl}/user/${userId}`)
          .subscribe({
            next: (user) => resolve(user),
            error: (err) => {
              console.error('Failed to fetch current user:', err);
              isError = true;
              resolve(null as unknown as User);
            },
          });
      });

      if (!isError && !user) {
        console.error('Current user not found');
        await AsyncStorage.removeItem('userId');
        this.userCoupled.emit();
      }


      this.currentUserId.set(userId);
    } catch (err) {
      console.error('Error loading current user ID:', err);
    }
  }

  private loadUsers(userId: string): Observable<User[]> {
    return this.http.get<User[]>(`${environment.apiUrl}/users`)
      .pipe(tap((users) => this.users.set(users.filter(user => String(user.userId) !== userId))));
  }

  private loadCoupleRequests(userId: string): Observable<CoupleRequest[]> {
    return this.http.get<CoupleRequest[]>(`${environment.apiUrl}/request/${encodeURIComponent(userId)}`)
      .pipe(tap((requests) => this.coupleRequests.set(requests)));
  }

  async sendCoupleRequest(selectedUser: User): Promise<void> {
    this.requestFeedback.set(`Sending request to ${selectedUser.name}…`);
    try {
      const userIdFrom = await AsyncStorage.getItem('userId');
      if (!userIdFrom) {
        this.requestFeedback.set('Could not send your request. Please try again.');
        console.error('User ID not found in storage');
        return;
      }

      const params = new URLSearchParams({
        userIdFrom,
        userIdTo: selectedUser.userId.toString(),
      });

      const response = await fetch(
        `${environment.apiUrl}/request/send?${params}`,
        { method: 'POST' }
      );

      if (response.ok) {
        this.requestFeedback.set(`Request sent to ${selectedUser.name}.`);
        this.sounds.success();
        console.log(`Successfully sent couple request to ${selectedUser.name}`);
      } else {
        this.requestFeedback.set('Could not send your request. Please try again.');
        console.error('Failed to send couple request');
      }
    } catch (err) {
      this.requestFeedback.set('Could not send your request. Please try again.');
      console.error('Error sending couple request:', err);
    }
  }

  async createCouple(request: CoupleRequest): Promise<void> {
    this.requestFeedback.set(`Connecting with ${this.requestUserName(request)}…`);
    try {
      const currentUserId = await AsyncStorage.getItem('userId');
      if (!currentUserId) {
        this.requestFeedback.set('Could not connect. Please try again.');
        console.error('User ID not found in storage');
        return;
      }

      const user1Id = Number(currentUserId);
      if (!Number.isInteger(user1Id) || user1Id <= 0) {
        this.requestFeedback.set('Could not connect. Please try again.');
        console.error('Invalid user ID in storage:', currentUserId);
        return;
      }

      const couple = {
        user1Id,
        user2Id: request.userIdFrom,
      };

      const response = await fetch(`${environment.apiUrl}/couple`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(couple),
      });

      if (response.ok) {
        console.log(`Successfully created couple with ${this.requestUserName(request)}`);
        const responseObj: Couple = await response.json();
        await this.saveCouple(responseObj.coupleId);
      } else {
        this.requestFeedback.set('Could not connect. Please try again.');
        console.error('Failed to create couple');
      }
    } catch (err) {
      this.requestFeedback.set('Could not connect. Please try again.');
      console.error('Error creating couple:', err);
    }
  }

  requestUserName(request: CoupleRequest): string {
    return this.users().find(user => user.userId === request.userIdFrom)?.name
      ?? `User ${request.userIdFrom}`;
  }
}
