import { HttpClient, HttpHandler, HttpRequest, HttpResponse } from '@angular/common/http';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { of } from 'rxjs';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { PollingService } from '../services/PollingService';
import { QuestionAnswerView } from './question-answer';
import { QuestionListView } from './question-list';

vi.mock('../environment', () => ({ environment: { apiUrl: 'https://test.example' } }));
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: { getItem: vi.fn() },
}));

beforeEach(() => {
  vi.useFakeTimers();
  vi.mocked(AsyncStorage.getItem).mockImplementation(async (key) => key === 'userId' ? '1' : '7');
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

test('refreshes partner answer status in the question list without leaving the view', async () => {
  let partnerAnswered = false;
  const handle = vi.fn((request: HttpRequest<unknown>) => {
    let body: unknown;
    if (request.url.endsWith('/couple/1')) body = { user1Id: 1, user2Id: 2 };
    else if (request.url.endsWith('/questions')) body = [{ questionId: 5, text: 'Question', date: '2026-01-01' }];
    else body = partnerAnswered ? [{ answerId: 1, questionId: 5, userId: 2, text: 'Answer' }] : [];
    return of(new HttpResponse({ body }));
  });
  const handler: HttpHandler = { handle };
  const view = new QuestionListView(new HttpClient(handler), new PollingService());
  view.ngOnInit();
  await vi.advanceTimersByTimeAsync(0);
  expect(view.hasPartnerAnswered(view.questions()[0].question)).toBe(false);
  partnerAnswered = true;
  await vi.advanceTimersByTimeAsync(5000);
  expect(view.hasPartnerAnswered(view.questions()[0].question)).toBe(true);
  expect(view.isLoading()).toBe(false);
  view.ngOnDestroy();
  const calls = handle.mock.calls.length;
  await vi.advanceTimersByTimeAsync(5000);
  expect(handle).toHaveBeenCalledTimes(calls);
});

test('refreshes a partner answer without overwriting an unfinished draft', async () => {
  let partnerAnswered = false;
  const handle = vi.fn(() => of(new HttpResponse({
    body: partnerAnswered ? [{ answerId: 1, questionId: 5, userId: 2, text: 'Partner answer' }] : [],
  })));
  const handler: HttpHandler = { handle };
  const view = new QuestionAnswerView(new HttpClient(handler), new PollingService());
  view.question = { questionId: 5, text: 'Question', date: '2026-01-01' };
  view.partnerId = 2;
  view.ngOnInit();
  await vi.advanceTimersByTimeAsync(0);
  view.answerText.set('My draft');
  partnerAnswered = true;
  await vi.advanceTimersByTimeAsync(5000);
  expect(view.partnerAnswer()?.text).toBe('Partner answer');
  expect(view.answerText()).toBe('My draft');
  expect(view.getDisplayedPartnerAnswer()).toBe('Answer is hidden until you answer this question.');
  view.ngOnDestroy();
  await vi.advanceTimersByTimeAsync(5000);
  expect(handle).toHaveBeenCalledTimes(2);
});
