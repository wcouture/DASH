import { Component, Input, OnInit, OnDestroy, signal, Output, EventEmitter } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { SafeAreaProvider, SafeAreaView, Text, View, Pressable, ScrollView } from '@ng-native/components';
import { GameService } from '../services/GameService';
import { TicTacToeState } from '../models/Game';
import { Couple } from '../models/Couple';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { environment } from '../environment';
import { PollingService } from '../services/PollingService';
import { Subscription } from 'rxjs';
import { SoundFeedbackDirective } from '../services/SoundService';
import { GameResultComponent } from './game-result';
import { BackgroundSurfaceDirective } from './shared/app-backdrop';

@Component({
  imports: [SafeAreaProvider, SafeAreaView, Text, View, Pressable, ScrollView, SoundFeedbackDirective, GameResultComponent, BackgroundSurfaceDirective],
  selector: 'app-tictactoe',
  template: `
    <safe-area-provider>
      <safe-area-view class="screen" appBackgroundSurface>
        <view class="header">
          <pressable appSound class="back-control" (press)="handleBack()" accessibilityRole="button" accessibilityLabel="Back to games">
            <text class="back-button">‹</text>
          </pressable>
          <text class="header-title">Tic Tac Toe</text>
          <view style="width: 44px;"></view>
        </view>

        <scroll-view class="body">
          <view class="game-container">
            @if (gameState()) {
              <view class="status">
                <text class="eyebrow">A GAME FOR TWO</text>
                @if (gameState()!.winner) {
                  <text class="result-text">{{ gameState()!.winner === 'draw' ? "It" + "'s a Draw!" : gameState()!.winner + ' Wins!' }}</text>
                }
                @else {
                  <text class="current-player">Current Turn: {{ gameState()!.currentPlayer }}</text>
                }
                <text class="status-hint">{{ gameState()!.winner ? 'A little friendly competition.' : 'Make your mark, one move at a time.' }}</text>
              </view>

              <view class="board">
                @for (index of [0, 1, 2, 3, 4, 5, 6, 7, 8]; track index) {
                  <pressable appSound
                    class="cell"
                    [class.playable]="canMakeMove(gameState()!, index)"
                    (press)="makeMove(index)"
                    [accessibilityState]="{ disabled: !canMakeMove(gameState()!, index) }"
                    accessibilityRole="button"
                    [accessibilityLabel]="'Cell ' + index + ' ' + (gameState()!.board[index] || 'empty')"
                  >
                    <text class="cell-text">{{ gameState()!.board[index] }}</text>
                  </pressable>
                }
              </view>

              <view class="actions">
                @if (gameState()!.winner) {
                  <pressable appSound class="button" (press)="resetGame()" accessibilityRole="button" accessibilityLabel="Start new game">
                    <text class="button-text">New Game</text>
                  </pressable>
                  <pressable appSound class="secondary-button" (press)="handleBack()" accessibilityRole="button" accessibilityLabel="Back to games">
                    <text class="secondary-button-text">Back</text>
                  </pressable>
                }
                @else {
                  <pressable appSound class="secondary-button" (press)="handleBack()" accessibilityRole="button" accessibilityLabel="Back to games">
                    <text class="secondary-button-text">Back</text>
                  </pressable>
                }
              </view>
            }
            @else {
              <text class="loading">Loading game...</text>
            }
          </view>
        </scroll-view>
        @if (gameState()?.winner; as winner) {
          <app-game-result [resultKey]="resultRunId()"
            [title]="winner === 'draw' ? 'It’s a draw!' : winner === userSymbol() ? 'You won!' : 'Your partner won!'"
            [detail]="winner === 'draw' ? 'The board filled up without a winning line.' : winner + ' made three in a row.'"
            actionLabel="New game" [actionDisabled]="isSavingMove()" (action)="resetGame()" />
        }
      </safe-area-view>
    </safe-area-provider>
  `,
  styles: `
    :host {
      flex: 1;
    }
    .screen { flex: 1; background-color: #f3f5fb; }
    .header { flex-direction: row; align-items: center; justify-content: space-between; padding: 12px 20px; }
    .back-control { width: 44px; height: 44px; justify-content: center; border-radius: 15px; background-color: var(--dash-soft, #e7eafa); transition: opacity 140ms ease; }
    .back-control:active { opacity: 0.65; }
    .back-button { font-size: 30px; color: var(--dash-ink, #464fc2); text-align: center; }
    .header-title { font-size: 16px; font-weight: 700; color: #18203a; }
    .body { flex: 1; padding: 20px; }
    .game-container { gap: 24px; align-items: center; padding-bottom: 32px; }
    .status { width: 100%; align-items: center; gap: 9px; padding-top: 24px; padding-bottom: 8px; }
    .eyebrow { color: var(--dash-ink, #5963bf); font-size: 11px; font-weight: 700; letter-spacing: 1.5px; }
    .current-player, .result-text { font-size: 25px; font-weight: 700; color: #1a2240; text-align: center; }
    .status-hint { color: #6b7590; font-size: 14px; text-align: center; }
    .board { flex-direction: row; flex-wrap: wrap; width: 100%; max-width: 420px; gap: 8px; justify-content: center; padding: 12px; background-color: var(--dash-soft, #e6eaf5); border-radius: 26px; }
    .cell { width: 30%; aspect-ratio: 1; background-color: var(--dash-surface, #ffffff); border-radius: 18px; justify-content: center; align-items: center; border-width: 1px; border-color: var(--dash-outline, #dce2f1); transition: transform 140ms ease, background-color 140ms ease; }
    .cell.playable:active { transform: scale(0.94); background-color: var(--dash-outline, #e4e8ff); }
    .cell-text { font-size: 38px; font-weight: 700; color: var(--dash-ink, #505bd0); }
    .actions { width: 100%; max-width: 420px; gap: 12px; }
    .button, .secondary-button { border-radius: 16px; padding: 17px; align-items: center; justify-content: center; transition: opacity 140ms ease, transform 140ms ease; }
    .button { background-color: var(--dash-primary, #505bd0); }
    .button:active, .secondary-button:active { opacity: 0.8; transform: scale(0.98); }
    .button-text { color: #ffffff; font-size: 16px; font-weight: 700; }
    .secondary-button { background-color: var(--dash-soft, #e7eafa); }
    .secondary-button-text { color: var(--dash-ink, #404b9d); font-size: 16px; font-weight: 700; }
    .loading { font-size: 16px; color: #6b7590; text-align: center; margin-top: 40px; }
    @media (prefers-color-scheme: dark) {
      .screen { background-color: #0d1020; }
      .back-control, .secondary-button { background-color: var(--dash-soft, #202744); }
      .back-button, .secondary-button-text, .eyebrow { color: var(--dash-ink, #aab4ff); }
      .header-title, .current-player, .result-text { color: #f3f5ff; }
      .status-hint, .loading { color: #a4aec7; }
      .board { background-color: var(--dash-soft, #1a2138); }
      .cell { background-color: var(--dash-surface, #252e49); border-color: var(--dash-outline, #374363); }
      .cell.playable:active { background-color: var(--dash-outline, #39466e); }
      .cell-text { color: var(--dash-ink, #b6beff); }
    }
    @media (prefers-reduced-motion: reduce) { .cell, .button, .secondary-button, .back-control { transition: none; } .cell.playable:active, .button:active, .secondary-button:active { transform: none; } }
  `,
  host: { style: 'flex: 1' },
})
export class TicTacToeComponent implements OnInit, OnDestroy {
  @Input() gameRunId: number | null = null;
  @Input() coupleId: number | null = null;
  @Input() gameId: number | null = null;
  @Output() back = new EventEmitter<void>();

