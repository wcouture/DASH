import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Game, GameRun } from '../models/Game';

const API_URL = 'https://dash.willc-dev.net';

interface GameRunDto {
  gameRunId?: number;
  gameId?: number;
  coupleId?: number;
  isActive?: boolean;
  gameState?: string;
  GameRunId?: number;
  GameId?: number;
  CoupleId?: number;
  IsActive?: boolean;
  GameState?: string;
}

interface GameDto {
  GameId?: number;
  Title?: string;
  Description?: string;
  GameIdentifier?: string;
  gameId?: number;
  title?: string;
  description?: string;
  gameIdentifier?: string;
}

@Injectable({
  providedIn: 'root',
})
export class GameService {
  constructor(private http: HttpClient) {}

  async registerGame(title: string, description: string, gameId: string): Promise<Game> {
    return this.http
      .post<GameDto>(`${API_URL}/game/register`, {
        title,
        description,
        gameId,
      })
      .toPromise()
      .then((result) => {
        if (!result) {
          throw new Error('No response from server');
        }
        return this.normalizeGame(result, gameId, title, description);
      });
  }

  async startGame(coupleId: number, gameId: number): Promise<GameRun> {
    return this.http
      .post<GameRunDto>(`${API_URL}/game/start`, {
        coupleId,
        gameId,
      })
      .toPromise()
      .then((result) => {
        if (!result) {
          throw new Error('No response from server');
        }
        return this.normalizeGameRun(result);
      });
  }

  async getGameRun(coupleId: number, gameId: number): Promise<GameRun | null> {
    try {
      const result = await this.http
        .get<GameRunDto>(`${API_URL}/game/${coupleId}/${gameId}`)
        .toPromise();
      if (!result) {
        return null;
      }
      return this.normalizeGameRun(result);
    } catch (error) {
      if ((error as { status?: number }).status === 404) {
        return null;
      }
      console.error('Error fetching game run:', error);
      throw error;
    }
  }

  async getGameState(coupleId: number, gameId: number): Promise<string> {
    return this.http
      .get<string>(`${API_URL}/game/${coupleId}/${gameId}/state`)
      .toPromise()
      .then((result) => {
        if (!result) {
          throw new Error('No game state found');
        }
        return result;
      });
  }

  async updateGameState(coupleId: number, gameId: number, gameState: string): Promise<void> {
    return this.http
      .put(`${API_URL}/game/${coupleId}/${gameId}/state`, {
        gameState,
      })
      .toPromise()
      .then(() => undefined);
  }

  async endGame(coupleId: number, gameId: number): Promise<void> {
    return this.http
      .delete(`${API_URL}/game/${coupleId}/${gameId}`)
      .toPromise()
      .then(() => undefined);
  }

  private normalizeGameRun(result: GameRunDto): GameRun {
    return {
      gameRunId: (result.gameRunId ?? result.GameRunId) as number,
      gameId: (result.gameId ?? result.GameId) as number,
      coupleId: (result.coupleId ?? result.CoupleId) as number,
      isActive: (result.isActive ?? result.IsActive) as boolean,
      gameState: (result.gameState ?? result.GameState) as string,
    };
  }

  private normalizeGame(
    result: GameDto,
    fallbackIdentifier: string,
    fallbackTitle: string,
    fallbackDescription: string
  ): Game {
    return {
      gameId: result.GameId ?? result.gameId ?? 0,
      title: result.Title ?? result.title ?? fallbackTitle,
      description: result.Description ?? result.description ?? fallbackDescription,
      gameIdentifier: result.GameIdentifier ?? result.gameIdentifier ?? fallbackIdentifier,
    };
  }
}
