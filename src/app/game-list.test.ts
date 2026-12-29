import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen } from '@ng-native/testing';
import { GameListComponent } from './game-list';
import { GameService } from '../services/GameService';

describe('GameListComponent', () => {
  let gameService: GameService;

  beforeEach(() => {
    gameService = {
      registerGame: vi.fn().mockResolvedValue({ gameId: 1, title: 'Tic Tac Toe', description: 'Classic Tic Tac Toe game', gameIdentifier: 'tic-tac-toe' }),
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

  it('does not navigate when starting a game fails', async () => {
    const component = new GameListComponent(gameService);
    component.coupleId = 1;
    component.games.set([{ ...component.games()[0], id: 1 }]);
    vi.mocked(gameService.startGame).mockRejectedValue(new Error('start failed'));
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    await component.selectGame(component.games()[0]);

    expect(component.currentView()).toBe('list');
    expect(component.games()[0].hasActiveGame).toBe(false);
    consoleError.mockRestore();
  });

  it('marks a successfully started game as active', async () => {
    const component = new GameListComponent(gameService);
    component.coupleId = 1;
    component.games.set([{ ...component.games()[0], id: 1 }]);

    await component.selectGame(component.games()[0]);

    expect(component.currentView()).toBe('tictactoe');
    expect(component.games()[0].hasActiveGame).toBe(true);
  });
});
