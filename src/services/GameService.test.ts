import { describe, expect, it, vi } from 'vitest';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { GameService } from './GameService';

vi.mock('../environment', () => ({
  environment: { apiUrl: 'https://test.example' },
}));

describe('GameService', () => {
  it('uses the configured API root for game requests', async () => {
    const http = {
      post: vi.fn().mockReturnValueOnce(of({ gameId: 1 })).mockReturnValue(of({})),
      get: vi.fn().mockReturnValue(of('{}')),
      put: vi.fn().mockReturnValue(of({})),
      delete: vi.fn().mockReturnValue(of({})),
    };
    const service = new GameService(http as unknown as HttpClient);

    await service.registerGame('Title', 'Description', 'game');
    await service.startGame(7, 1);
    await service.getGameRun(7, 1);
    await service.getGameState(7, 1);
    await service.updateGameState(7, 1, '{}');
    await service.endGame(7, 1);

    expect(http.post).toHaveBeenNthCalledWith(1, 'https://test.example/game/register', {
      title: 'Title', description: 'Description', gameId: 'game',
    });
    expect(http.post).toHaveBeenNthCalledWith(2, 'https://test.example/game/start', {
      coupleId: 7, gameId: 1,
    });
    expect(http.get).toHaveBeenNthCalledWith(1, 'https://test.example/game/7/1');
    expect(http.get).toHaveBeenNthCalledWith(2, 'https://test.example/game/7/1/state');
    expect(http.put).toHaveBeenCalledWith('https://test.example/game/7/1/state', {
      gameState: '{}',
    });
    expect(http.delete).toHaveBeenCalledWith('https://test.example/game/7/1');
  });

  it('normalizes PascalCase game runs', async () => {
    const http = {
      post: vi.fn().mockReturnValue(of({
        GameRunId: 3,
        GameId: 1,
        CoupleId: 7,
        IsActive: true,
        GameState: '{}',
      })),
    } as unknown as HttpClient;
    const service = new GameService(http);

    await expect(service.startGame(7, 1)).resolves.toEqual({
      gameRunId: 3,
      gameId: 1,
      coupleId: 7,
      isActive: true,
      gameState: '{}',
    });
  });

  it('looks up an existing game when registration returns 400', async () => {
    const http = {
      post: vi.fn().mockReturnValue(throwError(() => new HttpErrorResponse({ status: 400 }))),
      get: vi.fn().mockReturnValue(of({ gameId: 4, title: 'Title', description: 'Description', gameIdentifier: 'game' })),
    } as unknown as HttpClient;
    const service = new GameService(http);

    await expect(service.registerGame('Title', 'Description', 'game')).resolves.toEqual({
      gameId: 4, title: 'Title', description: 'Description', gameIdentifier: 'game',
    });
    expect(http.get).toHaveBeenCalledWith('https://test.example/game/find/game');
  });

  it('propagates registration errors other than 400', async () => {
    const error = new HttpErrorResponse({ status: 500 });
    const http = {
      post: vi.fn().mockReturnValue(throwError(() => error)),
      get: vi.fn(),
    } as unknown as HttpClient;

    await expect(new GameService(http).registerGame('Title', 'Description', 'game')).rejects.toBe(error);
    expect(http.get).not.toHaveBeenCalled();
  });

  it('does not invent a game ID when the 400 fallback cannot find the game', async () => {
    const notFound = new HttpErrorResponse({ status: 404 });
    const http = {
      post: vi.fn().mockReturnValue(throwError(() => new HttpErrorResponse({ status: 400 }))),
      get: vi.fn().mockReturnValue(throwError(() => notFound)),
    } as unknown as HttpClient;

    await expect(new GameService(http).registerGame('Title', 'Description', 'game')).rejects.toBe(notFound);
  });

  it('sends an expected snapshot when updating a shared game conditionally', async () => {
    const http = { put: vi.fn().mockReturnValue(of(null)) } as unknown as HttpClient;
    await new GameService(http).updateGameState(7, 3, '{"next":true}', '{}');
    expect(http.put).toHaveBeenCalledWith('https://test.example/game/7/3/state', {
      gameState: '{"next":true}', expectedGameState: '{}',
    });
  });

  it('returns null only for a missing game run', async () => {
    const notFound = { status: 404 };
    const http = {
      get: vi.fn().mockReturnValue(throwError(() => notFound)),
    } as unknown as HttpClient;
    const service = new GameService(http);

    await expect(service.getGameRun(7, 1)).resolves.toBeNull();

    const serverError = { status: 500 };
    vi.mocked(http.get).mockReturnValue(throwError(() => serverError));
    await expect(service.getGameRun(7, 1)).rejects.toBe(serverError);
  });
});
