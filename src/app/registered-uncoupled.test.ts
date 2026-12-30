import { HttpClient, HttpErrorResponse, HttpEvent, HttpHandler, HttpRequest, HttpResponse } from '@angular/common/http';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Observable, of, Subject, throwError } from 'rxjs';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { RegisteredUncoupledView } from './registered-uncoupled';
import { PollingService } from '../services/PollingService';
import { SoundService } from '../services/SoundService';

vi.mock('../environment', () => ({
  environment: { apiUrl: 'https://test.example' },
}));

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: { getItem: vi.fn(), setItem: vi.fn() },
}));

beforeEach(() => {
  vi.useFakeTimers();
  vi.mocked(AsyncStorage.getItem).mockReset().mockResolvedValue('1');
  vi.mocked(AsyncStorage.setItem).mockReset().mockResolvedValue();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

test('reports request progress, success, and failure without preventing retries', async () => {
  const { view, sounds } = createView(() => of(new HttpResponse({ body: {} })));
  const successSound = vi.spyOn(sounds, 'success');
  const feedback = (view as unknown as { requestFeedback: () => string }).requestFeedback;
  let finish: (value: { ok: boolean }) => void = () => {};
  const fetchMock = vi.fn()
    .mockReturnValueOnce(new Promise(resolve => { finish = resolve; }))
    .mockResolvedValueOnce({ ok: false });
  vi.stubGlobal('fetch', fetchMock);
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const user = { userId: 2, name: 'Alex' };

  const sending = view.sendCoupleRequest(user);
  expect(feedback()).toBe('Sending request to Alex…');
  await Promise.resolve();
  finish({ ok: true });
  await sending;
  expect(feedback()).toBe('Request sent to Alex.');
  expect(successSound).toHaveBeenCalledOnce();

  await view.sendCoupleRequest(user);
  expect(feedback()).toBe('Could not send your request. Please try again.');
  expect(successSound).toHaveBeenCalledOnce();
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

function createView(lookup: () => Observable<HttpEvent<unknown>>) {
  const handle = vi.fn((request: HttpRequest<unknown>) =>
    request.url.endsWith('/couple/find/1')
      ? lookup()
      : of(new HttpResponse({ body: [] }))
  );
  const handler: HttpHandler = { handle };
  const sounds = new SoundService();
  const view = new RegisteredUncoupledView(new HttpClient(handler), new PollingService(), sounds);
  const coupled = vi.fn();
  view.userCoupled.subscribe(coupled);
  return { view, handle, coupled, sounds };
}

async function initialize(view: RegisteredUncoupledView) {
  view.ngOnInit();
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
}

test('finds an existing couple immediately, saves it, and stops polling', async () => {
  const lookup = vi.fn(() => of(new HttpResponse({ body: { coupleId: 7 } })));
  const { view, coupled } = createView(lookup);

  await initialize(view);
  await Promise.resolve();
  expect(AsyncStorage.setItem).toHaveBeenCalledWith('userCoupleId', '7');
  expect(coupled).toHaveBeenCalledOnce();
  vi.advanceTimersByTime(2000);
  expect(lookup).toHaveBeenCalledOnce();
  view.ngOnDestroy();
});

test('polls after a 404 and transitions when the request is accepted', async () => {
  const lookup = vi.fn()
    .mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 404 })))
    .mockReturnValue(of(new HttpResponse({ body: { coupleId: 8 } })));
  const { view, coupled } = createView(lookup);

  await initialize(view);
  expect(lookup).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(334);
  await Promise.resolve();
  expect(lookup).toHaveBeenCalledTimes(2);
  expect(AsyncStorage.setItem).toHaveBeenCalledWith('userCoupleId', '8');
  expect(coupled).toHaveBeenCalledOnce();
  vi.advanceTimersByTime(1000);
  expect(lookup).toHaveBeenCalledTimes(2);
  view.ngOnDestroy();
});

test('does not overlap checks and cancels an in-flight check on destruction', async () => {
  const pending = new Subject<HttpEvent<unknown>>();
  const lookup = vi.fn(() => pending);
  const { view, coupled } = createView(lookup);

  await initialize(view);
  vi.advanceTimersByTime(1500);
  expect(lookup).toHaveBeenCalledOnce();
  view.ngOnDestroy();
  pending.next(new HttpResponse({ body: { coupleId: 9 } }));
  vi.advanceTimersByTime(1500);
  expect(lookup).toHaveBeenCalledOnce();
  expect(AsyncStorage.setItem).not.toHaveBeenCalled();
  expect(coupled).not.toHaveBeenCalled();
});

