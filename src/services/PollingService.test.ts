import { EMPTY, Subject, throwError } from 'rxjs';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { PollingService } from './PollingService';

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

test('runs independent jobs immediately, skips overlapping work, and disposes each job', () => {
  const service = new PollingService();
  const pending = new Subject<void>();
  const first = vi.fn(() => pending);
  const second = vi.fn(() => EMPTY);
  const firstSubscription = service.watch(first);
  const secondSubscription = service.watch(second);

  vi.advanceTimersByTime(1000);
  expect(first).toHaveBeenCalledOnce();
  expect(second).toHaveBeenCalledTimes(4);
  pending.complete();
  vi.advanceTimersByTime(334);
  expect(first).toHaveBeenCalledTimes(2);
  firstSubscription.unsubscribe();
  secondSubscription.unsubscribe();
  vi.advanceTimersByTime(1000);
  expect(first).toHaveBeenCalledTimes(2);
  expect(second).toHaveBeenCalledTimes(5);
});

test('logs a failed job and retries it on the next tick', () => {
  const error = new Error('offline');
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  const task = vi.fn().mockReturnValueOnce(throwError(() => error)).mockReturnValue(EMPTY);
  const subscription = new PollingService().watch(task);

  expect(log).toHaveBeenCalledWith('Background refresh failed:', error);
  vi.advanceTimersByTime(334);
  expect(task).toHaveBeenCalledTimes(2);
  subscription.unsubscribe();
});
