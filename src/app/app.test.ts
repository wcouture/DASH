import { signal } from '@angular/core';
import { AppState } from '@ng-native/device';
import { fireEvent, render, screen, userEvent } from '@ng-native/testing';
import { expect, test, beforeEach, vi } from 'vitest';
import { App } from './app.ts';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { HttpClient } from '@angular/common/http';
import { of } from 'rxjs';
import { createAudioPlayer } from 'expo-audio';
import { SoundService } from '../services/SoundService';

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

  expect(await screen.findByText('Create your profile')).toBeTruthy();
});

test('reminds after five foreground minutes and requires an uninterrupted ten-second hold each time', async () => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
  const active = signal(true);
  const sounds = { setAmbient: vi.fn(), success: vi.fn() };
  vi.mocked(AsyncStorage.getItem).mockImplementation(async key => key === 'appearance.background' ? 'solid:ocean' : null);
  try {
    const app = await render(App, { os: 'ios', providers: [
      { provide: AppState, useValue: { active } },
      { provide: SoundService, useValue: sounds },
    ] });
    await screen.findByText('Create your profile');
    const advance = async (ms: number) => {
      vi.advanceTimersByTime(ms);
      await app.detectChanges();
    };
    const alert = () => screen.queryByText('Blinker time!');
    const touch = async (event: 'touchStart' | 'touchEnd' | 'touchCancel') => {
      const button = screen.getByRole('button', { name: 'I assert I hit the blinker' });
      const point = { target: button.reactTag, identifier: 0, pageX: 0, pageY: 0, timestamp: Date.now() };
      await fireEvent(button, event, { ...point, touches: event === 'touchStart' ? [point] : [], changedTouches: [point] });
    };
    await advance(299_999);
    expect(alert()).toBeNull();
    active.set(false);
    await app.detectChanges();
    await advance(300_000);
    active.set(true);
    await app.detectChanges();
    await advance(299_999);
    expect(alert()).toBeNull();
    await advance(1);
    expect(alert()).toBeTruthy();
    expect(screen.getByRole('button', { name: 'I assert I hit the blinker' }).props['backgroundColor']).toBe('#496c88');
    await advance(5000);
    expect(sounds.success).toHaveBeenCalledTimes(2);

    await touch('touchStart');
    await advance(9999);
    expect(screen.getByText('1s')).toBeTruthy();
    await touch('touchEnd');
    await advance(1);
    expect(screen.getByText('10s')).toBeTruthy();
    await touch('touchStart');
    await advance(3000);
    await touch('touchCancel');
    await advance(7000);
    expect(screen.getByText('10s')).toBeTruthy();
    await touch('touchStart');
    await advance(5000);
    active.set(false);
    await app.detectChanges();
    await advance(10_000);
    active.set(true);
    await app.detectChanges();
    expect(screen.getByText('10s')).toBeTruthy();
    await touch('touchStart');
    await advance(9999);
    expect(alert()).toBeTruthy();
    await advance(1);
    expect(alert()).toBeNull();
    await advance(299_999);
    expect(alert()).toBeNull();
    await advance(1);
    expect(alert()).toBeTruthy();
    app.unmount();
    expect(vi.getTimerCount()).toBe(0);
  } finally {
    vi.useRealTimers();
  }
});

test('collects first and last names in separate steps and keeps input when going back', async () => {
  (global.fetch as any).mockResolvedValueOnce({
    ok: true,
    json: async () => ({ name: 'Alex Lee', userId: 123 }),
  });

  await render(App);
  const user = userEvent.setup();
  const firstName = await screen.findByLabelText('First name');
  expect(screen.queryByLabelText('Last name')).toBeNull();
  expect(screen.getByRole('button', { name: 'Next' }).props['accessibilityState']).toMatchObject({ disabled: true });
  await user.type(firstName, ' Alex ');
  await user.press(screen.getByRole('button', { name: 'Next' }));
  expect(screen.queryByLabelText('First name')).toBeNull();
  expect(global.fetch).not.toHaveBeenCalled();
  await user.type(screen.getByLabelText('Last name'), ' Lee ');
  await user.press(screen.getByRole('button', { name: 'Back' }));
  expect(screen.getByDisplayValue(' Alex ')).toBeTruthy();
  await user.press(screen.getByRole('button', { name: 'Next' }));
  expect(screen.getByDisplayValue(' Lee ')).toBeTruthy();
  await user.press(screen.getByRole('button', { name: 'Create profile' }));

  expect(global.fetch).toHaveBeenCalledWith(
    'https://test.example/user',
    expect.objectContaining({ method: 'POST', body: JSON.stringify({ name: 'Alex Lee', userId: 0 }) }),
  );
  expect(AsyncStorage.setItem).toHaveBeenCalledWith('userId', '123');
  expect(await screen.findByRole('button', { name: 'Continue' })).toBeTruthy();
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
  const primaryColor = () => screen.getByRole('button', { name: 'Next' }).props['backgroundColor'];

  const app = await render(App);
  await screen.findByText('Create your profile');
  expect(surface()['backgroundColor']).toBe('rgb(247, 245, 241)');
  expect(primaryColor()).toBe('rgb(101, 82, 168)');

  await press('Style');
  await press('Orbit');
  await press('Colors');
  await press('Ocean');
  expect(backdrop().props['backgroundColor']).toBe('#edf7ff');
  expect(backdrop().children[0]?.props['borderTopColor']).toBe('#d3eaf9');
  expect(surface()['backgroundColor']).toBe('rgb(247, 245, 241)');
  await press('Cancel');
  expect(storage.has(key)).toBe(false);
  expect(screen.queryByTestId('app-backdrop', backdropOptions)).toBeNull();
  expect(primaryColor()).toBe('rgb(101, 82, 168)');

  await press('Style');
  await press('Orbit');
  await press('Colors');
  await press('Ocean');
  await press('Apply background');
  expect(storage.get(key)).toBe('orbit:ocean');
  expect(backdrop().props['backgroundColor']).toBe('#edf7ff');
  expect(surface()['backgroundColor']).toBe('transparent');
  expect(primaryColor()).toBe('#496c88');
  expect(global.fetch).not.toHaveBeenCalled();

  app.unmount();
  await render(App);
  await screen.findByText('Create your profile');
  expect(backdrop().props['backgroundColor']).toBe('#edf7ff');
  expect(surface()['backgroundColor']).toBe('transparent');

  await press('Style');
  await press('Default');
  await press('Apply background');
  expect(storage.has(key)).toBe(false);
  expect(screen.queryByTestId('app-backdrop', backdropOptions)).toBeNull();
  expect(surface()['backgroundColor']).toBe('rgb(247, 245, 241)');
  expect(primaryColor()).toBe('rgb(101, 82, 168)');
});