  gameState = signal<TicTacToeState | null>(null);
  userSymbol = signal<'X' | 'O' | null>(null);
  protected readonly resultRunId = signal(0);
  isSavingMove = signal(false);
  lastSavedTimestamp = signal<number>(0);
  private refreshSubscription: Subscription | null = null;
  private destroyed = false;
  private revision = 0;
  private initialized = false;

  constructor(private gameService: GameService, private http: HttpClient, private polling: PollingService) {}

  ngOnInit(): void {
    this.refreshSubscription = this.polling.watch(async () => {
      if (!this.initialized) {
        this.initialized = await this.loadGameState();
      } else {
        await this.refreshGameState();
      }
    });
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.refreshSubscription?.unsubscribe();
  }

  private async loadGameState(): Promise<boolean> {
    if (!this.coupleId || !this.gameId) return false;

    try {
      await this.loadUserSymbol();
      const gameRun = await this.gameService.getGameRun(this.coupleId, this.gameId);
      if (this.destroyed) return false;

      if (gameRun) {
        this.resultRunId.set(gameRun.gameRunId);
        try {
          const state = JSON.parse(gameRun.gameState) as TicTacToeState;
          if (state && Array.isArray(state.board)) {
            this.gameState.set(state);
            return true;
          }
        } catch (parseError) {
          console.error('Invalid game state JSON:', parseError);
        }
      }
      this.initializeNewGame();
      return true;
    } catch (error) {
      console.error('Error loading game state:', error);
      return false;
    }
  }

