import { Component, OnInit, signal, Input, Output, EventEmitter } from '@angular/core';
import { SafeAreaProvider, SafeAreaView, Text, View, Pressable, ScrollView } from '@ng-native/components';
import { GameService } from '../services/GameService';
import { TicTacToeComponent } from './tictactoe';

interface GameListItem {
  id: number;
  title: string;
  description: string;
  gameIdentifier: string;
  hasActiveGame: boolean;
}

@Component({
  imports: [SafeAreaProvider, SafeAreaView, Text, View, Pressable, ScrollView, TicTacToeComponent],
  selector: 'app-game-list',
  template: `
    @if (currentView() === 'list') {
      <safe-area-provider>
        <safe-area-view class="screen">
          <view class="header">
            <pressable (press)="onBack()" accessibilityRole="button" accessibilityLabel="Back to home">
              <text class="back-button">‹</text>
            </pressable>
            <text class="header-title">Games</text>
            <view style="width: 44px;"></view>
          </view>

          <scroll-view class="body">
            @for (game of games(); track game.id) {
              <pressable 
                class="game-card"
                (press)="selectGame(game)"
                accessibilityRole="button"
                [accessibilityLabel]="game.title + (game.hasActiveGame ? ' - active game' : '')"
              >
                <view class="game-header">
                  <text class="game-title">{{ game.title }}</text>
                  @if (game.hasActiveGame) {
                    <view class="active-badge">
                      <text class="badge-text">●</text>
                    </view>
                  }
                </view>
                <text class="game-description">{{ game.description }}</text>
              </pressable>
            }
          </scroll-view>
        </safe-area-view>
      </safe-area-provider>
    }
    @else if (currentView() === 'tictactoe') {
      <app-tictactoe 
        [coupleId]="coupleId"
        [gameId]="selectedGameId()"
        (back)="currentView.set('list')"
      ></app-tictactoe>
    }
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
      padding: 16px;
    }
    .game-card {
      background-color: #ffffff;
      border-radius: 12px;
      padding: 16px;
      margin-bottom: 12px;
      gap: 8px;
    }
    .game-header {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    .game-title {
      font-size: 16px;
      font-weight: 600;
      color: #101014;
      flex: 1;
    }
    .game-description {
      font-size: 14px;
      color: #666666;
    }
    .active-badge {
      background-color: #34c759;
      border-radius: 6px;
      width: 24px;
      height: 24px;
      align-items: center;
      justify-content: center;
    }
    .badge-text {
      color: #ffffff;
      font-size: 16px;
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
      .back-button {
        color: #0a84ff;
      }
      .game-card {
        background-color: #1f1f23;
      }
      .game-title {
        color: #ffffff;
      }
      .game-description {
        color: #999999;
      }
    }
  `,
  host: { style: 'flex: 1' },
})
export class GameListComponent implements OnInit {
  @Input() coupleId: number | null = null;
  @Output() back = new EventEmitter<void>();

  games = signal<GameListItem[]>([
    {
      id: -1,
      title: 'Tic Tac Toe',
      description: 'Classic Tic Tac Toe game',
      gameIdentifier: 'tic-tac-toe',
      hasActiveGame: false,
    },
  ]);

  currentView = signal<'list' | 'tictactoe'>('list');
  selectedGameId = signal<number | null>(null);

  constructor(private gameService: GameService) {}

  async ngOnInit(): Promise<void> {
    await this.registerGamesAndCheckStatus();
  }

  private async registerGamesAndCheckStatus(): Promise<void> {
    if (!this.coupleId) return;

    try {
      const registeredGame = await this.gameService.registerGame(
        'Tic Tac Toe',
        'Classic Tic Tac Toe game',
        'tic-tac-toe'
      );

      const registeredGames = this.games().map((game) =>
        game.gameIdentifier === registeredGame.gameIdentifier
          ? {
              ...game,
              id: registeredGame.gameId,
              title: registeredGame.title,
              description: registeredGame.description,
            }
          : game
      );

      const updatedGames = await Promise.all(
        registeredGames.map(async (game) => {
          if (game.id <= 0) {
            return { ...game, hasActiveGame: false };
          }
          try {
            const gameRun = await this.gameService.getGameRun(this.coupleId!, game.id);
            return {
              ...game,
              hasActiveGame: gameRun !== null && gameRun.isActive,
            };
          } catch (error) {
            console.error(`Error checking game status for ${game.id}:`, error);
            return { ...game, hasActiveGame: false };
          }
        })
      );

      this.games.set(updatedGames);
    } catch (error) {
      console.error('Error registering games:', error);
    }
  }

  async selectGame(game: GameListItem): Promise<void> {
    if (!this.coupleId || game.id <= 0) return;

    if (!game.hasActiveGame) {
      try {
        const gameRun = await this.gameService.startGame(this.coupleId, game.id);
        if (!gameRun?.isActive) {
          console.error('Game creation failed or is not active');
          return;
        }
        this.games.update((games) =>
          games.map((item) => item.id === game.id ? { ...item, hasActiveGame: true } : item)
        );
      } catch (error) {
        console.error('Error starting game:', error);
        return;
      }
    }

    this.selectedGameId.set(game.id);
    this.currentView.set('tictactoe');
  }

  protected onBack(): void {
    this.back.emit();
  }
}