test('draws the open window scene beneath the app and the style preview', async () => {
  vi.mocked(AsyncStorage.getItem).mockImplementation(async (name) => name === 'appearance.background' ? 'window:lavender' : null);
  // A backdrop raised by a z-index inside it is drawn over everything after it.
  const raised = () => screen.getAllByTestId('app-backdrop', { includeHiddenElements: true })
    .map(backdrop => backdrop.parent?.props['zIndex']);

  await render(App);
  await screen.findByText('Create your profile');
  expect(raised()).toEqual([undefined]);

  await userEvent.setup().press(screen.getByRole('button', { name: 'Style' }));
  expect(raised()).toEqual([undefined, undefined]);
});

test('keeps the previous background and lets the user retry a failed save', async () => {
  const error = new Error('Storage unavailable');
  vi.mocked(AsyncStorage.setItem).mockRejectedValueOnce(error);
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  const press = async (name: string) => userEvent.setup().press(screen.getByRole('button', { name }));

  try {
    await render(App);
    await screen.findByText('Create your profile');
    await press('Style');
    await press('Colors');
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

test('previews one track at a time, reverts on cancel and keeps the applied track across launches', async () => {
  const key = 'appearance.background';
  const storage = new Map<string, string>();
  vi.mocked(AsyncStorage.getItem).mockImplementation(async (name) => storage.get(name) ?? null);
  vi.mocked(AsyncStorage.setItem).mockImplementation(async (name, value) => { storage.set(name, value); });
  const user = userEvent.setup();
  const press = (name: string) => user.press(screen.getByRole('button', { name }));
  const sceneSwitch = () => screen.getByRole('switch', { name: 'Scene motion' });
  const app = await render(App);
  await screen.findByText('Create your profile');
  expect(createAudioPlayer).toHaveBeenCalledTimes(3);

  await press('Style');
  await press('Open Window');
  await user.press(sceneSwitch());
  await press('Music');
  await press('Jazz Brunch');
  const jazz = vi.mocked(createAudioPlayer).mock.results[3].value;
  expect(jazz.play).toHaveBeenCalledOnce();
  await press('After Rain');
  const rain = vi.mocked(createAudioPlayer).mock.results[4].value;
  expect(jazz.pause).toHaveBeenCalledBefore(rain.play);
  expect(jazz.release).toHaveBeenCalledBefore(rain.play);
  expect(rain.volume).toBeLessThan(jazz.volume / 2);
  await press('Cancel');
  expect(rain.pause).toHaveBeenCalledOnce();
  expect(createAudioPlayer).toHaveBeenCalledTimes(5);
  expect(storage.has(key)).toBe(false);

  await press('Style');
  await press('Rainy Window');
  await user.press(sceneSwitch());
  await press('Colors');
  await press('Lagoon');
  await press('Music');
  await press('Gymnopedie No. 1');
  await press('Apply background');
  expect(storage.get(key)).toBe('rain:lagoon:still:moon-tide');
  expect(createAudioPlayer).toHaveBeenCalledTimes(6);
  const player = vi.mocked(createAudioPlayer).mock.results[5].value;
  expect(player.loop).toBe(true);
  expect(player.play).toHaveBeenCalledOnce();
  app.unmount();
  expect(player.remove).toHaveBeenCalledOnce();

  await render(App);
  await screen.findByText('Create your profile');
  await press('Style');
  expect(sceneSwitch().props['accessibilityState']).toMatchObject({ checked: false });
  await press('Default');
  await press('Music');
  expect(screen.getByRole('button', { name: 'Gymnopedie No. 1' }).props['accessibilityState']).toMatchObject({ selected: true });
  await press('Apply background');
  expect(storage.get(key)).toBe('default:default:still:moon-tide');
  expect(screen.queryByTestId('app-backdrop', { includeHiddenElements: true })).toBeNull();
  expect(createAudioPlayer).toHaveBeenCalledTimes(10);
  await press('Style');
  await press('Music');
  await press('Off');
  expect(vi.mocked(createAudioPlayer).mock.results[9].value.pause).toHaveBeenCalledOnce();
  await press('Cancel');
  expect(vi.mocked(createAudioPlayer).mock.calls[10]).toEqual(vi.mocked(createAudioPlayer).mock.calls[9]);
});

