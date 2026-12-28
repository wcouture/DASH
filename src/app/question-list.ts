import { Component, OnInit, signal } from '@angular/core';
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
import { QuestionWithAnswers, Question } from '../models/Question';
import { Couple } from '../models/Couple';
import { User } from '../models/User';

interface QuestionListItem {
  slot: string;
  question: QuestionWithAnswers;
}

@Component({
  imports: [
    SafeAreaProvider,
    SafeAreaView,
    View,
    Text,
    Pressable,
    ScrollView,
  ],
  selector: 'app-question-list',
  template: `
    <safe-area-provider>
      <safe-area-view class="screen">
        <view class="header">
          <text class="header-title">Daily Questions</text>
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
                <pressable
                  class="question-card"
                  (press)="selectQuestion(item.question)"
                  accessibilityRole="button"
                  [accessibilityLabel]="'Question: ' + item.question.Text"
                >
                  <view class="question-content">
                    <text class="question-text">{{ item.question.Text }}</text>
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
    .screen {
      flex: 1;
      background-color: #f5f5f7;
    }
    .header {
      background-color: #ffffff;
      padding: 16px;
      border-bottom-width: 1px;
      border-bottom-color: #e5e5ea;
      gap: 4px;
    }
    .header-title {
      color: #101014;
      font-size: 28px;
      font-weight: 700;
    }
    .header-subtitle {
      color: #666666;
      font-size: 14px;
      font-weight: 400;
    }
    .list-container {
      flex: 1;
    }
    .questions-list {
      padding: 12px;
      gap: 12px;
    }
    .loading-container {
      justify-content: center;
      align-items: center;
      padding: 32px;
    }
    .loading-text {
      color: #666666;
      font-size: 16px;
    }
    .empty-container {
      justify-content: center;
      align-items: center;
      padding: 32px;
    }
    .empty-text {
      color: #666666;
      font-size: 16px;
    }
    .question-card {
      background-color: #ffffff;
      border-radius: 12px;
      padding: 16px;
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      border-width: 1px;
      border-color: #e5e5ea;
    }
    .question-content {
      flex: 1;
      gap: 8px;
    }
    .question-text {
      color: #101014;
      font-size: 16px;
      font-weight: 600;
      line-height: 1.4;
    }
    .question-footer {
      flex-direction: row;
      gap: 12px;
      align-items: center;
    }
    .question-status {
      color: #007aff;
      font-size: 12px;
      font-weight: 500;
    }
    .partner-answered {
      color: #34c759;
      font-size: 12px;
      font-weight: 500;
      background-color: #f0f8f5;
      padding-horizontal: 8px;
      padding-vertical: 4px;
      border-radius: 6px;
    }
    .card-arrow {
      color: #c7c7cc;
      font-size: 24px;
      margin-left: 12px;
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
      .header-subtitle {
        color: #999999;
      }
      .loading-text {
        color: #999999;
      }
      .empty-text {
        color: #999999;
      }
      .question-card {
        background-color: #1f1f23;
        border-color: #3f3f43;
      }
      .question-text {
        color: #ffffff;
      }
      .partner-answered {
        background-color: rgba(52, 199, 89, 0.1);
      }
      .card-arrow {
        color: #666666;
      }
    }
  `,
})
export class QuestionListView implements OnInit {
  questions = signal<QuestionListItem[]>([]);
  questionsCount = signal(0);
  isLoading = signal(false);
  private currentUserId: string | null = null;
  private coupleId: string | null = null;
  private partnerAnsweredQuestions = new Set<string>();

  constructor(private http: HttpClient) {}

  ngOnInit(): void {
    this.loadQuestions();
  }

  private async loadQuestions(): Promise<void> {
    try {
      this.isLoading.set(true);
      this.currentUserId = await AsyncStorage.getItem('userId');
      this.coupleId = await AsyncStorage.getItem('userCoupleId');

      if (!this.currentUserId || !this.coupleId) {
        console.error('User ID or Couple ID not found');
        this.isLoading.set(false);
        return;
      }

      const couple = await this.fetchCouple(this.coupleId);
      if (!couple) {
        this.isLoading.set(false);
        return;
      }

      const questionsList = await this.fetchQuestions(this.coupleId);
      
      // For each question, check if partner has answered
      for (const question of questionsList) {
        const answers = await this.fetchAnswers(question.QuestionId);
        const partnerAnswered = answers.some(a => a.UserId !== this.currentUserId);
        if (partnerAnswered) {
          this.partnerAnsweredQuestions.add(question.QuestionId);
        }
      }

      const items: QuestionListItem[] = questionsList.map((q, index) => ({
        slot: `question-${index}`,
        question: q,
      }));

      this.questions.set(items);
      this.questionsCount.set(items.length);
    } catch (err) {
      console.error('Error loading questions:', err);
    } finally {
      this.isLoading.set(false);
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

  private fetchQuestions(coupleId: string): Promise<Question[]> {
    return new Promise((resolve) => {
      this.http
        .get<Question[]>(`https://dash.willc-dev.net/couple/${coupleId}/questions`)
        .subscribe({
          next: (questions) => resolve(questions || []),
          error: (err) => {
            console.error('Failed to fetch questions:', err);
            resolve([]);
          },
        });
    });
  }

  private fetchAnswers(questionId: string): Promise<any[]> {
    return new Promise((resolve) => {
      this.http
        .get<any[]>(`https://dash.willc-dev.net/question/${questionId}/answers`)
        .subscribe({
          next: (answers) => resolve(answers || []),
          error: (err) => {
            console.error('Failed to fetch answers:', err);
            resolve([]);
          },
        });
    });
  }

  hasUserAnswered(question: QuestionWithAnswers): boolean {
    return question.answers?.some(a => a.UserId === this.currentUserId) ?? false;
  }

  hasPartnerAnswered(question: QuestionWithAnswers): boolean {
    return this.partnerAnsweredQuestions.has(question.QuestionId);
  }

  selectQuestion(question: QuestionWithAnswers): void {
    // This will be handled by the parent component via event emitter
    console.log('Selected question:', question);
  }
}
