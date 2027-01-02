import { Component, OnDestroy, OnInit, signal, Input } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { View, Text, Pressable, ScrollView, TextInput } from '@ng-native/components';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { QuestionWithAnswers, QuestionAnswer } from '../models/Question';
import { environment } from '../environment';
import { PollingService } from '../services/PollingService';
import { firstValueFrom, Subscription } from 'rxjs';
import { SoundFeedbackDirective } from '../services/SoundService';
import { BackgroundSurfaceDirective } from './shared/app-backdrop';

@Component({
  imports: [View, Text, Pressable, ScrollView, TextInput, SoundFeedbackDirective, BackgroundSurfaceDirective],
  selector: 'app-question-answer',
  template: `
    <view class="screen" appBackgroundSurface>
      <scroll-view class="content-scroll" testID="answer-scroll" contentInsetAdjustmentBehavior="never"
        [automaticallyAdjustKeyboardInsets]="true" keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive">
        <view class="header">
          <text class="eyebrow">A MOMENT TO CONNECT</text>
          <text class="header-title">{{ questionValue()?.text }}</text>
          <text class="header-hint">Take your time. There is no wrong answer.</text>
        </view>
        <view class="content">
          <!-- Partner's Answer (if available) -->
          @if (partnerAnswer()) {
            <view class="answer-section">
              <text class="answer-label">{{ partnerName }}'s Answer</text>
              <view class="answer-box" [class.locked]="!currentUserAnswer()">
                <text class="answer-text">{{ getDisplayedPartnerAnswer() }}</text>
              </view>
            </view>
          }

          <!-- Your Answer Input -->
          <view class="answer-input-section">
            <text class="answer-label">Your Answer</text>
            @if (currentUserAnswer()) {
              <view class="answer-box">
                <text class="answer-text">{{ currentUserAnswer()!.text }}</text>
              </view>
            } @else {
              <view>
                <text-input
                  [value]="answerText()"
                  (changeText)="answerText.set($event)"
                  placeholder="Share your answer..."
                  multiline
                  numberOfLines="4"
                  class="text-input"
                  accessibilityLabel="Your answer"
                />
                <pressable appSound class="submit-button" (press)="submitAnswer()" accessibilityRole="button" accessibilityLabel="Submit answer">
                  <text class="submit-button-text">Submit Answer</text>
                </pressable>
              </view>
            }
          </view>
        </view>
      </scroll-view>
    </view>
  `,
  styles: `
    :host {
      flex: 1;
    }
    .screen { flex: 1; background-color: #f3f5fb; }
    .header { padding: 32px 22px 24px; gap: 10px; }
    .eyebrow { color: var(--dash-ink, #5963bf); font-size: 11px; font-weight: 700; letter-spacing: 1.3px; }
    .header-title { color: #171e36; font-size: 27px; font-weight: 700; line-height: 34px; }
    .header-hint { color: #66708a; font-size: 14px; line-height: 21px; }
    .content-scroll { flex: 1; }
    .content { padding: 0 20px 28px; gap: 14px; }
    .answer-section, .answer-input-section { background-color: var(--dash-surface, #ffffff); border-radius: 22px; border-width: 1px; border-color: var(--dash-outline, #e2e7f2); padding: 20px; gap: 12px; }
    .answer-label { color: var(--dash-ink, #5963bf); font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; }
    .answer-box { background-color: var(--dash-soft, #f1f3fa); border-radius: 15px; padding: 16px; min-height: 100px; }
    .answer-box.locked { background-color: var(--dash-soft, #edf0fb); }
    .answer-text { color: #26304c; font-size: 16px; line-height: 24px; }
    .text-input { background-color: var(--dash-soft, #f6f7fc); border-width: 1px; border-color: var(--dash-outline, #dce2f1); border-radius: 15px; padding: 16px; font-size: 16px; color: #1a2240; min-height: 120px; text-align-vertical: top; }
    .text-input::placeholder { color: #727c96; }
    .text-input:focus { border-color: var(--dash-ink, #6672df); }
    .submit-button { background-color: var(--dash-primary, #505bd0); border-radius: 15px; padding: 16px; align-items: center; margin-top: 12px; transition: transform 140ms ease, opacity 140ms ease; }
    .submit-button:active { transform: scale(0.98); opacity: 0.85; }
    .submit-button-text { color: #ffffff; font-size: 16px; font-weight: 700; }
    @media (prefers-color-scheme: dark) {
      .screen { background-color: #0d1020; }
      .header-title { color: #f3f5ff; }
      .eyebrow, .answer-label { color: var(--dash-ink, #aab4ff); }
      .header-hint { color: #a4aec7; }
      .answer-section, .answer-input-section { background-color: var(--dash-surface, #171d32); border-color: var(--dash-outline, #2a3451); }
      .answer-box, .answer-box.locked, .text-input { background-color: var(--dash-soft, #222b44); }
      .answer-text, .text-input { color: #eef1ff; }
      .text-input { border-color: var(--dash-outline, #394563); }
      .text-input::placeholder { color: #a4aec7; }
      .text-input:focus { border-color: var(--dash-ink, #aab4ff); }
    }
    @media (prefers-reduced-motion: reduce) { .submit-button { transition: none; } .submit-button:active { transform: none; } }
  `,
})
export class QuestionAnswerView implements OnInit, OnDestroy {
  @Input() set question(value: QuestionWithAnswers | null) {
    this.questionValue.set(value);
  }
  
