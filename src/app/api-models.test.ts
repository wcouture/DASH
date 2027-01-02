import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { fireEvent, render, screen, userEvent, waitFor, within } from '@ng-native/testing';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { of, throwError } from 'rxjs';
import { beforeEach, expect, test, vi } from 'vitest';
import { QuestionAnswerView } from './question-answer';
import { QuestionListView } from './question-list';
import { RegisteredCoupledView } from './registered-coupled';
import { RegisteredUncoupledView } from './registered-uncoupled';

vi.mock('../environment', () => ({
  environment: { apiUrl: 'https://test.example' },
}));

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: vi.fn(),
    setItem: vi.fn().mockResolvedValue(undefined),
  },
}));

const couple = { coupleId: 7, user1Id: 1, user2Id: 2, createdDate: '2026-01-01T00:00:00Z', anniversaryDate: null };

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(AsyncStorage.getItem).mockImplementation(async (key) =>
    key === 'userId' ? '1' : key === 'userCoupleId' ? '7' : null
  );
});

test('reads camelCase couple and user responses with numeric IDs', async () => {
  const get = vi.fn((url: string) => {
    if (url.endsWith('/couple/1')) return of(couple);
    if (url.endsWith('/user/1')) return of({ userId: 1, name: 'Alex' });
    if (url.endsWith('/user/2')) return of({ userId: 2, name: 'Sam' });
    throw new Error(`Unexpected request: ${url}`);
  });

  await render(RegisteredCoupledView, { providers: [{ provide: HttpClient, useValue: { get } }] });

  expect(await screen.findByText('Alex')).toBeTruthy();
  expect(await screen.findByText('Sam')).toBeTruthy();
  expect(get).toHaveBeenCalledWith('https://test.example/couple/1');
});

test('validates, saves, reloads and clears the shared calendar date', async () => {
  let anniversaryDate: string | null = null;
  const get = vi.fn((url: string) => {
    if (url.endsWith('/couple/1')) return of({ ...couple, anniversaryDate });
    if (url.endsWith('/user/1')) return of({ userId: 1, name: 'Alex' });
    if (url.endsWith('/user/2')) return of({ userId: 2, name: 'Sam' });
    throw new Error(`Unexpected request: ${url}`);
  });
  const patch = vi.fn((_url: string, update: { anniversaryDate: string | null }) => {
    anniversaryDate = update.anniversaryDate;
    return of({ anniversaryDate });
  });
  const providers = [{ provide: HttpClient, useValue: { get, patch } }];
  const user = userEvent.setup();
  const press = async (name: string) => user.press(await screen.findByRole('button', { name }));
  const setField = (label: string, value: string) => fireEvent(screen.getByLabelText(label), 'changeText', value);
  const app = await render(RegisteredCoupledView, { providers });
  await screen.findByText('Days Together');
  const defaultCount = app.instance['daysTogether']()!;
  await press('Couple settings');
  await setField('Month', '2');
  await setField('Day', '29');
  await setField('Year', '2021');
  await press('Save date');
  expect(screen.getByRole('alert')).toBeTruthy();
  expect(patch).not.toHaveBeenCalled();

  await setField('Year', '2020');
  await press('Save date');
  expect(patch).toHaveBeenLastCalledWith('https://test.example/couple/7/anniversary', { userId: 1, anniversaryDate: '2020-02-29' });
  expect(await screen.findByText(String(defaultCount + 2133))).toBeTruthy();

  app.unmount();
  await render(RegisteredCoupledView, { providers });
  await press('Couple settings');
  expect(screen.getByDisplayValue('2020')).toBeTruthy();
  await press('Use DASH connection date');
  expect(patch).toHaveBeenLastCalledWith('https://test.example/couple/7/anniversary', { userId: 1, anniversaryDate: null });
  expect(await screen.findByText(String(defaultCount))).toBeTruthy();
});

test('filters the current numeric user and displays request sender names', async () => {
  const get = vi.fn((url: string) => {
    if (url.endsWith('/users')) return of([{ userId: 1, name: 'Alex' }, { userId: 2, name: 'Sam' }]);
    if (url.endsWith('/request/1')) return of([{ requestId: 3, userIdFrom: 2, userIdTo: 1 }]);
    if (url.endsWith('/couple/find/1')) return throwError(() => new HttpErrorResponse({ status: 404 }));
    throw new Error(`Unexpected request: ${url}`);
  });

  const { instance } = await render(RegisteredUncoupledView, {
    providers: [{ provide: HttpClient, useValue: { get } }],
  });

  await waitFor(() => expect(instance.coupleRequests()).toHaveLength(1));
  await waitFor(() => expect(instance.users()).toEqual([{ userId: 2, name: 'Sam' }]));
  expect(instance.requestUserName(instance.coupleRequests()[0])).toBe('Sam');
});