test('logs lookup failures and retries on a later interval', async () => {
  const error = new HttpErrorResponse({ status: 500 });
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  const lookup = vi.fn()
    .mockReturnValueOnce(throwError(() => error))
    .mockReturnValue(of(new HttpResponse({ body: { coupleId: 7 } })));
  const { view, coupled } = createView(lookup);

  await initialize(view);
  expect(log).toHaveBeenCalledWith('Failed to find couple:', error);
  vi.advanceTimersByTime(334);
  await Promise.resolve();
  expect(coupled).toHaveBeenCalledOnce();
  view.ngOnDestroy();
});

test('retries when saving the couple ID fails', async () => {
  const error = new Error('Storage unavailable');
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.mocked(AsyncStorage.setItem).mockRejectedValueOnce(error);
  const lookup = vi.fn(() => of(new HttpResponse({ body: { coupleId: 7 } })));
  const { view, coupled } = createView(lookup);

  await initialize(view);
  expect(log).toHaveBeenCalledWith('Error saving couple ID:', error);
  expect(coupled).not.toHaveBeenCalled();
  vi.advanceTimersByTime(334);
  await Promise.resolve();
  expect(AsyncStorage.setItem).toHaveBeenCalledTimes(2);
  expect(coupled).toHaveBeenCalledOnce();
  view.ngOnDestroy();
});

test('does not emit after destruction while saving the couple ID', async () => {
  let finishSaving: () => void = () => {};
  vi.mocked(AsyncStorage.setItem).mockReturnValue(new Promise<void>((resolve) => {
    finishSaving = resolve;
  }));
  const lookup = vi.fn(() => of(new HttpResponse({ body: { coupleId: 7 } })));
  const { view, coupled } = createView(lookup);

  await initialize(view);
  view.ngOnDestroy();
  finishSaving();
  await Promise.resolve();
  expect(coupled).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1000);
  expect(lookup).toHaveBeenCalledOnce();
});

test('refreshes incoming requests while the uncoupled view remains open', async () => {
  let requests: unknown[] = [];
  const handle = vi.fn((request: HttpRequest<unknown>) => {
    if (request.url.endsWith('/couple/find/1')) {
      return throwError(() => new HttpErrorResponse({ status: 404 }));
    }
    return of(new HttpResponse({ body: request.url.endsWith('/request/1') ? requests : [] }));
  });

  const view = new RegisteredUncoupledView(new HttpClient({ handle }), new PollingService(), new SoundService());
  await initialize(view);
  expect(view.coupleRequests()).toEqual([]);
  requests = [{ requestId: 3, userIdFrom: 2, userIdTo: 1 }];
  vi.advanceTimersByTime(334);
  expect(view.coupleRequests()).toEqual(requests);
  view.ngOnDestroy();
  const calls = handle.mock.calls.length;
  vi.advanceTimersByTime(1000);
  expect(handle).toHaveBeenCalledTimes(calls);
});

test('refreshes the user list, filters the current user, and cancels pending refreshes', async () => {
  const me = { userId: 1, name: 'Me' };
  const alex = { userId: 2, name: 'Alex' };
  const pending = new Subject<HttpEvent<unknown>>();
  const users = vi.fn()
    .mockReturnValueOnce(of(new HttpResponse({ body: [me] })))
    .mockReturnValueOnce(of(new HttpResponse({ body: [me, alex] })))
    .mockReturnValue(pending);
  const handle = vi.fn((request: HttpRequest<unknown>) => {
    if (request.url.endsWith('/couple/find/1')) return throwError(() => new HttpErrorResponse({ status: 404 }));
    return request.url.endsWith('/users') ? users() : of(new HttpResponse({ body: [] }));
  });
  const view = new RegisteredUncoupledView(new HttpClient({ handle }), new PollingService(), new SoundService());
  await initialize(view);
  expect(users).toHaveBeenCalledOnce();
  expect(view.users()).toEqual([]);
  vi.advanceTimersByTime(5000);
  expect(view.users()).toEqual([alex]);
  vi.advanceTimersByTime(10000);
  expect(users).toHaveBeenCalledTimes(3);
  view.ngOnDestroy();
  pending.next(new HttpResponse({ body: [] }));
  vi.advanceTimersByTime(5000);
  expect(view.users()).toEqual([alex]);
  expect(users).toHaveBeenCalledTimes(3);
});
