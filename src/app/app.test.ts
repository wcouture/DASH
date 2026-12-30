import { render, screen, userEvent } from '@ng-native/testing';
import { expect, test, beforeEach, vi, afterEach } from 'vitest';
import { App } from './app.ts';
import AsyncStorage from '@react-native-async-storage/async-storage';
import appConfig from '../../app.json';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';

vi.mock('../environment', () => ({
  environment: { apiUrl: 'https://test.example' },
}));

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: vi.fn(() => Promise.resolve(null)),
    setItem: vi.fn(() => Promise.resolve()),
    removeItem: vi.fn(() => Promise.resolve()),
  },
}));

global.fetch = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(AsyncStorage.getItem).mockReset();
  vi.mocked(AsyncStorage.setItem).mockReset().mockResolvedValue();
  vi.mocked(AsyncStorage.removeItem).mockReset().mockResolvedValue();
  vi.mocked(AsyncStorage.getItem).mockImplementation(async (key) =>
    key === 'appVersion' ? appConfig.expo.version : null
  );
});

test('renders unregistered view when user is not registered', async () => {
  await render(App);

  expect(await screen.findByText('You are not registered.')).toBeTruthy();
});

test('calls checkUserStatus callback when user registers', async () => {
  (global.fetch as any).mockResolvedValueOnce({
    ok: true,
    json: async () => ({ name: 'testuser', userId: 123 }),
  });

  await render(App);

  await screen.findByText('You are not registered.');
  const usernameInput = screen.getByDisplayValue('');
  await userEvent.setup().type(usernameInput, 'testuser');
  
  const registerButton = screen.getByRole('button', { name: 'Register' });
  await userEvent.setup().press(registerButton);

  expect(global.fetch).toHaveBeenCalledWith(
    'https://test.example/user',
    expect.objectContaining({ method: 'POST' })
  );
  expect(AsyncStorage.setItem).toHaveBeenCalledWith('userId', '123');
});

test.each([null, '0.0.0'])('clears the old identity before loading status for version %s', async (storedVersion) => {
  const storage = new Map<string, string>([['userId', '123'], ['userCoupleId', '456']]);
  if (storedVersion !== null) storage.set('appVersion', storedVersion);
  vi.mocked(AsyncStorage.getItem).mockImplementation(async (key) => storage.get(key) ?? null);
  vi.mocked(AsyncStorage.removeItem).mockImplementation(async (key) => { storage.delete(key); });
  vi.mocked(AsyncStorage.setItem).mockImplementation(async (key, value) => { storage.set(key, value); });

  await render(App);
  expect(await screen.findByText('You are not registered.')).toBeTruthy();

  expect(AsyncStorage.removeItem).toHaveBeenCalledTimes(2);
  expect(AsyncStorage.removeItem).toHaveBeenCalledWith('userId');
  expect(AsyncStorage.removeItem).toHaveBeenCalledWith('userCoupleId');
  expect(AsyncStorage.setItem).toHaveBeenCalledWith('appVersion', appConfig.expo.version);
  expect(vi.mocked(AsyncStorage.removeItem).mock.invocationCallOrder[0])
    .toBeLessThan(vi.mocked(AsyncStorage.getItem).mock.invocationCallOrder[1]);
  expect(storage.has('userId')).toBe(false);
  expect(storage.has('userCoupleId')).toBe(false);
  expect(storage.get('appVersion')).toBe(appConfig.expo.version);
});

test('preserves the identity when the version is unchanged', async () => {
  vi.mocked(AsyncStorage.getItem).mockImplementation(async (key) =>
    key === 'appVersion' ? appConfig.expo.version : key === 'userId' ? '123' : null
  );
  const get = vi.fn((url: string) => url.includes('/couple/find/')
    ? throwError(() => new HttpErrorResponse({ status: 404 }))
    : of([]));
  await render(App, { providers: [{ provide: HttpClient, useValue: { get } }] });

  expect(await screen.findByText('Select a user to couple your account')).toBeTruthy();
  expect(AsyncStorage.removeItem).not.toHaveBeenCalled();
  expect(AsyncStorage.setItem).not.toHaveBeenCalledWith('appVersion', expect.anything());
});

test('shows an error and does not record the version if identity removal fails', async () => {
  const error = new Error('Storage unavailable');
  vi.mocked(AsyncStorage.getItem).mockResolvedValue(null);
  vi.mocked(AsyncStorage.removeItem).mockRejectedValueOnce(error);
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});

  try {
    await render(App);

    expect(await screen.findByText('Unable to initialize the app. Please restart it.')).toBeTruthy();
    expect(AsyncStorage.setItem).not.toHaveBeenCalledWith('appVersion', expect.anything());
    expect(log).toHaveBeenCalledWith('Failed to initialize app:', error);
  } finally {
    log.mockRestore();
  }
});