  private async loadUserSymbol(): Promise<void> {
    const userId = await AsyncStorage.getItem('userId');
    if (!userId || !this.coupleId) return;

    const couple = await new Promise<Couple>((resolve, reject) => {
      this.http.get<Couple>(`${environment.apiUrl}/couple/${userId}`)
        .subscribe({
          next: resolve,
          error: reject,
        });
    });

    if (this.destroyed) return;
    if (couple.user1Id.toString() === userId) {
      this.userSymbol.set('X');
    } else if (couple.user2Id.toString() === userId) {
      this.userSymbol.set('O');
    }
  }

  private async refreshGameState(): Promise<void> {
    if (!this.coupleId || !this.gameId || this.isSavingMove()) return;
    const revision = this.revision;

    try {
      const gameRun = await this.gameService.getGameRun(this.coupleId, this.gameId);
      if (this.destroyed || this.isSavingMove() || revision !== this.revision) return;
      if (!gameRun) return;
      this.resultRunId.set(gameRun.gameRunId);
      const refreshedState = JSON.parse(gameRun.gameState) as TicTacToeState;

      if (refreshedState && Array.isArray(refreshedState.board)) {
        this.gameState.set(refreshedState);
      } else if (gameRun.gameState === '{}') {
        this.initializeNewGame();
      }
    } catch (error) {
      console.error('Error refreshing game state:', error);
    }
  }

  private initializeNewGame(): void {
    const initialState: TicTacToeState = {
      board: Array(9).fill(null),
      currentPlayer: 'X',
      winner: null,
      gameOverReason: null,
    };
    this.gameState.set(initialState);
  }

  handleBack(): void {
    this.back.emit();
  }

  async makeMove(index: number): Promise<void> {
    const state = this.gameState();
    if (!state || !this.gameId || !this.canMakeMove(state, index)) {
      return;
    }

    const newBoard = [...state.board];
    newBoard[index] = state.currentPlayer;

    const winner = this.checkWinner(newBoard);
    const isBoardFull = newBoard.every((cell) => cell !== null);

    const newState: TicTacToeState = {
      board: newBoard,
      currentPlayer: state.currentPlayer === 'X' ? 'O' : 'X',
      winner: winner,
      gameOverReason: winner === 'draw' ? 'Board is full' : null,
    };

    if (isBoardFull && !winner) {
      newState.winner = 'draw';
      newState.gameOverReason = 'Board is full';
    }

    if (this.coupleId) {
      this.revision++;
      this.isSavingMove.set(true);
      try {
        await this.gameService.updateGameState(this.coupleId, this.gameId, JSON.stringify(newState));
        this.gameState.set(newState);
      } catch (error) {
        console.error('Error saving game state:', error);
        return;
      } finally {
        this.isSavingMove.set(false);
      }
    }
  }

  async resetGame(): Promise<void> {
    if (!this.coupleId || !this.gameId || this.isSavingMove()) return;

    this.revision++;
    this.isSavingMove.set(true);
    try {
      await this.gameService.endGame(this.coupleId, this.gameId);
      await this.gameService.startGame(this.coupleId, this.gameId);
      this.initializeNewGame();
    } catch (error) {
      console.error('Error resetting game:', error);
    } finally {
      this.isSavingMove.set(false);
    }
  }

  canMakeMove(state: TicTacToeState, index: number): boolean {
    return !this.isSavingMove() && !state.winner && state.board?.[index] === null && state.currentPlayer === this.userSymbol();
  }

  private checkWinner(board: (string | null)[]): string | null {
    const lines = [
      [0, 1, 2],
      [3, 4, 5],
      [6, 7, 8],
      [0, 3, 6],
      [1, 4, 7],
      [2, 5, 8],
      [0, 4, 8],
      [2, 4, 6],
    ];

    for (const [a, b, c] of lines) {
      if (board[a] && board[a] === board[b] && board[a] === board[c]) {
        return board[a];
      }
    }

    return null;
  }
}
