import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HttpClient } from '@angular/common/http';
import { of } from 'rxjs';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { TicTacToeComponent } from './tictactoe';
import { GameService } from '../services/GameService';
import { PollingService } from '../services/PollingService';

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: vi.fn(),
  },
}));

describe('TicTacToeComponent', () => {
  let gameService: GameService;
  let http: HttpClient;

  beforeEach(() => {
    gameService = {
      getGameRun: vi.fn(),
      getGameState: vi.fn(),
      updateGameState: vi.fn(),
      endGame: vi.fn(),
      startGame: vi.fn(),
    } as unknown as GameService;
    http = {
      get: vi.fn().mockReturnValue(of({
        coupleId: 7,
        user1Id: 1,
        user2Id: 2,
        createdDate: '2026-01-01T00:00:00Z',
      })),
    } as unknown as HttpClient;
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('assigns opposite symbols using couple user ordering', async () => {
    const component = new TicTacToeComponent(gameService, http, new PollingService());
    component.coupleId = 7;
    vi.mocked(AsyncStorage.getItem).mockResolvedValueOnce('2');

    await (component as unknown as { loadUserSymbol(): Promise<void> }).loadUserSymbol();

    expect(component.userSymbol()).toBe('O');
    expect(http.get).toHaveBeenCalledWith(expect.stringMatching(/\/couple\/2$/));
  });

  it('refreshes its state from the API', async () => {
    const component = new TicTacToeComponent(gameService, http, new PollingService());
    component.coupleId = 7;
    component.gameId = 1;
    const remoteState = {
      board: ['X', null, null, null, 'O', null, null, null, null],
      currentPlayer: 'X' as const,
      winner: null,
      gameOverReason: null,
    };
    vi.mocked(gameService.getGameRun).mockResolvedValue({
      gameRunId: 1, gameId: 1, coupleId: 7, isActive: true, gameState: JSON.stringify(remoteState),
    });

    await (component as unknown as { refreshGameState(): Promise<void> }).refreshGameState();

    expect(component.gameState()).toEqual(remoteState);
  });

  it('keeps the previous state when saving a move fails', async () => {
    const component = new TicTacToeComponent(gameService, http, new PollingService());
    component.coupleId = 7;
    component.gameId = 1;
    component.userSymbol.set('X');
    const initialState = {
      board: Array(9).fill(null),
      currentPlayer: 'X' as const,
      winner: null,
      gameOverReason: null,
    };
    component.gameState.set(initialState);
    vi.mocked(gameService.updateGameState).mockRejectedValue(new Error('save failed'));
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    await component.makeMove(0);

    expect(component.gameState()).toEqual(initialState);
    consoleError.mockRestore();
  });

  it('does not overwrite a saved move with an older refresh', async () => {
    const component = new TicTacToeComponent(gameService, http, new PollingService());
    component.coupleId = 7;
    component.gameId = 1;
    component.userSymbol.set('X');
    const oldState = { board: Array(9).fill(null), currentPlayer: 'X' as const, winner: null, gameOverReason: null };
    component.gameState.set(oldState);
    let finishLookup: (value: { gameRunId: number; gameId: number; coupleId: number; isActive: boolean; gameState: string }) => void = () => {};
    vi.mocked(gameService.getGameRun).mockReturnValue(new Promise(resolve => { finishLookup = resolve; }));
    vi.mocked(gameService.updateGameState).mockResolvedValue();

    const refresh = (component as unknown as { refreshGameState(): Promise<void> }).refreshGameState();
    await component.makeMove(0);
    finishLookup({ gameRunId: 1, gameId: 1, coupleId: 7, isActive: true, gameState: JSON.stringify(oldState) });
    await refresh;
    expect(component.gameState()?.board[0]).toBe('X');
  });

  it('updates a game in place, including a partner reset, and stops when closed', async () => {
    vi.useFakeTimers();
    vi.mocked(AsyncStorage.getItem).mockResolvedValue('1');
    const state = { board: ['X', null, null, null, null, null, null, null, null], currentPlayer: 'O', winner: null, gameOverReason: null };
    const run = { gameRunId: 1, gameId: 1, coupleId: 7, isActive: true, gameState: JSON.stringify(state) };
    vi.mocked(gameService.getGameRun).mockResolvedValueOnce(run).mockResolvedValue({ ...run, gameState: '{}' });
    const component = new TicTacToeComponent(gameService, http, new PollingService());
    component.coupleId = 7;
    component.gameId = 1;
    component.ngOnInit();
    await vi.advanceTimersByTimeAsync(0);
    expect(component.gameState()?.board[0]).toBe('X');
    await vi.advanceTimersByTimeAsync(334);
    expect(component.gameState()?.board[0]).toBeNull();
    expect(component.gameState()?.currentPlayer).toBe('X');
    component.ngOnDestroy();
    await vi.advanceTimersByTimeAsync(1000);
    expect(gameService.getGameRun).toHaveBeenCalledTimes(2);
  });

  it('retries initialization after a temporary failure', async () => {
    vi.useFakeTimers();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(AsyncStorage.getItem).mockResolvedValue('1');
    vi.mocked(gameService.getGameRun)
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue({ gameRunId: 1, gameId: 1, coupleId: 7, isActive: true, gameState: '{}' });
    const component = new TicTacToeComponent(gameService, http, new PollingService());
    component.coupleId = 7;
    component.gameId = 1;
    component.ngOnInit();
    await vi.advanceTimersByTimeAsync(0);
    expect(component.gameState()).toBeNull();
    await vi.advanceTimersByTimeAsync(334);
    expect(component.gameState()?.currentPlayer).toBe('X');
    expect(component.userSymbol()).toBe('X');
    component.ngOnDestroy();
  });
});
