import { Component, EventEmitter, Input, OnDestroy, OnInit, Output, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Pressable, SafeAreaProvider, SafeAreaView, ScrollView, Text, View } from '@ng-native/components';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { firstValueFrom, Subscription } from 'rxjs';
import { environment } from '../environment';
import { Couple } from '../models/Couple';
import { GameService } from '../services/GameService';
import { PollingService } from '../services/PollingService';
import { SoundFeedbackDirective, SoundService } from '../services/SoundService';
import { GameResultComponent } from './game-result';
import { BackgroundSurfaceDirective } from './shared/app-backdrop';

type Player = 1 | 2;
interface Fleet { ships: number[][]; shots: number[]; }
interface BattleshipState {
  kind: 'battleship';
  revision: number;
  fleets: [Fleet | null, Fleet | null];
  turn: Player;
  winner: Player | null;
}

const SIZE = 10;
const SHIPS = [5, 4, 3, 3, 2];
const cellMarks = {
  sunk: '✦',
  hit: '×',
  miss: '•',
  ship: '■',
  unshot: '◇',
  empty: '',
} as const;
type CellStatus = keyof typeof cellMarks;

const shipIsSunk = (ship: number[], shots: number[]): boolean => ship.every(cell => shots.includes(cell));
const other = (player: Player): Player => player === 1 ? 2 : 1;
const emptyGame = (): BattleshipState => ({
  kind: 'battleship', revision: 0, fleets: [null, null], turn: 1, winner: null,
});

function randomFleet(): Fleet {
  // Restart rather than getting stuck if earlier ships leave no legal placement.
  for (;;) {
    const ships: number[][] = [];
    const occupied = new Set<number>();
    for (const length of SHIPS) {
      const options: number[][] = [];
      for (let row = 0; row < SIZE; row++) {
        for (let col = 0; col < SIZE; col++) {
          for (const [dr, dc] of [[0, 1], [1, 0]]) {
            if (row + dr * (length - 1) >= SIZE || col + dc * (length - 1) >= SIZE) continue;
            const cells = Array.from({ length }, (_, i) => (row + dr * i) * SIZE + col + dc * i);
            if (cells.every(cell => !occupied.has(cell))) options.push(cells);
          }
        }
      }
      if (!options.length) break;
      const chosen = options[Math.floor(Math.random() * options.length)];
      ships.push(chosen);
      chosen.forEach(cell => occupied.add(cell));
    }
    if (ships.length === SHIPS.length) return { ships, shots: [] };
  }
}

function parseState(json: string): BattleshipState {
  const state = JSON.parse(json) as BattleshipState;
  if (state && typeof state === 'object' && Object.keys(state).length === 0) return emptyGame();
  const validCell = (cell: unknown): cell is number => Number.isInteger(cell) && (cell as number) >= 0 && (cell as number) < 100;
  const validFleet = (fleet: Fleet | null): boolean => {
    if (fleet === null) return true;
    if (!fleet || !Array.isArray(fleet.ships) || fleet.ships.length !== SHIPS.length || !Array.isArray(fleet.shots)) return false;
    const cells: number[] = [];
    for (let i = 0; i < SHIPS.length; i++) {
      const ship = fleet.ships[i];
      if (!Array.isArray(ship) || ship.length !== SHIPS[i] || !ship.every(validCell)) return false;
      const horizontal = ship.every((cell, j) => cell === ship[0] + j && Math.floor(cell / SIZE) === Math.floor(ship[0] / SIZE));
      const vertical = ship.every((cell, j) => cell === ship[0] + j * SIZE);
      if (!horizontal && !vertical) return false;
      cells.push(...ship);
    }
    return new Set(cells).size === cells.length && fleet.shots.every(validCell) && new Set(fleet.shots).size === fleet.shots.length;
  };
  if (!state || state.kind !== 'battleship' || !Number.isSafeInteger(state.revision) || state.revision < 0 ||
      !Array.isArray(state.fleets) || state.fleets.length !== 2 || !state.fleets.every(validFleet) ||
      (state.turn !== 1 && state.turn !== 2) || (state.winner !== null && state.winner !== 1 && state.winner !== 2) ||
      (!state.fleets[0] && !!state.fleets[1]) || (state.winner !== null && (!state.fleets[0] || !state.fleets[1]))) {
    throw new Error('Invalid Battleship state');
  }
  return state;
}

