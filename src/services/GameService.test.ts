import { describe, expect, it, vi } from 'vitest';
import { HttpClient } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { GameService } from './GameService';

describe('GameService', () => {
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
