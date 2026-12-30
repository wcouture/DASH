import { Directive, Injectable, OnDestroy } from '@angular/core';
import { type AudioPlayer, createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import tapSound from '../../assets/sounds/tap.wav';
import successSound from '../../assets/sounds/success.wav';
import explosionSound from '../../assets/sounds/explosion.wav';

@Injectable({ providedIn: 'root' })
export class SoundService implements OnDestroy {
  private tapPlayer: AudioPlayer | null = null;
  private successPlayer: AudioPlayer | null = null;
  private explosionPlayer: AudioPlayer | null = null;
  private readonly ready: Promise<boolean>;
  private destroyed = false;

  constructor() {
    try {
      this.tapPlayer = createAudioPlayer(tapSound);
      this.successPlayer = createAudioPlayer(successSound);
      this.explosionPlayer = createAudioPlayer(explosionSound);
      this.tapPlayer.volume = 0.28;
      this.successPlayer.volume = 0.38;
      this.explosionPlayer.volume = 0.48;
      this.ready = setAudioModeAsync({
        playsInSilentMode: false,
        interruptionMode: 'mixWithOthers',
        shouldPlayInBackground: false,
      }).then(() => true, (error) => {
        console.error('Unable to configure UI sounds:', error);
        return false;
      });
    } catch (error) {
      console.error('Unable to initialize UI sounds:', error);
      this.ready = Promise.resolve(false);
    }
  }

  tap(): void {
    void this.play(this.tapPlayer);
  }

  success(): void {
    void this.play(this.successPlayer);
  }

  explosion(): void {
    void this.play(this.explosionPlayer);
  }

  private async play(player: AudioPlayer | null): Promise<void> {
    if (!player || !await this.ready || this.destroyed) return;
    try {
      await player.seekTo(0);
      if (!this.destroyed) player.play();
    } catch (error) {
      console.error('Unable to play UI sound:', error);
    }
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.tapPlayer?.remove();
    this.successPlayer?.remove();
    this.explosionPlayer?.remove();
    this.tapPlayer = null;
    this.successPlayer = null;
    this.explosionPlayer = null;
  }
}

@Directive({
  selector: '[appSound]',
  host: { '(press)': 'play()' },
})
export class SoundFeedbackDirective {
  constructor(private sounds: SoundService) {}

  play(): void {
    this.sounds.tap();
  }
}
