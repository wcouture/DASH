import { Component, OnInit, signal, Input } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { View, Text, Pressable, ScrollView, TextInput } from '@ng-native/components';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { QuestionWithAnswers, QuestionAnswer } from '../models/Question';

@Component({
  imports: [View, Text, Pressable, ScrollView, TextInput],
  selector: 'app-question-answer',
  template: `
    <view class="screen">
      <view class="header">
        <text class="header-title">{{ questionValue()?.Text }}</text>
      </view>
      
      <scroll-view class="content-scroll">
        <view class="content">
          <!-- Partner's Answer (if available) -->
          @if (partnerAnswer()) {
            <view class="answer-section">
              <text class="answer-label">{{ partnerName }}'s Answer</text>
              <view [style]="getPartnerAnswerStyle()">
                <text [style]="getAnswerTextStyle()">{{ getDisplayedPartnerAnswer() }}</text>
              </view>
            </view>
          }

          <!-- Your Answer Input -->
          <view class="answer-input-section">
            <text class="answer-label">Your Answer</text>
            @if (currentUserAnswer()) {
              <view class="answer-box">
                <text class="answer-text">{{ currentUserAnswer()!.Answer }}</text>
              </view>
              <pressable class="edit-button" (press)="toggleEditMode()">
                <text class="edit-button-text">{{ isEditMode() ? 'Cancel' : 'Edit Answer' }}</text>
              </pressable>
            }
            @if (!currentUserAnswer() || isEditMode()) {
              <view>
                <text-input
                  [value]="answerText()"
                  (changeText)="answerText.set($event)"
                  placeholder="Share your answer..."
                  multiline
                  numberOfLines="4"
                  class="text-input"
                />
                <pressable class="submit-button" (press)="submitAnswer()">
                  <text class="submit-button-text">{{ isEditMode() ? 'Update Answer' : 'Submit Answer' }}</text>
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
    .screen {
      flex: 1;
      background-color: #f5f5f7;
    }
    .header {
      background-color: #ffffff;
      padding: 16px;
      border-bottom-width: 1px;
      border-bottom-color: #e5e5ea;
    }
    .header-title {
      color: #101014;
      font-size: 18px;
      font-weight: 600;
    }
    .content-scroll {
      flex: 1;
    }
    .content {
      padding: 16px;
      gap: 16px;
    }
    .answer-section {
      background-color: #ffffff;
      border-radius: 8px;
      padding: 16px;
      gap: 8px;
    }
    .answer-label {
      color: #666666;
      font-size: 12px;
      font-weight: 500;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    .answer-box {
      background-color: #f5f5f7;
      border-radius: 8px;
      padding: 12px;
      min-height: 100px;
    }
    .answer-text {
      color: #101014;
      font-size: 16px;
      line-height: 1.5;
    }
    .blurred-text {
      color: transparent;
      background-color: rgba(0, 0, 0, 0.1);
      border-radius: 4px;
      text-shadow: 0 0 10px rgba(0, 0, 0, 0.5);
    }
    .answer-input-section {
      background-color: #ffffff;
      border-radius: 8px;
      padding: 16px;
      gap: 12px;
    }
    .text-input {
      border-width: 1px;
      border-color: #e5e5ea;
      border-radius: 6px;
      padding: 12px;
      font-size: 16px;
      color: #101014;
      min-height: 120px;
      text-align-vertical: top;
    }
    .submit-button {
      background-color: #007aff;
      border-radius: 8px;
      padding: 12px;
      align-items: center;
      margin-top: 8px;
    }
    .submit-button-text {
      color: #ffffff;
      font-size: 16px;
      font-weight: 600;
    }
    .edit-button {
      background-color: #f5f5f7;
      border-radius: 6px;
      padding: 10px;
      align-items: center;
      margin-top: 4px;
    }
    .edit-button-text {
      color: #007aff;
      font-size: 14px;
      font-weight: 500;
    }
    @media (prefers-color-scheme: dark) {
      .screen {
        background-color: #101014;
      }
      .header {
        background-color: #1f1f23;
        border-bottom-color: #3f3f43;
      }
      .header-title {
        color: #ffffff;
      }
      .answer-section {
        background-color: #1f1f23;
      }
      .answer-label {
        color: #999999;
      }
      .answer-box {
        background-color: #2f2f33;
      }
      .answer-text {
        color: #ffffff;
      }
      .answer-input-section {
        background-color: #1f1f23;
      }
      .text-input {
        background-color: #2f2f33;
        border-color: #3f3f43;
        color: #ffffff;
      }
      .edit-button {
        background-color: #2f2f33;
      }
    }
  `,
})
export class QuestionAnswerView implements OnInit {
  @Input() set question(value: QuestionWithAnswers | null) {
    this.questionValue.set(value);
  }
  
