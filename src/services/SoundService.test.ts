import { Component } from '@angular/core';
import { Pressable, Text } from '@ng-native/components';
import { render, screen, userEvent } from '@ng-native/testing';
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { expect, test, vi } from 'vitest';
import { SoundFeedbackDirective, SoundService } from './SoundService';

@Component({
  imports: [Pressable, Text, SoundFeedbackDirective],
  template: `<pressable appSound accessibilityRole="button" accessibilityLabel="Continue"><text>Continue</text></pressable>`,
})
class SoundTestView {}

test('plays feedback on native button presses', async () => {
  const sounds = { tap: vi.fn() };
  await render(SoundTestView, { providers: [{ provide: SoundService, useValue: sounds }] });
  await userEvent.setup().press(screen.getByRole('button', { name: 'Continue' }));
  expect(sounds.tap).toHaveBeenCalledOnce();
});

test('a rapid switch or Off cancels pending music starts', async () => {
  vi.mocked(createAudioPlayer).mockClear();
  const service = new SoundService();
  await Promise.all([service.setAmbient('cafe-keys'), service.setAmbient('sunroom')]);
  expect(createAudioPlayer).toHaveBeenCalledTimes(4);
  const player = vi.mocked(createAudioPlayer).mock.results[3].value;
  await Promise.all([service.setAmbient('after-rain'), service.setAmbient('off')]);
  expect(player.pause).toHaveBeenCalledBefore(player.remove);
  expect(player.release).toHaveBeenCalledOnce();
  expect(createAudioPlayer).toHaveBeenCalledTimes(4);
  service.ngOnDestroy();
});

test('plays quiet sounds without interrupting other audio and releases players', async () => {
  vi.mocked(createAudioPlayer).mockClear();
  const service = new SoundService();
  const tap = vi.mocked(createAudioPlayer).mock.results[0].value;
  const success = vi.mocked(createAudioPlayer).mock.results[1].value;
  const explosion = vi.mocked(createAudioPlayer).mock.results[2].value;

  service.tap();
  service.success();
  service.explosion();
  await vi.waitFor(() => {
    expect(tap.play).toHaveBeenCalled();
    expect(success.play).toHaveBeenCalled();
    expect(explosion.play).toHaveBeenCalledOnce();
  });
  expect(setAudioModeAsync).toHaveBeenCalledWith(expect.objectContaining({
    playsInSilentMode: false,
    interruptionMode: 'mixWithOthers',
  }));
  expect(tap.seekTo).toHaveBeenCalledWith(0);
  expect(explosion.seekTo).toHaveBeenCalledWith(0);
  service.ngOnDestroy();
  expect(tap.remove).toHaveBeenCalledOnce();
  expect(success.remove).toHaveBeenCalledOnce();
  expect(explosion.remove).toHaveBeenCalledOnce();
});
