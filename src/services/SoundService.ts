import { Directive, Injectable, OnDestroy, signal } from '@angular/core';
import { type AudioPlayer, createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import tapSound from '../../assets/sounds/tap.wav';
import successSound from '../../assets/sounds/success.wav';
import explosionSound from '../../assets/sounds/explosion.wav';
import { ambientTracks, type AmbientTrack } from './ambient-tracks';

@Injectable({ providedIn: 'root' })
export class SoundService implements OnDestroy {
  private tapPlayer: AudioPlayer | null = null;
  private successPlayer: AudioPlayer | null = null;
  private explosionPlayer: AudioPlayer | null = null;
  private ambientPlayer: AudioPlayer | null = null;
  private ambientRequest = 0;
  private readonly ambientFailed = signal(false);
  readonly ambientError = this.ambientFailed.asReadonly();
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

  async setAmbient(track: AmbientTrack): Promise<void> {
    const request = ++this.ambientRequest;
    this.ambientFailed.set(false);
    this.releaseAmbient();
    const source = ambientTracks.find(option => option.id === track)?.source;
    if (source == null) return;

    const ready = await this.ready;
    if (this.destroyed || request !== this.ambientRequest) return;
    if (!ready) {
      this.ambientFailed.set(true);
      return;
    }

    try {
      const player = createAudioPlayer(source);
      this.ambientPlayer = player;
      player.loop = true;
      player.volume = track === 'after-rain' ? 0.065 : 0.22;
      player.addListener('playbackStatusUpdate', ({ error }) => {
        if (error && this.ambientPlayer === player) this.reportAmbientError(error);
      });
      player.play();
    } catch (error) {
      this.reportAmbientError(error);
    }
  }

  private reportAmbientError(error: unknown): void {
    console.error('Unable to play background music:', error);
    this.ambientFailed.set(true);
    this.releaseAmbient();
  }

  private releaseAmbient(): void {
    const player = this.ambientPlayer;
    if (!player) return;
    this.ambientPlayer = null;
    // On iOS remove() unregisters the player but doesn't pause its AVPlayer.
    try {
      player.pause();
      player.remove();
    } finally {
      player.release();
    }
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
    this.releaseAmbient();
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