test('creates a couple with numeric user IDs and saves its returned ID', async () => {
  const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => couple,
  } as Response);
  const get = vi.fn((url: string) => url.endsWith('/couple/find/1')
    ? throwError(() => new HttpErrorResponse({ status: 404 }))
    : of([]));

  try {
    const { instance } = await render(RegisteredUncoupledView, {
      providers: [{ provide: HttpClient, useValue: { get } }],
    });
    await instance.createCouple({ requestId: 3, userIdFrom: 2, userIdTo: 1 });

    expect(fetchMock).toHaveBeenCalledWith('https://test.example/couple', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user1Id: 1, user2Id: 2 }),
    });
    expect(AsyncStorage.setItem).toHaveBeenCalledWith('userCoupleId', '7');
  } finally {
    fetchMock.mockRestore();
  }
});

test('reads question and answer fields from the API and matches numeric user IDs', async () => {
  const get = vi.fn((url: string) => {
    if (url.endsWith('/couple/1')) return of(couple);
    if (url.endsWith('/questions')) return of([{ questionId: 5, text: 'A question?', date: '2026-01-01T00:00:00Z' }]);
    if (url.endsWith('/question/5/answers')) return of([
      { answerId: 6, questionId: 5, userId: 1, text: 'Mine' },
      { answerId: 7, questionId: 5, userId: 3, text: 'Someone else' },
    ]);
    throw new Error(`Unexpected request: ${url}`);
  });

  await render(QuestionListView, { providers: [{ provide: HttpClient, useValue: { get } }] });

  expect(await screen.findByText('A question?')).toBeTruthy();
  expect(screen.getByText('✓ You answered')).toBeTruthy();
  expect(screen.queryByText('Partner answered')).toBeNull();
  expect(get).toHaveBeenCalledWith('https://test.example/questions');
});

test('submits the API query parameters and reloads the returned answer', async () => {
  const answers = [
    { answerId: 8, questionId: 5, userId: 2, text: 'Partner answer' },
    { answerId: 9, questionId: 5, userId: 3, text: 'Another answer' },
  ];
  const get = vi.fn().mockReturnValueOnce(of(answers)).mockReturnValueOnce(of([
    ...answers, { answerId: 10, questionId: 5, userId: 1, text: 'My answer & more' },
  ]));
  const post = vi.fn().mockReturnValue(of(null));
  const { instance } = await render(QuestionAnswerView, {
    providers: [{ provide: HttpClient, useValue: { get, post } }],
    inputs: {
      question: { questionId: 5, text: 'A question?', date: '2026-01-01T00:00:00Z' },
      partnerId: 2,
    },
  });

  await waitFor(() => expect(instance.partnerAnswer()?.text).toBe('Partner answer'));
  instance.answerText.set('My answer & more');
  await instance.submitAnswer();

  expect(post).toHaveBeenCalledWith(
    'https://test.example/question/5/answer?userId=1&text=My+answer+%26+more',
    null
  );
  expect(instance.currentUserAnswer()?.text).toBe('My answer & more');
  expect(instance.getDisplayedPartnerAnswer()).toBe('Partner answer');
});

test('opens a question from the coupled home and returns to the list', async () => {
  const get = vi.fn((url: string) => {
    if (url.endsWith('/couple/1')) return of(couple);
    if (url.endsWith('/user/1')) return of({ userId: 1, name: 'Alex' });
    if (url.endsWith('/user/2')) return of({ userId: 2, name: 'Sam' });
    if (url.endsWith('/questions')) return of([{ questionId: 5, text: 'A question?', date: '2026-01-01' }]);
    if (url.endsWith('/question/5/answers')) return of([]);
    throw new Error(`Unexpected request: ${url}`);
  });
  await render(RegisteredCoupledView, { os: 'ios', providers: [{ provide: HttpClient, useValue: { get } }] });
  const user = userEvent.setup();
  await user.press(screen.getByRole('button', { name: 'Open daily questions' }));
  await user.press(await screen.findByRole('button', { name: 'Question: A question?' }));
  expect(await screen.findByText('Your Answer')).toBeTruthy();
  const scroll = screen.getByTestId('answer-scroll');
  expect(scroll.props['automaticallyAdjustKeyboardInsets']).toBe(true);
  expect(within(scroll).getByText('A question?')).toBeTruthy();
  expect(within(scroll).getByLabelText('Your answer')).toBeTruthy();
  expect(within(scroll).getByRole('button', { name: 'Submit answer' })).toBeTruthy();
  await user.press(screen.getByRole('button', { name: 'Back to questions' }));
  expect(await screen.findByText('Daily Questions')).toBeTruthy();
});