  @Input() coupleId: string | null = null;
  @Input() partnerName: string = '';
  @Input() partnerId: number | null = null;

  questionValue = signal<QuestionWithAnswers | null>(null);
  answerText = signal<string>('');
  currentUserAnswer = signal<QuestionAnswer | null>(null);
  partnerAnswer = signal<QuestionAnswer | null>(null);
  private currentUserId: string | null = null;
  private refreshSubscription: Subscription | null = null;
  private destroyed = false;
  private revision = 0;

  constructor(private http: HttpClient, private polling: PollingService) {}

  ngOnInit(): void {
    this.refreshSubscription = this.polling.watch(() => this.loadAnswers(), 5000);
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.refreshSubscription?.unsubscribe();
  }

  private async loadAnswers(): Promise<void> {
    const revision = this.revision;
    try {
      this.currentUserId = await AsyncStorage.getItem('userId');
      if (!this.currentUserId || !this.questionValue()) {
        return;
      }

      const questionId = this.questionValue()!.questionId;
      
      // Fetch all answers for this question
      const answers = await this.fetchAnswers(questionId);
      if (this.destroyed || revision !== this.revision || this.questionValue()?.questionId !== questionId) return;
      
      // Split answers between current user and partner
      const currentAnswer = answers.find(answer => answer.userId.toString() === this.currentUserId) ?? null;
      this.currentUserAnswer.set(currentAnswer);
      this.partnerAnswer.set(answers.find(answer => answer.userId === this.partnerId) ?? null);
      if (currentAnswer) this.answerText.set(currentAnswer.text);
    } catch (err) {
      console.error('Error loading answers:', err);
    }
  }

  private fetchAnswers(questionId: number): Promise<QuestionAnswer[]> {
    return firstValueFrom(this.http.get<QuestionAnswer[]>(
      `${environment.apiUrl}/question/${questionId}/answers`
    ));
  }

  async submitAnswer(): Promise<void> {
    if (!this.answerText().trim() || !this.currentUserId || !this.questionValue()) {
      return;
    }

    try {
      const params = new URLSearchParams({ userId: this.currentUserId, text: this.answerText() });
      const endpoint = `${environment.apiUrl}/question/${this.questionValue()!.questionId}/answer?${params}`;
      await firstValueFrom(this.http.post<void>(endpoint, null));
      this.revision++;
      await this.loadAnswers();
    } catch (err) {
      console.error('Error submitting answer:', err);
    }
  }

  getPartnerAnswerStyle() {
    const baseStyle: any = {
      backgroundColor: '#f5f5f7',
      borderRadius: 8,
      padding: 12,
      minHeight: 100,
    };

    if (!this.currentUserAnswer()) {
      return {
        ...baseStyle,
        opacity: 0.5,
      };
    }

    return baseStyle;
  }

  getAnswerTextStyle() {
    const baseStyle: any = {
      color: '#101014',
      fontSize: 16,
      lineHeight: 1.5,
    };

    if (!this.currentUserAnswer()) {
      return {
        ...baseStyle,
        fontWeight: '500' as any,
      };
    }

    return baseStyle;
  }

  getDisplayedPartnerAnswer(): string {
    if (!this.currentUserAnswer() || !this.partnerAnswer()) {
      return 'Answer is hidden until you answer this question.';
    }
    return this.partnerAnswer()!.text;
  }
}
