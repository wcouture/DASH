import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Game, GameRun } from '../models/Game';

const API_URL = 'https://dash.willc-dev.net';

@Injectable({
  providedIn: 'root',
})
export class GameService {
  constructor(private http: HttpClient) {}

  async registerGame(title: string, description: string, gameId: string): Promise<void> {
    return this.http
      .post(`${API_URL}/game/register`, {
        title,
        description,
        gameId,
      })
      .toPromise()
      .then(() => undefined);
  }

  async startGame(coupleId: number, gameId: number): Promise<GameRun> {
    return this.http
      .post<GameRun>(`${API_URL}/game/start`, {
        coupleId,
        gameId,
      })
      .toPromise()
      .then((result) => {
        if (!result) {
          throw new Error('No response from server');
        }
        return result;
      });
  }

  async getGameRun(coupleId: number, gameId: number): Promise<GameRun | null> {
    try {
      return await this.http
        .get<GameRun>(`${API_URL}/game/${coupleId}/${gameId}`)
        .toPromise()
        .then((result) => result || null);
    } catch (error) {
      return null;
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
}
