import { Component, OnDestroy, OnInit, signal, Input, Output, EventEmitter } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { SafeAreaProvider, SafeAreaView, Text, View, Pressable, ScrollView } from '@ng-native/components';
import { GameService } from '../services/GameService';
import { TicTacToeComponent } from './tictactoe';
import { BattleshipComponent } from './battleship';
import { DrawGuessComponent } from './draw-guess';
import { PollingService } from '../services/PollingService';
import { Subscription } from 'rxjs';
import { SoundFeedbackDirective } from '../services/SoundService';
import { BackgroundSurfaceDirective } from './shared/app-backdrop';

interface GameListItem {
  id: number;
  title: string;
  description: string;
  gameIdentifier: 'tic-tac-toe' | 'battleship' | 'draw-guess';
  hasActiveGame: boolean;
  registrationFailed?: boolean;
}

@Component({
  imports: [SafeAreaProvider, SafeAreaView, Text, View, Pressable, ScrollView, TicTacToeComponent, BattleshipComponent, DrawGuessComponent, SoundFeedbackDirective, BackgroundSurfaceDirective],
  selector: 'app-game-list',
  template: `
    @if (currentView() === 'list') {
      <safe-area-provider>
        <safe-area-view class="screen" appBackgroundSurface>
          <view class="header">
            <pressable appSound class="back-control" (press)="onBack()" accessibilityRole="button" accessibilityLabel="Back to home">
              <text class="back-button">‹</text>
            </pressable>
            <text class="header-title">Games</text>
            <view style="width: 44px;"></view>
          </view>

          <scroll-view class="body">
            <view class="intro">
              <text class="eyebrow">A LITTLE TIME TOGETHER</text>
              <text class="intro-title">Let the games begin.</text>
              <text class="intro-copy">A little friendly competition, just for the two of you.</text>
            </view>
            <text class="section-label">YOUR GAMES</text>
            @for (game of games(); track game.gameIdentifier) {
              <pressable appSound
                class="game-card"
                (press)="selectGame(game)"
                accessibilityRole="button"
                [disabled]="game.id <= 0"
                [accessibilityState]="{ disabled: game.id <= 0 }"
                [accessibilityLabel]="game.title + (game.hasActiveGame ? ' - active game' : '')"
              >
                <view class="game-top">
                  <view class="game-icon"><text class="game-icon-text">{{ game.gameIdentifier === 'tic-tac-toe' ? '✕ ○' : game.gameIdentifier === 'battleship' ? '⚓' : '✎' }}</text></view>
                  @if (game.hasActiveGame) {
                    <view class="active-badge">
                      <text class="badge-text">●  IN PROGRESS</text>
                    </view>
                  }
                </view>
                <text class="game-title">{{ game.title }}</text>
                <text class="game-description">{{ game.description }}</text>
                <view class="card-footer">
                  <text class="card-action">{{ game.id <= 0 ? (game.registrationFailed ? 'Connection issue · retrying' : 'Connecting...') : game.hasActiveGame ? 'Continue playing' : 'Play together' }}</text>
                  <text class="card-arrow">↗</text>
                </view>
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
    @else if (currentView() === 'battleship') {
      <app-battleship [coupleId]="coupleId" [gameId]="selectedGameId()" (back)="currentView.set('list')"></app-battleship>
    }
    @else if (currentView() === 'draw-guess') {
      <app-draw-guess [coupleId]="coupleId" [gameId]="selectedGameId()" (back)="currentView.set('list')"></app-draw-guess>
    }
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
    .intro { padding-top: 20px; padding-bottom: 34px; gap: 10px; animation: enter-view 360ms ease-out; }
    @keyframes enter-view { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0px); } }
    .eyebrow, .section-label { color: var(--dash-ink, #5963bf); font-size: 11px; font-weight: 700; letter-spacing: 1.5px; }
    .intro-title { color: #171e36; font-size: 32px; font-weight: 700; line-height: 38px; }
    .intro-copy { color: #66708a; font-size: 15px; line-height: 23px; }
    .section-label { margin-bottom: 14px; color: #727c96; }
    .game-card { background-color: var(--dash-surface, #ffffff); border-radius: 24px; padding: 22px; margin-bottom: 16px; gap: 10px; border-width: 1px; border-color: var(--dash-outline, #e2e7f2); transition: transform 160ms ease, opacity 160ms ease; }
    .game-card:active { transform: scale(0.98); opacity: 0.88; }
    .game-top { flex-direction: row; align-items: center; justify-content: space-between; margin-bottom: 10px; }
    .game-icon { width: 58px; height: 58px; border-radius: 18px; background-color: var(--dash-soft, #e9ebff); align-items: center; justify-content: center; }
    .game-icon-text { color: var(--dash-ink, #505bd0); font-size: 21px; font-weight: 700; }
    .game-title { font-size: 22px; font-weight: 700; color: #19213b; }
    .game-description { font-size: 14px; line-height: 21px; color: #68728b; }
    .active-badge { background-color: #e8f5f0; border-radius: 20px; padding: 8px 10px; }
    .badge-text { color: #237a61; font-size: 10px; font-weight: 700; letter-spacing: 0.5px; }
    .card-footer { flex-direction: row; align-items: center; justify-content: space-between; border-top-width: 1px; border-top-color: var(--dash-outline, #edf0f7); margin-top: 12px; padding-top: 16px; }
    .card-action { color: var(--dash-ink, #505bd0); font-size: 14px; font-weight: 700; }
    .card-arrow { color: var(--dash-ink, #505bd0); font-size: 22px; }
    @media (prefers-color-scheme: dark) {
      .screen { background-color: #0d1020; }
      .back-control { background-color: var(--dash-soft, #202744); }
      .back-button, .card-action, .card-arrow { color: var(--dash-ink, #aab4ff); }
      .header-title, .intro-title, .game-title { color: #f3f5ff; }
      .eyebrow { color: var(--dash-ink, #aab4ff); }
      .intro-copy, .game-description, .section-label { color: #a4aec7; }
      .game-card { background-color: var(--dash-surface, #171d32); border-color: var(--dash-outline, #2a3451); }
      .game-icon { background-color: var(--dash-soft, #29335c); }
      .game-icon-text { color: var(--dash-ink, #b6beff); }
      .active-badge { background-color: #173c38; }
      .badge-text { color: #a0e2c9; }
      .card-footer { border-top-color: var(--dash-outline, #2b3450); }
    }
    @media (prefers-reduced-motion: reduce) { .game-card, .back-control { transition: none; } .game-card:active { transform: none; } .intro { animation: none; } }
  `,
  host: { style: 'flex: 1' },
})
export class GameListComponent implements OnInit, OnDestroy {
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
    {
      id: -2,
      title: 'Battleship',
      description: 'Plot your fleet and find your partner\'s ships.',
      gameIdentifier: 'battleship',
      hasActiveGame: false,
    },
    {
      id: -3,
      title: 'Draw & Guess',
      description: 'Draw the word and see if your partner can guess it.',
      gameIdentifier: 'draw-guess',
      hasActiveGame: false,
    },
  ]);

  currentView = signal<'list' | 'tictactoe' | 'battleship' | 'draw-guess'>('list');
  selectedGameId = signal<number | null>(null);
  private refreshSubscription: Subscription | null = null;
  private destroyed = false;
  private revision = 0;
  private readonly registrationRetries = new Map<string, number>();

  constructor(private gameService: GameService, private polling: PollingService) {}

  ngOnInit(): void {
    this.refreshSubscription = this.polling.watch(() => this.registerGamesAndCheckStatus());
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.refreshSubscription?.unsubscribe();
  }

  private async registerGamesAndCheckStatus(): Promise<void> {
    if (!this.coupleId || this.currentView() !== 'list') return;
    const coupleId = this.coupleId;
    const revision = this.revision;

    try {
      const registeredGames = await Promise.all(this.games().map(async (game) => {
        if (game.id > 0) return game;
        if (Date.now() < (this.registrationRetries.get(game.gameIdentifier) ?? 0)) return game;
        try {
          const registered = await this.gameService.registerGame(game.title, game.description, game.gameIdentifier);
          if (registered.gameIdentifier !== game.gameIdentifier) {
            throw new Error(`Unexpected registered game: ${registered.gameIdentifier}`);
          }
          this.registrationRetries.delete(game.gameIdentifier);
          return { ...game, id: registered.gameId, title: registered.title, description: registered.description, registrationFailed: false };
        } catch (error) {
          console.error(`Error registering ${game.title}:`, error);
          this.registrationRetries.set(game.gameIdentifier, Date.now() + 5000);
          return { ...game, registrationFailed: true };
        }
      }));

      const updatedGames = await Promise.all(
        registeredGames.map(async (game) => {
          if (game.id <= 0) {
            return { ...game, hasActiveGame: false };
          }
          try {
            const gameRun = await this.gameService.getGameRun(coupleId, game.id);
            return {
              ...game,
              hasActiveGame: gameRun !== null && gameRun.isActive,
            };
          } catch (error) {
            console.error(`Error checking game status for ${game.id}:`, error);
            return game;
          }
        })
      );

      if (!this.destroyed && revision === this.revision && this.currentView() === 'list') {
        this.games.set(updatedGames);
      }
    } catch (error) {
      console.error('Error registering games:', error);
    }
  }

  async selectGame(game: GameListItem): Promise<void> {
    const coupleId = this.coupleId;
    if (!coupleId || game.id <= 0) return;
    this.revision++;

    if (!game.hasActiveGame) {
      try {
        const gameRun = await this.gameService.startGame(coupleId, game.id).catch(async (error: unknown) => {
          if (!(error instanceof HttpErrorResponse) || error.status !== 400) throw error;
          const existing = await this.gameService.getGameRun(coupleId, game.id);
          if (!existing?.isActive) throw error;
          return existing;
        });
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
    this.currentView.set(game.gameIdentifier === 'tic-tac-toe' ? 'tictactoe' : game.gameIdentifier);
  }

  protected onBack(): void {
    this.back.emit();
  }
}
