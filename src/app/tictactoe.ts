import { Component, Input, OnInit, OnDestroy, signal, Output, EventEmitter } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { SafeAreaProvider, SafeAreaView, Text, View, Pressable, ScrollView } from '@ng-native/components';
import { GameService } from '../services/GameService';
import { TicTacToeState } from '../models/Game';
import { Couple } from '../models/Couple';
import AsyncStorage from '@react-native-async-storage/async-storage';

@Component({
  imports: [SafeAreaProvider, SafeAreaView, Text, View, Pressable, ScrollView],
  selector: 'app-tictactoe',
  template: `
    <safe-area-provider>
      <safe-area-view class="screen">
        <view class="header">
          <pressable (press)="handleBack()" accessibilityRole="button" accessibilityLabel="Back to games">
            <text class="back-button">‹</text>
          </pressable>
          <text class="header-title">Tic Tac Toe</text>
          <view style="width: 44px;"></view>
        </view>

        <scroll-view class="body">
          <view class="game-container">
            @if (gameState()) {
              <view class="status">
                @if (gameState()!.winner) {
                  <text class="result-text">{{ gameState()!.winner === 'draw' ? "It" + "'s a Draw!" : gameState()!.winner + ' Wins!' }}</text>
                }
                @else {
                  <text class="current-player">Current Turn: {{ gameState()!.currentPlayer }}</text>
                }
              </view>

              <view class="board">
                @for (index of [0, 1, 2, 3, 4, 5, 6, 7, 8]; track index) {
                  <pressable 
                    class="cell"
                    [style]="{ opacity: canMakeMove(gameState()!, index) ? 1 : 0.6 }"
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
                  <pressable class="button" (press)="resetGame()" accessibilityRole="button" accessibilityLabel="Start new game">
                    <text class="button-text">New Game</text>
                  </pressable>
                  <pressable class="secondary-button" (press)="handleBack()" accessibilityRole="button" accessibilityLabel="Back to games">
                    <text class="secondary-button-text">Back</text>
                  </pressable>
                }
                @else {
                  <pressable class="secondary-button" (press)="handleBack()" accessibilityRole="button" accessibilityLabel="Back to games">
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
      </safe-area-view>
    </safe-area-provider>
  `,
  styles: `
    :host {
      flex: 1;
    }
    .screen {
      flex: 1;
      background-color: #f5f5f7;
    }
    .header {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      background-color: #ffffff;
      padding: 12px 16px;
      border-bottom-width: 1px;
      border-bottom-color: #e5e5ea;
    }
    .back-button {
      font-size: 28px;
      color: #007aff;
      width: 44px;
      text-align: center;
    }
    .header-title {
      font-size: 18px;
      font-weight: 600;
      color: #101014;
    }
    .body {
      flex: 1;
      padding: 24px;
    }
    .game-container {
      gap: 24px;
      align-items: center;
    }
    .status {
      width: 100%;
      align-items: center;
      gap: 8px;
    }
    .current-player {
      font-size: 18px;
      font-weight: 600;
      color: #101014;
    }
    .result-text {
      font-size: 24px;
      font-weight: 700;
      color: #007aff;
    }
    .board {
      flex-direction: row;
      flex-wrap: wrap;
      width: 100%;
      gap: 8px;
      justify-content: center;
    }
    .cell {
      width: 30%;
      aspect-ratio: 1;
      background-color: #ffffff;
      border-radius: 12px;
      justify-content: center;
      align-items: center;
      border-width: 2px;
      border-color: #007aff;
    }
    .cell-text {
      font-size: 32px;
      font-weight: 700;
      color: #007aff;
    }
    .actions {
      width: 100%;
      gap: 12px;
      margin-top: 24px;
    }
    .button {
      background-color: #007aff;
      border-radius: 12px;
      padding: 16px;
      align-items: center;
      justify-content: center;
    }
    .button-text {
      color: #ffffff;
      font-size: 16px;
      font-weight: 600;
    }
    .secondary-button {
      background-color: #e5e5ea;
      border-radius: 12px;
      padding: 16px;
      align-items: center;
      justify-content: center;
    }
    .secondary-button-text {
      color: #101014;
      font-size: 16px;
      font-weight: 600;
    }
    .loading {
      font-size: 16px;
      color: #666666;
      text-align: center;
      margin-top: 24px;
    }
    @media (prefers-color-scheme: dark) {
      .screen {
        background-color: #101014;
      }
      .header {
        background-color: #1f1f23;
        border-bottom-color: #3f3f43;
      }
      .header-title {
        color: #ffffff;
      }
      .current-player {
        color: #ffffff;
      }
      .cell {
        background-color: #1f1f23;
        border-color: #0a84ff;
      }
      .cell-text {
        color: #0a84ff;
      }
      .secondary-button {
        background-color: #3f3f43;
      }
      .secondary-button-text {
        color: #ffffff;
      }
      .loading {
        color: #999999;
      }
    }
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
  isSavingMove = signal(false);
  lastSavedTimestamp = signal<number>(0);
  private refreshTimer: ReturnType<typeof setInterval> | null = null;

  constructor(private gameService: GameService, private http: HttpClient) {}

  ngOnInit(): void {
    this.loadGameState();
    this.refreshTimer = setInterval(() => this.refreshGameState(), 5000);
  }

  ngOnDestroy(): void {
    if (this.refreshTimer) {
      clearInterval(this.refreshTimer);
    }
  }

  private async loadGameState(): Promise<void> {
    if (!this.coupleId || !this.gameId) return;

    try {
      await this.loadUserSymbol();
      const gameRun = await this.gameService.getGameRun(this.coupleId, this.gameId);

      if (gameRun) {
        try {
          const state = JSON.parse(gameRun.gameState) as TicTacToeState;
          if (state && Array.isArray(state.board)) {
            this.gameState.set(state);
            return;
          }
        } catch (parseError) {
          console.error('Invalid game state JSON:', parseError);
        }
      }
      this.initializeNewGame();
    } catch (error) {
      console.error('Error loading game state:', error);
    }
  }

  private async loadUserSymbol(): Promise<void> {
    const userId = await AsyncStorage.getItem('userId');
    if (!userId || !this.coupleId) return;

    const couple = await new Promise<Couple>((resolve, reject) => {
      this.http.get<Couple>(`https://dash.willc-dev.net/couple?id=${this.coupleId}`)
        .subscribe({
          next: resolve,
          error: reject,
        });
    });

    if (couple.User1Id.toString() === userId) {
      this.userSymbol.set('X');
    } else if (couple.User2Id.toString() === userId) {
      this.userSymbol.set('O');
    }
  }

  private async refreshGameState(): Promise<void> {
    if (!this.coupleId || !this.gameId || this.isSavingMove()) return;

    try {
      const serializedState = await this.gameService.getGameState(this.coupleId, this.gameId);
      const refreshedState = JSON.parse(serializedState) as TicTacToeState;
      
      if (refreshedState && Array.isArray(refreshedState.board) && refreshedState.board.toString() !== this.gameState()?.board.toString()) {
        this.gameState.set(refreshedState);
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
    if (!this.coupleId || !this.gameId) return;

    try {
      await this.gameService.endGame(this.coupleId, this.gameId);
      await this.gameService.startGame(this.coupleId, this.gameId);
      this.initializeNewGame();
    } catch (error) {
      console.error('Error resetting game:', error);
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
