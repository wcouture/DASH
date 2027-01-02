import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen } from '@ng-native/testing';
import { ColorScheme } from '@ng-native/device';
import { GameListComponent } from './game-list';
import { AppearanceTheme } from './shared/appearance-theme';
import { GameService } from '../services/GameService';
import { PollingService } from '../services/PollingService';
import { HttpErrorResponse } from '@angular/common/http';

describe('GameListComponent', () => {
  let gameService: GameService;

  beforeEach(() => {
    gameService = {
      registerGame: vi.fn().mockImplementation(async (title: string, description: string, gameIdentifier: string) => ({
        gameId: gameIdentifier === 'tic-tac-toe' ? 1 : gameIdentifier === 'battleship' ? 2 : 3,
        title, description, gameIdentifier,
      })),
      startGame: vi.fn().mockResolvedValue({ gameRunId: 1, gameId: 1, coupleId: 1, isActive: true, gameState: '{}' }),
      getGameRun: vi.fn().mockResolvedValue(null),
      getGameState: vi.fn().mockResolvedValue('{}'),
      updateGameState: vi.fn().mockResolvedValue(undefined),
      endGame: vi.fn().mockResolvedValue(undefined),
    } as unknown as GameService;
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('renders games list', async () => {
    render(GameListComponent, {
      providers: [{ provide: GameService, useValue: gameService }],
      componentProperties: { coupleId: 1 },
    });

    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(screen.getByText('Games')).toBeDefined();
  });

  it.each([
    ['light', '#d3eaf9', '#f9dce6'],
    ['dark', '#192e43', '#372333'],
  ])('updates the games back button when the palette changes in %s mode', async (scheme, ocean, rose) => {
    const view = await render('<app-game-list [appTheme]="palette" />', {
      imports: [GameListComponent, AppearanceTheme],
      componentProperties: { palette: 'ocean' },
      providers: [
        { provide: GameService, useValue: gameService },
        { provide: ColorScheme.SOURCE, useValue: { current: () => scheme, subscribe: () => () => {} } },
      ],
    });
    const backColor = () => screen.getByRole('button', { name: 'Back to home' }).props['backgroundColor'];
    expect(backColor()).toBe(ocean);
    await view.rerender({ componentProperties: { palette: 'rose' } });
    expect(backColor()).toBe(rose);
  });

  it('displays games in list', async () => {
    render(GameListComponent, {
      providers: [{ provide: GameService, useValue: gameService }],
      componentProperties: { coupleId: 1 },
    });

    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(screen.getByText('Tic Tac Toe')).toBeDefined();
    expect(screen.getByText('Classic Tic Tac Toe game')).toBeDefined();
    expect(screen.getByText('Battleship')).toBeDefined();
    expect(screen.getByText('Draw & Guess')).toBeDefined();
  });

  it('does not navigate when starting a game fails', async () => {
    const component = new GameListComponent(gameService, new PollingService());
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
    const component = new GameListComponent(gameService, new PollingService());
    component.coupleId = 1;
    component.games.set([{ ...component.games()[0], id: 1 }]);

    await component.selectGame(component.games()[0]);

    expect(component.currentView()).toBe('tictactoe');
    expect(component.games()[0].hasActiveGame).toBe(true);
  });

  it('joins an active game when the partner starts it at the same time', async () => {
    const component = new GameListComponent(gameService, new PollingService());
    component.coupleId = 1;
    component.games.set([{ ...component.games()[0], id: 1 }]);
    vi.mocked(gameService.startGame).mockRejectedValue(new HttpErrorResponse({ status: 400 }));
    vi.mocked(gameService.getGameRun).mockResolvedValue({
      gameRunId: 1, gameId: 1, coupleId: 1, isActive: true, gameState: '{}',
    });

    await component.selectGame(component.games()[0]);
    expect(component.currentView()).toBe('tictactoe');
    expect(component.games()[0].hasActiveGame).toBe(true);
  });

  it('updates the active badge while the menu stays open and stops on destruction', async () => {
    vi.useFakeTimers();
    const component = new GameListComponent(gameService, new PollingService());
    component.coupleId = 1;
    component.ngOnInit();
    await vi.advanceTimersByTimeAsync(0);
    expect(component.games()[0].hasActiveGame).toBe(false);

    vi.mocked(gameService.getGameRun).mockResolvedValue({
      gameRunId: 1, gameId: 1, coupleId: 1, isActive: true, gameState: '{}',
    });
    await vi.advanceTimersByTimeAsync(334);
    expect(component.games()[0].hasActiveGame).toBe(true);
    expect(gameService.registerGame).toHaveBeenCalledTimes(3);
    component.ngOnDestroy();
    await vi.advanceTimersByTimeAsync(1000);
    expect(gameService.getGameRun).toHaveBeenCalledTimes(6);
  });

  it('does not replace a newly started game with an older status response', async () => {
    vi.useFakeTimers();
    let finishLookup: (value: null) => void = () => {};
    vi.mocked(gameService.getGameRun).mockImplementation(async (_coupleId, gameId) =>
      gameId === 1 ? new Promise(resolve => { finishLookup = resolve; }) : null
    );
    const component = new GameListComponent(gameService, new PollingService());
    component.coupleId = 1;
    component.games.set([{ ...component.games()[0], id: 1 }]);
    component.ngOnInit();
    await component.selectGame(component.games()[0]);
    finishLookup(null);
    await vi.advanceTimersByTimeAsync(0);

    expect(component.games()[0].hasActiveGame).toBe(true);
    component.ngOnDestroy();
  });

  it.each([
    ['battleship', 'battleship'],
    ['draw-guess', 'draw-guess'],
  ] as const)('opens %s after starting its game', async (identifier, expectedView) => {
    const component = new GameListComponent(gameService, new PollingService());
    component.coupleId = 1;
    const game = component.games().find(item => item.gameIdentifier === identifier)!;
    await component.selectGame({ ...game, id: 2 });
    expect(component.currentView()).toBe(expectedView);
    expect(component.selectedGameId()).toBe(2);
  });

  it('keeps other games playable and retries a failed registration', async () => {
    vi.useFakeTimers();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    let offline = true;
    vi.mocked(gameService.registerGame).mockImplementation(async (title, description, gameIdentifier) => {
      if (gameIdentifier === 'battleship' && offline) throw new Error('offline');
      return {
        gameId: gameIdentifier === 'tic-tac-toe' ? 1 : gameIdentifier === 'battleship' ? 2 : 3,
        title, description, gameIdentifier,
      };
    });
    const component = new GameListComponent(gameService, new PollingService());
    component.coupleId = 1;
    component.ngOnInit();
    await vi.advanceTimersByTimeAsync(0);
    expect(component.games().map(game => game.id)).toEqual([1, -2, 3]);
    expect(component.games()[1].registrationFailed).toBe(true);
    offline = false;
    await vi.advanceTimersByTimeAsync(5400);
    expect(component.games().map(game => game.id)).toEqual([1, 2, 3]);
    expect(component.games()[1].registrationFailed).toBe(false);
    component.ngOnDestroy();
  });
});
