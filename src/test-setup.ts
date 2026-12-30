import { vi } from 'vitest';

vi.mock('expo-audio', () => ({
  createAudioPlayer: vi.fn(() => ({
    volume: 0,
    seekTo: vi.fn().mockResolvedValue(undefined),
    play: vi.fn(),
    remove: vi.fn(),
  })),
  setAudioModeAsync: vi.fn().mockResolvedValue(undefined),
}));
