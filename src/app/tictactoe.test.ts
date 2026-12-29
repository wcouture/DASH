import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HttpClient } from '@angular/common/http';
import { of } from 'rxjs';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { TicTacToeComponent } from './tictactoe';
import { GameService } from '../services/GameService';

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
        CoupleId: '7',
        User1Id: 'user-1',
        User2Id: 'user-2',
      })),
    } as unknown as HttpClient;
  });

  it('assigns opposite symbols using couple user ordering', async () => {
    const component = new TicTacToeComponent(gameService, http);
    component.coupleId = 7;
    vi.mocked(AsyncStorage.getItem).mockResolvedValueOnce('user-2');

    await (component as unknown as { loadUserSymbol(): Promise<void> }).loadUserSymbol();

    expect(component.userSymbol()).toBe('O');
  });

  it('refreshes its state from the API', async () => {
    const component = new TicTacToeComponent(gameService, http);
    component.coupleId = 7;
    component.gameId = 1;
    const remoteState = {
      board: ['X', null, null, null, 'O', null, null, null, null],
      currentPlayer: 'X' as const,
      winner: null,
      gameOverReason: null,
    };
    vi.mocked(gameService.getGameState).mockResolvedValue(JSON.stringify(remoteState));

    await (component as unknown as { refreshGameState(): Promise<void> }).refreshGameState();

    expect(component.gameState()).toEqual(remoteState);
  });

  it('keeps the previous state when saving a move fails', async () => {
    const component = new TicTacToeComponent(gameService, http);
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
});