@Component({
  selector: 'app-battleship',
  imports: [SafeAreaProvider, SafeAreaView, ScrollView, View, Text, Pressable, SoundFeedbackDirective, GameResultComponent, BackgroundSurfaceDirective],
  host: { style: 'flex: 1' },
  template: `
    <safe-area-provider>
      <safe-area-view class="screen" appBackgroundSurface>
        <view class="header">
          <pressable appSound class="back" (press)="back.emit()" accessibilityRole="button" accessibilityLabel="Back to games"><text class="back-icon">‹</text></pressable>
          <text class="header-title">BATTLESHIP</text><view class="header-spacer"></view>
        </view>
        @let target = myFleet() ? opponentFleet() : null;
        <scroll-view class="body" testID="battleship-scroll">
          <view class="content" [class.battle]="!!target">
            @if (!target) {
              <view class="hero">
                <text class="eyebrow">THE TWO-PLAYER FLEET GAME</text>
                <text class="title">Command the sea.</text>
                <text class="subtitle">Place your fleet. Take your shot. Sink theirs first.</text>
                @if (player()) { <text class="identity">YOU ARE PLAYER {{ player() }}</text> }
              </view>
            }
            @if (conflictNotice()) {
              <view class="notice" accessibilityRole="alert">
                <text class="notice-title">Game updated elsewhere</text>
                <text class="notice-text">{{ conflictNotice() }}</text>
                <pressable appSound class="retry" (press)="conflictNotice.set(null)" accessibilityRole="button" accessibilityLabel="Dismiss game update message"><text class="retry-text">Got it</text></pressable>
              </view>
            }
            @if (error()) {
              <view class="notice" accessibilityRole="alert">
                <text class="notice-title">Connection or game issue</text>
                <text class="notice-text">{{ error() }}</text>
                <pressable appSound class="retry" (press)="refresh()" accessibilityRole="button" accessibilityLabel="Retry loading game"><text class="retry-text">Try again</text></pressable>
              </view>
            }
            @if (!gameState()) {
              @if (!error()) { <text class="loading">Preparing your game…</text> }
            } @else {
              <view class="status">
                @if (!target) { <text class="status-label">{{ stageLabel() }}</text> }
                <text class="status-title">{{ statusTitle() }}</text>
                @if (target) {
                  <text class="status-label">PLAYER {{ player() }}</text>
                } @else {
                  <text class="status-detail">{{ statusDetail() }}</text>
                }
              </view>
              @if (!myFleet() && !draftFleet() && canDeploy()) {
                <view class="briefing">
                  <text class="section-title">Prepare your fleet</text>
                  <text class="section-detail">Preview a random layout of five ships. Shuffle until you like it, then lock it in.</text>
                  <pressable appSound class="primary" (press)="shuffleFleet()" accessibilityRole="button">
                    <text class="primary-text">Preview my fleet</text>
                  </pressable>
                </view>
              }
              @if (myFleet() ?? draftFleet(); as fleet) {
                @if (target) {
                  @let finished = !!gameState()?.winner;
                  <view class="board-card">
                    <view class="board-header">
                      <text class="section-title">Target waters</text>
                      <text class="section-detail">Enemy ships sunk: {{ sunkCount(target) }} of {{ target.ships.length }}</text>
                    </view>
                    <view class="board attack-board" testID="battleship-attack-board">
                      @for (cell of cells; track cell) {
                        @let outcome = cellStatus(target, cell, finished ? 'unshot' : 'empty');
                        <pressable appSound [class]="'cell ' + outcome" [class.target]="canFire(cell)"
                          (press)="fire(cell)" accessibilityRole="button" [accessibilityLabel]="cellLabel(cell, outcome, finished ? 'water' : 'unknown')"
                          [accessibilityState]="{ disabled: !canFire(cell) }">
                          <text class="cell-mark">{{ marks[outcome] }}</text>
                        </pressable>
                      }
                    </view>
                  </view>
                }
                <view class="board-card">
                  <view class="board-header">
                    @if (target) {
                      <text class="section-title">Your waters</text>
                      <text class="section-detail">Your ships sunk: {{ sunkCount(fleet) }} of {{ fleet.ships.length }}</text>
                    } @else {
                      <view><text class="section-title">{{ myFleet() ? 'Your waters' : 'Fleet preview' }}</text><text class="section-detail">{{ myFleet() ? 'Your fleet and incoming shots' : 'Five ships · 17 spaces' }}</text></view>
                      <text class="board-tag">{{ myFleet() ? 'DEFEND' : 'SETUP' }}</text>
                    }
                  </view>
                  <view class="board" [class.defense-board]="!!target" testID="battleship-own-board">
                    @for (cell of cells; track cell) {
                      @let outcome = cellStatus(fleet, cell, 'ship');
                      <view [class]="'cell ' + outcome" [accessibilityLabel]="cellLabel(cell, outcome, 'water')">
                        <text class="cell-mark">{{ marks[outcome] }}</text>
                      </view>
                    }
                  </view>
                  @if (!target) {
                    <text class="legend">■ SHIP     ✦ SUNK SHIP     × HIT     • MISS</text>
                  }
                  @if (!myFleet()) {
                    <pressable appSound class="secondary" (press)="shuffleFleet()" accessibilityRole="button" [disabled]="!canDeploy()">
                      <text class="board-tag">Shuffle ships</text>
                    </pressable>
                    <pressable appSound class="primary" (press)="deploy()" accessibilityRole="button" [disabled]="!canDeploy()">
                      <text class="primary-text">{{ saving() ? 'Locking in…' : player() === 2 ? 'Lock fleet & start battle' : 'Lock fleet & wait' }}</text>
                    </pressable>
                  }
                </view>
              }
              @if (target) {
                <view class="battle-key">
                  <text class="legend">■ SHIP   ✦ SUNK   × HIT   • MISS</text>
                  @if (gameState()?.winner) {
                    <text class="legend">◇ UNSHOT SHIP</text>
                  }
                </view>
                @if (gameState()?.winner) {
                  <text class="section-detail review-hint">Enemy fleet revealed</text>
                }
              }
              @if (gameState()!.winner && gameState()!.winner === player()) {
                <pressable appSound class="primary" (press)="reset()" accessibilityRole="button" accessibilityLabel="Start a new game" [accessibilityState]="{ disabled: saving() }"><text class="primary-text">{{ saving() ? 'Starting…' : 'Play again' }}</text></pressable>
              }
            }
          </view>
        </scroll-view>
        @if (gameState()?.winner; as winner) {
          <app-game-result [resultKey]="gameState()!.revision" badge="BATTLE COMPLETE"
            [title]="statusTitle()" [detail]="statusDetail()"
            [actionLabel]="winner === player() ? 'Start a rematch' : ''"
            [actionDisabled]="saving() || !!error()" (action)="reset()" />
        }
      </safe-area-view>
    </safe-area-provider>
  `,
  styles: `
    :host { flex: 1; }
    .screen { flex: 1; background-color: #f3f5fb; }
    .header { flex-direction: row; align-items: center; justify-content: space-between; padding: 6px 20px; }
    .back, .header-spacer { width: 44px; height: 44px; }
    .back { border-radius: 15px; background-color: var(--dash-soft, #e7eafa); justify-content: center; }
    .back-icon { font-size: 30px; text-align: center; color: var(--dash-ink, #464fc2); }
    .header-title { color: #19213e; font-size: 13px; font-weight: 800; letter-spacing: 2px; }
    .body { flex: 1; }
    .content { padding: 20px; padding-bottom: 48px; gap: 18px; }
    .content.battle { padding: 6px 12px 12px; gap: 8px; }
    .battle .status { flex-direction: row; align-items: center; justify-content: space-between; padding: 8px 12px; }
    .battle .status-title { font-size: 17px; flex-shrink: 1; }
    .battle .board-card { padding: 7px 10px 8px; gap: 4px; border-radius: 16px; }
    .battle .board-header { margin-bottom: 0; gap: 6px; flex-wrap: wrap; }
    .battle .section-title { font-size: 15px; }
    .battle .board-header .section-detail { font-size: 12px; line-height: 16px; }
    .battle-key { flex-direction: row; flex-wrap: wrap; justify-content: center; column-gap: 8px; }
    .battle-key .legend { margin-top: 0; }
    .review-hint { text-align: center; }
    .hero { padding: 24px; border-radius: 26px; background-color: var(--dash-deep, #343e91); gap: 10px; }
    .eyebrow { color: #c1c9ff; font-size: 10px; font-weight: 800; letter-spacing: 1.4px; }
    .title { color: #ffffff; font-size: 29px; font-weight: 800; }
    .subtitle { color: #dce1ff; font-size: 14px; line-height: 21px; }
    .identity { color: #ffffff; font-size: 11px; font-weight: 700; letter-spacing: 1px; margin-top: 8px; }
    .status, .board-card, .briefing, .notice { background-color: var(--dash-surface, #ffffff); border-radius: 22px; padding: 20px; gap: 8px; }
    .status-label { color: var(--dash-ink, #5963bf); font-size: 10px; font-weight: 800; letter-spacing: 1.3px; }
    .status-title { color: #19213e; font-size: 21px; font-weight: 800; }
    .status-detail, .section-detail { color: #6b7590; font-size: 13px; line-height: 19px; }
    .board-header { flex-direction: row; justify-content: space-between; align-items: center; margin-bottom: 8px; }
    .section-title { color: #19213e; font-size: 17px; font-weight: 800; }
    .board-tag { color: var(--dash-ink, #5963bf); font-size: 10px; font-weight: 800; letter-spacing: 1px; }
    .board { flex-direction: row; flex-wrap: wrap; width: 100%; background-color: #e6eaf5; border-radius: 12px; overflow: hidden; }
    .attack-board { align-self: center; max-width: 320px; }
    .defense-board { align-self: center; max-width: 200px; border-radius: 8px; }
    .defense-board .cell-mark { font-size: 12px; }
    .cell { width: 10%; aspect-ratio: 1; align-items: center; justify-content: center; border-width: 1px; border-color: #ffffff; background-color: #e5eafa; }
    .cell.ship { background-color: #8995d9; }
    .cell.hit { background-color: #d66b80; }
    .cell.miss { background-color: #c5d0e7; }
    .cell.sunk { background-color: #823e5e; }
    .cell.unshot { background-color: #4c609b; }
    .cell.target:active { background-color: #929feb; transform: scale(0.92); }
    .cell-mark { color: #ffffff; font-size: 16px; font-weight: 800; text-align: center; }
    .legend { color: #78829c; font-size: 10px; font-weight: 700; letter-spacing: 0.6px; margin-top: 6px; }
    .primary, .retry { background-color: var(--dash-primary, #505bd0); border-radius: 16px; padding: 17px; align-items: center; }
    .primary-text, .retry-text { color: #ffffff; font-size: 15px; font-weight: 800; }
    .secondary { padding: 12px; align-items: center; }
    .primary:active, .retry:active, .back:active { opacity: 0.8; transform: scale(0.98); }
    .primary, .retry, .back, .cell { transition: transform 140ms ease, opacity 140ms ease; }
    .notice { background-color: #fff1f1; }
    .notice-title { color: #9c384d; font-weight: 800; font-size: 15px; }
    .notice-text { color: #793b49; font-size: 13px; line-height: 19px; }
    .retry { align-self: flex-start; padding: 10px 16px; }
    .loading { color: #6b7590; text-align: center; padding: 24px; }
    @media (prefers-color-scheme: dark) {
      .screen { background-color: #0d1020; }
      .header-title, .status-title, .section-title { color: #f3f5ff; }
      .back { background-color: var(--dash-soft, #202744); }
      .back-icon, .status-label, .board-tag { color: var(--dash-ink, #aab4ff); }
      .hero { background-color: var(--dash-deep, #303b83); }
      .status, .board-card, .briefing { background-color: var(--dash-surface, #1a2138); }
      .status-detail, .section-detail, .loading, .legend { color: #a4aec7; }
      .board { background-color: #252e49; }
      .cell { background-color: #303b59; border-color: #1a2138; }
      .cell.ship { background-color: #737fc2; }
      .cell.hit { background-color: #b94f6a; }
      .cell.miss { background-color: #586681; }
      .cell.sunk { background-color: #873e63; }
      .cell.unshot { background-color: #546da9; }
      .notice { background-color: #482737; }
      .notice-title, .notice-text { color: #ffccd5; }
    }
    @media (prefers-reduced-motion: reduce) { .primary, .retry, .back, .cell { transition: none; } .primary:active, .retry:active, .back:active, .cell.target:active { transform: none; } }
  `,
})
export class BattleshipComponent implements OnInit, OnDestroy {
  @Input() coupleId: number | null = null;
  @Input() gameId: number | null = null;
  @Output() back = new EventEmitter<void>();
  readonly cells = Array.from({ length: 100 }, (_, i) => i);
  protected readonly marks = cellMarks;
  readonly gameState = signal<BattleshipState | null>(null);
  readonly draftFleet = signal<Fleet | null>(null);
  readonly player = signal<Player | null>(null);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);
  readonly conflictNotice = signal<string | null>(null);
  private subscription: Subscription | null = null;
  private destroyed = false;
  private writeGeneration = 0;
  private refreshGeneration = 0;
  private observedGameState: string | null = null;
  private needsReconciliation = false;

  constructor(
    private gameService: GameService,
    private http: HttpClient,
    private polling: PollingService,
    private sounds: SoundService,
  ) {}

  ngOnInit(): void { this.subscription = this.polling.watch(() => this.refresh()); }
  ngOnDestroy(): void { this.destroyed = true; this.subscription?.unsubscribe(); }

  async refresh(): Promise<void> {
    if (this.destroyed || this.saving()) return;
    const generation = this.writeGeneration;
    const refreshGeneration = ++this.refreshGeneration;
    try {
      if (!this.coupleId || !this.gameId) throw new Error('Missing game or couple. Return to games and try again.');
      if (!this.player()) {
        const id = await AsyncStorage.getItem('userId');
        if (!id) throw new Error('Please sign in again to play.');
        const couple = await firstValueFrom(this.http.get<Couple>(`${environment.apiUrl}/couple/${id}`));
        if (couple.coupleId !== this.coupleId) throw new Error('This game belongs to a different couple.');
        const player = String(couple.user1Id) === id ? 1 : String(couple.user2Id) === id ? 2 : null;
        if (!player) throw new Error('You are not a player in this couple.');
        if (this.destroyed) return;
        this.player.set(player);
      }
      const run = await this.gameService.getGameRun(this.coupleId, this.gameId);
      if (this.destroyed || this.saving() || generation !== this.writeGeneration || refreshGeneration !== this.refreshGeneration) return;
      if (!run) throw new Error('No active game found. Return to games and start one.');
      const state = parseState(run.gameState);
      const current = this.gameState();
      if (!current || this.needsReconciliation || state.revision >= current.revision) {
        this.applyState(state);
        if (this.myFleet()) this.draftFleet.set(null);
        this.observedGameState = run.gameState;
        this.needsReconciliation = false;
      }
      this.error.set(null);
    } catch (error) {
      if (!this.destroyed && generation === this.writeGeneration && refreshGeneration === this.refreshGeneration && !this.saving()) {
        this.error.set(error instanceof SyntaxError || (error instanceof Error && error.message === 'Invalid Battleship state')
          ? 'The saved game data is invalid. Return to games or try again.'
          : error instanceof Error && /Missing game|sign in|different couple|not a player|No active game/.test(error.message)
            ? error.message : 'Could not load the game. Check your connection and try again.');
      }
    }
  }

  myFleet(): Fleet | null { const p = this.player(); return p ? this.gameState()?.fleets[p - 1] ?? null : null; }
  opponentFleet(): Fleet | null { const p = this.player(); return p ? this.gameState()?.fleets[other(p) - 1] ?? null : null; }
  private coordinate(cell: number): string { return `${String.fromCharCode(65 + Math.floor(cell / SIZE))}${cell % SIZE + 1}`; }
  protected cellStatus(fleet: Fleet, cell: number, untouchedShip: 'ship' | 'unshot' | 'empty'): CellStatus {
    const ship = fleet.ships.find(candidate => candidate.includes(cell));
    if (!fleet.shots.includes(cell)) return ship ? untouchedShip : 'empty';
    if (!ship) return 'miss';
    return shipIsSunk(ship, fleet.shots) ? 'sunk' : 'hit';
  }
  protected cellLabel(cell: number, outcome: CellStatus, emptyLabel: 'water' | 'unknown'): string {
    const label = outcome === 'empty' ? emptyLabel : outcome === 'unshot' ? 'unshot ship' : outcome === 'sunk' ? 'ship sunk' : outcome;
    return `${this.coordinate(cell)}, ${label}`;
  }
  protected sunkCount(fleet: Fleet): number { return fleet.ships.filter(ship => shipIsSunk(ship, fleet.shots)).length; }
  private applyState(state: BattleshipState): void {
    const previous = this.gameState();
    this.gameState.set(state);
    if (previous && state.revision > previous.revision && state.fleets.some((fleet, index) => {
      const before = previous.fleets[index];
      return before && fleet && this.sunkCount(fleet) > this.sunkCount(before);
    })) {
      this.sounds.explosion();
    }
  }
  canDeploy(): boolean {
    const state = this.gameState(), p = this.player();
    return !!state && !!p && !this.saving() && !this.error() && !state.winner && !state.fleets[p - 1] && (p === 1 || !!state.fleets[0]);
  }
  canFire(cell: number): boolean {
    const state = this.gameState(), p = this.player(), fleet = this.opponentFleet();
    return !!state && !!p && !!this.myFleet() && !!fleet && !state.winner && !this.saving() && !this.error() &&
      state.turn === p && Number.isInteger(cell) && cell >= 0 && cell < 100 && !fleet.shots.includes(cell);
  }
  stageLabel(): string {
    const state = this.gameState();
    if (state?.winner) return 'BATTLE COMPLETE';
    if (this.myFleet() && this.opponentFleet()) return '03 / BATTLE';
    if (this.myFleet()) return '02 / FLEET LOCKED';
    if (this.draftFleet()) return '02 / CONFIRM YOUR FLEET';
    return '01 / FLEET SETUP';
  }
  statusTitle(): string {
    const s = this.gameState(), p = this.player();
    if (!s || !p) return 'Preparing your game';
    if (s.winner) return s.winner === p ? 'Victory is yours' : 'Fleet lost';
    if (this.myFleet() && !this.opponentFleet()) return 'Fleet locked in';
    if (this.draftFleet()) return 'Review your layout';
    if (!s.fleets[0] && p === 2) return 'Waiting for your partner';
    if (!this.myFleet()) return 'Set up your board';
    return s.turn === p ? 'Your turn to fire' : 'Your partner’s turn';
  }
  statusDetail(): string {
    const s = this.gameState(), p = this.player();
    if (!s || !p) return '';
    if (s.winner) return s.winner === p ? 'You sank every ship. Start a rematch when ready.' : 'Your partner won. They can start the next game.';
    if (this.myFleet() && !this.opponentFleet()) return 'Your partner is setting up. You get the first shot once they lock in.';
    if (this.draftFleet()) return p === 2 ? 'Lock in this layout to start the battle. Player 1 fires first.' : 'Lock in this layout so your partner can set up next.';
    if (!this.myFleet()) return p === 2 && !s.fleets[0] ? 'You can set up after Player 1 locks in their fleet.' : 'Arrange your ships before the first shot.';
    const starting = s.fleets.every(fleet => fleet?.shots.length === 0);
    return s.turn === p
      ? starting ? 'Both fleets are ready. Choose a square to fire the first shot.' : 'Choose an untried square in target waters.'
      : starting ? 'Both fleets are ready. Your partner fires first.' : 'Watch your waters while your partner chooses a target.';
  }
  shuffleFleet(): void {
    if (this.canDeploy()) this.draftFleet.set(randomFleet());
  }
  async deploy(): Promise<void> {
    const state = this.gameState(), p = this.player(), draft = this.draftFleet();
    if (!state || !p || !draft || !this.canDeploy()) return;
    const fleets: [Fleet | null, Fleet | null] = [...state.fleets];
    fleets[p - 1] = draft;
    await this.save({ ...state, fleets, revision: state.revision + 1 });
  }
  async fire(cell: number): Promise<void> {
    const state = this.gameState(), p = this.player(), target = this.opponentFleet();
    if (!state || !p || !target || !this.canFire(cell)) return;
    const updated = { ...target, shots: [...target.shots, cell] };
    const fleets: [Fleet | null, Fleet | null] = [...state.fleets];
    fleets[other(p) - 1] = updated;
    const won = updated.ships.every(ship => shipIsSunk(ship, updated.shots));
    await this.save({ ...state, fleets, turn: won ? p : other(p), winner: won ? p : null, revision: state.revision + 1 });
  }
  async reset(): Promise<void> {
    const state = this.gameState();
    if (!state || !this.player() || state.winner !== this.player() || this.saving() || this.error()) return;
    await this.save({ ...emptyGame(), revision: state.revision + 1 });
  }
  private async save(state: BattleshipState): Promise<void> {
    if (!this.coupleId || !this.gameId || this.saving() || this.destroyed || this.observedGameState === null) return;
    this.writeGeneration++;
    this.saving.set(true);
    const nextGameState = JSON.stringify(state);
    let conflict = false;
    try {
      await this.gameService.updateGameState(this.coupleId, this.gameId, nextGameState, this.observedGameState);
      if (!this.destroyed) {
        this.applyState(state);
        if (this.myFleet()) this.draftFleet.set(null);
        this.observedGameState = nextGameState;
        this.error.set(null);
      }
    } catch (error) {
      if (!this.destroyed) {
        if ((error as { status?: number } | null)?.status === 409) {
          conflict = true;
          this.needsReconciliation = true;
          this.conflictNotice.set('Your move was not saved because the game changed on another device. Review the latest game before continuing.');
          this.error.set('Refreshing the latest game. Please wait.');
        } else {
          this.error.set('Could not confirm your move. Refresh the game before trying again.');
        }
      }
    } finally {
      if (!this.destroyed) this.saving.set(false);
    }
    if (conflict && !this.destroyed) await this.refresh();
  }
}
