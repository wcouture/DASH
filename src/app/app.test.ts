import { render, screen, userEvent } from '@ng-native/testing';
import { expect, test, beforeEach, vi } from 'vitest';
import { App } from './app.ts';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { HttpClient } from '@angular/common/http';
import { of } from 'rxjs';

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
  vi.mocked(AsyncStorage.getItem).mockReset().mockResolvedValue(null);
  vi.mocked(AsyncStorage.setItem).mockReset().mockResolvedValue();
  vi.mocked(AsyncStorage.removeItem).mockReset().mockResolvedValue();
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

test.each([null, '0.0.0'])('keeps the existing couple when the legacy version is %s', async (storedVersion) => {
  const storage = new Map<string, string>([['userId', '123'], ['userCoupleId', '456']]);
  if (storedVersion !== null) storage.set('appVersion', storedVersion);
  vi.mocked(AsyncStorage.getItem).mockImplementation(async (key) => storage.get(key) ?? null);
  const get = vi.fn((url: string) => url.includes('/couple/')
    ? of({ coupleId: 456, user1Id: 123, user2Id: 789 })
    : of({ name: url.endsWith('/123') ? 'You' : 'Partner' }));
  await render(App, { providers: [{ provide: HttpClient, useValue: { get } }] });

  expect(await screen.findByText('Your Partner')).toBeTruthy();
  expect(get).toHaveBeenCalledWith('https://test.example/couple/123');
  expect(AsyncStorage.removeItem).not.toHaveBeenCalled();
  expect(AsyncStorage.setItem).not.toHaveBeenCalled();
});

test('shows a startup error if saved identity cannot be read', async () => {
  const error = new Error('Storage unavailable');
  vi.mocked(AsyncStorage.getItem).mockRejectedValueOnce(error);
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});

  try {
    await render(App);

    expect(await screen.findByText('Unable to initialize the app. Please restart it.')).toBeTruthy();
    expect(log).toHaveBeenCalledWith('Failed to initialize app:', error);
  } finally {
    log.mockRestore();
  }
});

test('previews, applies, restores on restart, and resets a local background', async () => {
  const key = 'appearance.background';
  const storage = new Map<string, string>();
  vi.mocked(AsyncStorage.getItem).mockImplementation(async (name) => storage.get(name) ?? null);
  vi.mocked(AsyncStorage.setItem).mockImplementation(async (name, value) => { storage.set(name, value); });
  vi.mocked(AsyncStorage.removeItem).mockImplementation(async (name) => { storage.delete(name); });
  const press = async (name: string) => userEvent.setup().press(screen.getByRole('button', { name }));
  const backdropOptions = { includeHiddenElements: true };
  const backdrop = () => screen.getByTestId('app-backdrop', backdropOptions);
  const surface = () => screen.getByTestId('registration-screen').props;

  const app = await render(App);
  await screen.findByText('You are not registered.');
  expect(surface()['backgroundColor']).toBe('rgb(247, 245, 241)');

  await press('Style');
  await press('Orbit');
  await press('Ocean');
  expect(backdrop().props['backgroundColor']).toBe('rgb(237, 247, 255)');
  expect(backdrop().children[0]?.props['borderTopColor']).toBe('rgb(211, 234, 249)');
  expect(surface()['backgroundColor']).toBe('rgb(247, 245, 241)');
  await press('Cancel');
  expect(storage.has(key)).toBe(false);
  expect(screen.queryByTestId('app-backdrop', backdropOptions)).toBeNull();

  await press('Style');
  await press('Orbit');
  await press('Ocean');
  await press('Apply background');
  expect(storage.get(key)).toBe('orbit:ocean');
  expect(backdrop().props['backgroundColor']).toBe('rgb(237, 247, 255)');
  expect(surface()['backgroundColor']).toBe('transparent');
  expect(global.fetch).not.toHaveBeenCalled();

  app.unmount();
  await render(App);
  await screen.findByText('You are not registered.');
  expect(backdrop().props['backgroundColor']).toBe('rgb(237, 247, 255)');
  expect(surface()['backgroundColor']).toBe('transparent');

  await press('Style');
  await press('Default');
  await press('Apply background');
  expect(storage.has(key)).toBe(false);
  expect(screen.queryByTestId('app-backdrop', backdropOptions)).toBeNull();
  expect(surface()['backgroundColor']).toBe('rgb(247, 245, 241)');
});

test('keeps the previous background and lets the user retry a failed save', async () => {
  const error = new Error('Storage unavailable');
  vi.mocked(AsyncStorage.setItem).mockRejectedValueOnce(error);
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  const press = async (name: string) => userEvent.setup().press(screen.getByRole('button', { name }));

  try {
    await render(App);
    await screen.findByText('You are not registered.');
    await press('Style');
    await press('Sage');
    await press('Apply background');

    expect(await screen.findByText("Couldn't save your background. Please try again.")).toBeTruthy();
    expect(screen.getByTestId('registration-screen').props['backgroundColor']).toBe('rgb(247, 245, 241)');
    expect(log).toHaveBeenCalledWith('Failed to save background preference:', error);

    await press('Apply background');
    expect(screen.queryByText("Couldn't save your background. Please try again.")).toBeNull();
    expect(screen.getByTestId('registration-screen').props['backgroundColor']).toBe('transparent');
    expect(AsyncStorage.setItem).toHaveBeenLastCalledWith('appearance.background', 'solid:sage');
  } finally {
    log.mockRestore();
  }
});