  @Input() coupleId: string | null = null;
  @Input() partnerName: string = '';

  questionValue = signal<QuestionWithAnswers | null>(null);
  answerText = signal<string>('');
  currentUserAnswer = signal<QuestionAnswer | null>(null);
  partnerAnswer = signal<QuestionAnswer | null>(null);
  isEditMode = signal(false);
  private currentUserId: string | null = null;

  constructor(private http: HttpClient) {}

  ngOnInit(): void {
    this.loadAnswers();
  }

  private async loadAnswers(): Promise<void> {
    try {
      this.currentUserId = await AsyncStorage.getItem('userId');
      if (!this.currentUserId || !this.questionValue()) {
        return;
      }

      const questionId = this.questionValue()!.QuestionId;
      
      // Fetch all answers for this question
      const answers = await this.fetchAnswers(questionId);
      
      // Split answers between current user and partner
      answers.forEach(answer => {
        if (answer.UserId === this.currentUserId) {
          this.currentUserAnswer.set(answer);
          this.answerText.set(answer.Answer);
        } else {
          this.partnerAnswer.set(answer);
        }
      });
    } catch (err) {
      console.error('Error loading answers:', err);
    }
  }

  private fetchAnswers(questionId: string): Promise<QuestionAnswer[]> {
    return new Promise((resolve) => {
      this.http
        .get<QuestionAnswer[]>(
          `https://dash.willc-dev.net/question/${questionId}/answers`
        )
        .subscribe({
          next: (answers) => resolve(answers || []),
          error: (err) => {
            console.error('Failed to fetch answers:', err);
            resolve([]);
          },
        });
    });
  }

  async submitAnswer(): Promise<void> {
    if (!this.answerText().trim() || !this.currentUserId || !this.questionValue()) {
      return;
    }

    try {
      const payload = {
        QuestionId: this.questionValue()!.QuestionId,
        UserId: this.currentUserId,
        Answer: this.answerText(),
      };

      const endpoint = this.isEditMode() 
        ? `https://dash.willc-dev.net/question/${this.questionValue()!.QuestionId}/answer/${this.currentUserAnswer()!.AnswerId}`
        : `https://dash.willc-dev.net/question/${this.questionValue()!.QuestionId}/answer`;

      const response = await new Promise<QuestionAnswer>((resolve) => {
        const request = this.isEditMode()
          ? this.http.put<QuestionAnswer>(endpoint, payload)
          : this.http.post<QuestionAnswer>(endpoint, payload);

        request.subscribe({
          next: (answer) => {
            resolve(answer);
          },
          error: (err) => {
            console.error('Failed to submit answer:', err);
            resolve(null as unknown as QuestionAnswer);
          },
        });
      });

      if (response) {
        this.currentUserAnswer.set(response);
        this.isEditMode.set(false);
      }
    } catch (err) {
      console.error('Error submitting answer:', err);
    }
  }

  toggleEditMode(): void {
    if (this.isEditMode()) {
      this.answerText.set(this.currentUserAnswer()?.Answer || '');
    }
    this.isEditMode.set(!this.isEditMode());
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
    return this.partnerAnswer()!.Answer;
  }
}
