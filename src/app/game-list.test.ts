import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen } from '@ng-native/testing';
import { GameListComponent } from './game-list';
import { GameService } from '../services/GameService';

describe('GameListComponent', () => {
  let gameService: GameService;

  beforeEach(() => {
    gameService = {
      registerGame: vi.fn().mockResolvedValue(undefined),
      startGame: vi.fn().mockResolvedValue({ gameRunId: 1, gameId: 1, coupleId: 1, isActive: true, gameState: '{}' }),
      getGameRun: vi.fn().mockResolvedValue(null),
      getGameState: vi.fn().mockResolvedValue('{}'),
      updateGameState: vi.fn().mockResolvedValue(undefined),
      endGame: vi.fn().mockResolvedValue(undefined),
    } as unknown as GameService;
  });

  it('renders games list', async () => {
    render(GameListComponent, {
      providers: [{ provide: GameService, useValue: gameService }],
      componentProperties: { coupleId: 1 },
    });

    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(screen.getByText('Games')).toBeDefined();
  });

  it('displays games in list', async () => {
    render(GameListComponent, {
      providers: [{ provide: GameService, useValue: gameService }],
      componentProperties: { coupleId: 1 },
    });

    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(screen.getByText('Tic Tac Toe')).toBeDefined();
    expect(screen.getByText('Classic Tic Tac Toe game')).toBeDefined();
  });
});
