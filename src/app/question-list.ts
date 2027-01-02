import { Component, EventEmitter, OnDestroy, OnInit, Output, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import {
  View,
  Text,
  Pressable,
  ScrollView,
  SafeAreaView,
  SafeAreaProvider,
} from '@ng-native/components';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { QuestionWithAnswers, Question, QuestionAnswer } from '../models/Question';
import { Couple } from '../models/Couple';
import { environment } from '../environment';
import { PollingService } from '../services/PollingService';
import { firstValueFrom, Subscription } from 'rxjs';
import { SoundFeedbackDirective } from '../services/SoundService';
import { BackgroundSurfaceDirective } from './shared/app-backdrop';

interface QuestionListItem {
  slot: string;
  question: QuestionWithAnswers;
}

@Component({
  imports: [
    BackgroundSurfaceDirective,
    SafeAreaProvider,
    SafeAreaView,
    View,
    Text,
    Pressable,
    ScrollView,
    SoundFeedbackDirective,
  ],
  selector: 'app-question-list',
  template: `
    <safe-area-provider>
      <safe-area-view class="screen" appBackgroundSurface>
        <view class="header">
          <text class="eyebrow">A MOMENT TO CONNECT</text>
          <text class="header-title">Daily Questions</text>
          <text class="header-intro">Little questions. Meaningful conversations.</text>
          <text class="header-subtitle">{{ questionsCount() }} questions available</text>
        </view>

        <scroll-view class="list-container">
          <view class="questions-list">
            @if (isLoading()) {
              <view class="loading-container">
                <text class="loading-text">Loading questions...</text>
              </view>
            } @else if (questions().length === 0) {
              <view class="empty-container">
                <text class="empty-text">No questions available yet</text>
              </view>
            } @else {
              @for (item of questions(); track item.slot) {
                <pressable appSound
                  class="question-card"
                  (press)="selectQuestion(item.question)"
                  accessibilityRole="button"
                  [accessibilityLabel]="'Question: ' + item.question.text"
                >
                  <view class="question-content">
                    <text class="card-eyebrow">A QUESTION FOR YOU</text>
                    <text class="question-text">{{ item.question.text }}</text>
                    <view class="question-footer">
                      <text class="question-status">
                        @if (hasUserAnswered(item.question)) {
                          ✓ You answered
                        } @else {
                          Unanswered
                        }
                      </text>
                      @if (hasPartnerAnswered(item.question)) {
                        <text class="partner-answered">Partner answered</text>
                      }
                    </view>
                  </view>
                  <text class="card-arrow">›</text>
                </pressable>
              }
            }
          </view>
        </scroll-view>
      </safe-area-view>
    </safe-area-provider>
  `,
  styles: `
    :host {
      flex: 1;
    }
    .screen { flex: 1; background-color: #f3f5fb; }
    .header { padding: 32px 22px 22px; gap: 9px; animation: enter-view 360ms ease-out; }
    @keyframes enter-view { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0px); } }
    .eyebrow, .card-eyebrow { color: var(--dash-ink, #5963bf); font-size: 11px; font-weight: 700; letter-spacing: 1.3px; }
    .header-title { color: #171e36; font-size: 32px; font-weight: 700; }
    .header-intro { color: #66708a; font-size: 15px; line-height: 22px; }
    .header-subtitle { color: #727c96; font-size: 12px; font-weight: 700; margin-top: 12px; }
    .list-container { flex: 1; }
    .questions-list { padding: 0 20px 24px; gap: 12px; }
    .loading-container, .empty-container { justify-content: center; align-items: center; padding: 32px; }
    .loading-text, .empty-text { color: #66708a; font-size: 16px; }
    .question-card { background-color: var(--dash-surface, #ffffff); border-radius: 22px; padding: 20px; flex-direction: row; align-items: center; justify-content: space-between; border-width: 1px; border-color: var(--dash-outline, #e2e7f2); transition: transform 160ms ease, opacity 160ms ease; }
    .question-card:active { transform: scale(0.98); opacity: 0.88; }
    .question-content { flex: 1; gap: 10px; }
    .card-eyebrow { font-size: 10px; }
    .question-text { color: #1a2240; font-size: 18px; font-weight: 700; line-height: 25px; }
    .question-footer { flex-direction: row; flex-wrap: wrap; gap: 8px; align-items: center; margin-top: 5px; }
    .question-status { color: var(--dash-ink, #4f59bd); font-size: 12px; font-weight: 700; background-color: var(--dash-soft, #edf0ff); padding: 7px 9px; border-radius: 12px; }
    .partner-answered { color: #237a61; font-size: 12px; font-weight: 700; background-color: #e8f5f0; padding: 7px 9px; border-radius: 12px; }
    .card-arrow { color: var(--dash-ink, #6975ca); font-size: 26px; margin-left: 12px; }
    @media (prefers-color-scheme: dark) {
      .screen { background-color: #0d1020; }
      .header-title, .question-text { color: #f3f5ff; }
      .eyebrow, .card-eyebrow, .card-arrow { color: var(--dash-ink, #aab4ff); }
      .header-intro, .header-subtitle, .loading-text, .empty-text { color: #a4aec7; }
      .question-card { background-color: var(--dash-surface, #171d32); border-color: var(--dash-outline, #2a3451); }
      .question-status { color: var(--dash-ink, #c0c8ff); background-color: var(--dash-soft, #29335c); }
      .partner-answered { color: #a0e2c9; background-color: #173c38; }
    }
    @media (prefers-reduced-motion: reduce) { .question-card { transition: none; } .question-card:active { transform: none; } .header { animation: none; } }
  `,
})
export class QuestionListView implements OnInit, OnDestroy {
  @Output() questionSelected = new EventEmitter<QuestionWithAnswers>();
  questions = signal<QuestionListItem[]>([]);
  questionsCount = signal(0);
  isLoading = signal(false);
  private currentUserId: string | null = null;
  private coupleId: string | null = null;
  private partnerAnsweredQuestions = new Set<number>();
  private refreshSubscription: Subscription | null = null;
  private destroyed = false;
  private loaded = false;

  constructor(private http: HttpClient, private polling: PollingService) {}

  ngOnInit(): void {
    this.refreshSubscription = this.polling.watch(() => this.loadQuestions(), 5000);
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.refreshSubscription?.unsubscribe();
  }

  private async loadQuestions(): Promise<void> {
    try {
      if (!this.loaded) this.isLoading.set(true);
      this.currentUserId = await AsyncStorage.getItem('userId');
      this.coupleId = await AsyncStorage.getItem('userCoupleId');

      if (!this.currentUserId || !this.coupleId) {
        console.error('User ID or Couple ID not found');
        this.isLoading.set(false);
        return;
      }

      const couple = await this.fetchCouple(this.currentUserId);
      if (!couple) {
        this.isLoading.set(false);
        return;
      }

      const questionsList = await this.fetchQuestions();
      const partnerId = couple.user1Id.toString() === this.currentUserId ? couple.user2Id : couple.user1Id;
      
      // For each question, check if partner has answered
      const questionsWithAnswers: QuestionWithAnswers[] = [];
      const partnerAnsweredQuestions = new Set<number>();
      for (const question of questionsList) {
        if (this.destroyed) return;
        const answers = await this.fetchAnswers(question.questionId);
        const partnerAnswered = answers.some(a => a.userId === partnerId);
        if (partnerAnswered) {
          partnerAnsweredQuestions.add(question.questionId);
        }
        questionsWithAnswers.push({ ...question, answers });
      }

      const items: QuestionListItem[] = questionsWithAnswers.map((q, index) => ({
        slot: `question-${index}`,
        question: q,
      }));

      if (this.destroyed) return;
      this.partnerAnsweredQuestions = partnerAnsweredQuestions;
      this.questions.set(items);
      this.questionsCount.set(items.length);
      this.loaded = true;
    } catch (err) {
      console.error('Error loading questions:', err);
    } finally {
      this.isLoading.set(false);
    }
  }

  private fetchCouple(userId: string): Promise<Couple | null> {
    return firstValueFrom(this.http.get<Couple>(`${environment.apiUrl}/couple/${userId}`));
  }

  private fetchQuestions(): Promise<Question[]> {
    return firstValueFrom(this.http.get<Question[]>(`${environment.apiUrl}/questions`));
  }

  private fetchAnswers(questionId: number): Promise<QuestionAnswer[]> {
    return firstValueFrom(this.http.get<QuestionAnswer[]>(`${environment.apiUrl}/question/${questionId}/answers`));
  }

  hasUserAnswered(question: QuestionWithAnswers): boolean {
    return question.answers?.some(a => a.userId.toString() === this.currentUserId) ?? false;
  }

  hasPartnerAnswered(question: QuestionWithAnswers): boolean {
    return this.partnerAnsweredQuestions.has(question.questionId);
  }

  selectQuestion(question: QuestionWithAnswers): void {
    this.questionSelected.emit(question);
  }
}
