import { HttpClient } from '@angular/common/http';
import { Component, computed, EventEmitter, Input, OnDestroy, OnInit, Output, signal } from '@angular/core';
import { Pressable, SafeAreaProvider, SafeAreaView, ScrollView, Text, TextInput, View, type LayoutEvent, type TouchEvent } from '@ng-native/components';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { firstValueFrom, Subscription } from 'rxjs';
import { Couple } from '../models/Couple';
import { environment } from '../environment';
import { GameService } from '../services/GameService';
import { PollingService } from '../services/PollingService';
import { SoundFeedbackDirective } from '../services/SoundService';
import { GameResultComponent } from './game-result';
import { BackgroundSurfaceDirective } from './shared/app-backdrop';

type Player = 1 | 2;
const INKS = {
  indigo: '#555bc8', rose: '#e980a1', gold: '#f3ba5c', teal: '#65b7ad',
  black: '#202331', slate: '#626d81', silver: '#acb5c6', pearl: '#e1e7ef',
  crimson: '#bb2848', coral: '#fa695e', orange: '#ed821e', lemon: '#f8e343',
  lime: '#a8ce36', fern: '#559d46', emerald: '#157556', mint: '#92dfba',
  aqua: '#27cbd3', sky: '#58aef2', cobalt: '#2858b8', navy: '#252d68',
  violet: '#884fce', lavender: '#b49bf5', magenta: '#bd388a', blush: '#fac1d1',
  cocoa: '#765044', sand: '#d4ac87', cream: '#f9e6ba', plum: '#653458',
} as const;
type Color = keyof typeof INKS;
type Ink = '' | Color;
interface DrawingState {
  version: number;
  round: number;
  drawer: Player;
  phase: 'setup' | 'drawing' | 'solved';
  word: string;
  pixels: Ink[];
}

const GRID_SIDE = 16;
const LEGACY_SIDE = 12;
const COLORS = Object.keys(INKS) as Color[];
const QUICK_COLORS = COLORS.slice(0, 4);
const cellStyle = (side: number, ink: Ink) => ({
  width: `${100 / side}%` as `${number}%`,
  backgroundColor: ink ? INKS[ink] : '#ffffff',
});
const WORDS = ['apple', 'balloon', 'butterfly', 'castle', 'coffee', 'dolphin', 'flower', 'guitar', 'moon', 'mountain', 'penguin', 'rainbow', 'rocket', 'sailboat', 'sunflower', 'umbrella'];

function initialState(): DrawingState {
  return { version: 0, round: 1, drawer: 1, phase: 'setup', word: '', pixels: Array<Ink>(GRID_SIDE ** 2).fill('') };
}

function parseState(json: string): DrawingState {
  const state: unknown = JSON.parse(json);
  if (state && typeof state === 'object' && Object.keys(state).length === 0) return initialState();
  const value = state as DrawingState;
  if (!value || !Number.isSafeInteger(value.version) || value.version < 0 ||
      !Number.isSafeInteger(value.round) || value.round < 1 ||
      (value.drawer !== 1 && value.drawer !== 2) ||
      !['setup', 'drawing', 'solved'].includes(value.phase) ||
      typeof value.word !== 'string' || (value.phase !== 'setup' && !value.word) ||
      !Array.isArray(value.pixels) || ![LEGACY_SIDE ** 2, GRID_SIDE ** 2].includes(value.pixels.length) ||
      !value.pixels.every(pixel => pixel === '' || Object.hasOwn(INKS, pixel))) {
    throw new Error('Invalid drawing state');
  }
  return value;
}

@Component({
  selector: 'app-draw-guess',
  imports: [SafeAreaProvider, SafeAreaView, ScrollView, View, Text, TextInput, Pressable, SoundFeedbackDirective, GameResultComponent, BackgroundSurfaceDirective],
  host: { style: 'flex: 1' },
  template: `
    <safe-area-provider>
      <safe-area-view class="screen" appBackgroundSurface>
        <view class="header">
          <pressable appSound class="back" (press)="handleBack()" accessibilityRole="button" accessibilityLabel="Back to games"
            [accessibilityState]="{ disabled: hasUnsaved() && !error() }"><text class="back-icon">‹</text></pressable>
          <text class="header-title">DRAW TOGETHER</text>
          @if (isDrawer() && state()?.phase === 'drawing') {
            <pressable appSound class="mode-button" (press)="toggleDrawMode()" accessibilityRole="button"
              [accessibilityLabel]="drawMode() ? 'Enable scrolling' : 'Enable drag drawing'"
              [accessibilityState]="{ selected: drawMode() }"><text class="mode-button-text">{{ drawMode() ? 'Scroll' : 'Draw' }}</text></pressable>
          } @else { <view class="header-spacer"></view> }
        </view>
        <scroll-view class="body" testID="game-scroll" [scrollEnabled]="!drawMode() || !canDraw()" keyboardShouldPersistTaps="handled">
          <view class="content">
            <view class="intro">
              <text class="eyebrow">A LITTLE CREATIVE CONNECTION</text>
              <text class="title">Draw &amp; Guess</text>
              <text class="subtitle">One draws. One guesses. Make something memorable together.</text>
            </view>

            @if (error()) {
              <view class="error-card">
                <text class="error-title">A little hiccup</text>
                <text class="error-text">{{ error() }}</text>
                @if (hasUnsaved()) {
                  <pressable appSound class="error-action" (press)="retrySave()" accessibilityRole="button" accessibilityLabel="Retry saving"><text class="error-action-text">Retry saving</text></pressable>
                }
              </view>
            }
            @if (syncNotice()) {
              <view class="mode-notice"><text class="mode-notice-text">{{ syncNotice() }}</text></view>
            }
            @if (hasUnsaved() && !error()) {
              <text class="saving">Sharing your changes…</text>
            }
            @if (state(); as game) {
              <view class="game-card">
                <view class="card-top">
                  <text class="round">ROUND {{ game.round }}</text>
                  <text class="role">{{ isDrawer() ? 'YOUR TURN TO DRAW' : 'YOUR TURN TO GUESS' }}</text>
                </view>
                @if (game.phase === 'setup') {
                  <text class="card-title">{{ isDrawer() ? 'Ready to create?' : 'Your partner is getting ready' }}</text>
                  <text class="card-copy">{{ isDrawer() ? 'Get a secret prompt, then bring it to life on the canvas.' : 'The canvas will appear when your partner starts the round.' }}</text>
                  @if (isDrawer()) {
                    <pressable appSound class="primary" (press)="startRound()" [accessibilityState]="{ disabled: hasUnsaved() || !!error() }" accessibilityRole="button" accessibilityLabel="Start drawing"><text class="primary-text">Reveal my word  →</text></pressable>
                  }
                } @else {
                  @if (game.phase === 'solved') {
                    <text class="card-title">Beautifully guessed! ✨</text>
                    <text class="card-copy">The word was <text class="word-inline">{{ game.word }}</text>. Your masterpiece is complete.</text>
                  } @else if (isDrawer()) {
                    <text class="card-title">Draw this: {{ game.word }}</text>
                    <text class="card-copy">Tap to paint, or turn on Draw to make continuous strokes.</text>
                    <view class="mode-notice"><text class="mode-notice-text">{{ drawMode() && canDraw() ? '✦  Draw mode on · scrolling paused' : '✦  Tap to paint · Draw mode enables dragging' }}</text></view>
                  } @else {
                    <text class="card-title">What do you see?</text>
                    <text class="card-copy">Watch the drawing unfold, then take your best guess.</text>
                  }

                  @if (game.phase === 'drawing' && isDrawer()) {
                    <view class="tools">
                      <view class="palette-heading">
                        <text class="tool-label">YOUR PALETTE</text>
                        <pressable appSound class="mode-button" (press)="paletteOpen.set(!paletteOpen())"
                          accessibilityRole="button" [accessibilityState]="{ expanded: paletteOpen() }">
                          <text class="mode-button-text">{{ paletteOpen() ? 'Fewer colors' : 'More colors' }}</text>
                        </pressable>
                      </view>
                      <view class="palette">
                        @for (color of visibleColors(); track color) {
                          <pressable appSound class="swatch-wrap" [class.selected]="ink() === color" (press)="ink.set(color)"
                            accessibilityRole="button" [accessibilityLabel]="color + ' ink'" [accessibilityState]="{ selected: ink() === color }">
                            <view class="swatch" [style]="swatchStyles[color]"></view>
                          </pressable>
                        }
                        <pressable appSound class="swatch-wrap" [class.selected]="ink() === ''" (press)="ink.set('')"
                          accessibilityRole="button" accessibilityLabel="Eraser" [accessibilityState]="{ selected: ink() === '' }">
                          <view class="swatch"><text class="eraser">×</text></view>
                        </pressable>
                        <pressable appSound class="clear" (press)="clearCanvas()" [accessibilityState]="{ disabled: !canDraw() }" accessibilityRole="button" accessibilityLabel="Clear canvas"><text class="clear-text">Clear</text></pressable>
                      </view>
                    </view>
                  }
                  <view class="canvas-frame">
                    <view class="canvas">
                      @for (pixel of game.pixels; track $index) {
                        @if (canDraw() && !drawMode()) {
                          <pressable class="pixel" [class.blank]="!pixel" [style]="cellStyles()[pixel]" (press)="paint($index)" accessibilityRole="button"
                            [accessibilityLabel]="cellLabel($index, pixel)"></pressable>
                        } @else {
                          <view class="pixel" [style]="cellStyles()[pixel]"></view>
                        }
                      }
                      @if (drawMode() && canDraw()) {
                        <view class="stroke-layer" testID="drawing-canvas" [collapsable]="false" (layout)="onCanvasLayout($event)"
                          (touchStart)="startStroke($event)" (touchMove)="moveStroke($event)"
                          (touchEnd)="endStroke($event)" (touchCancel)="cancelStroke($event)"></view>
                      }
                    </view>
                  </view>
                  @if (game.phase === 'drawing' && !isDrawer()) {
                    <view class="guess-area">
                      <text class="tool-label">YOUR GUESS</text>
                      <text-input class="input" [value]="guess()" (changeText)="guess.set($event)" placeholder="What could it be?" accessibilityLabel="Your guess" />
                      @if (guessMessage()) { <text class="guess-message">{{ guessMessage() }}</text> }
                      <pressable appSound class="primary" (press)="submitGuess()" [accessibilityState]="{ disabled: hasUnsaved() || !!error() }" accessibilityRole="button" accessibilityLabel="Submit guess"><text class="primary-text">Make a guess  →</text></pressable>
                    </view>
                  }
                  @if (game.phase === 'solved') {
                    @if (!isDrawer()) {
                      <pressable appSound class="primary" (press)="nextRound()" [accessibilityState]="{ disabled: hasUnsaved() || !!error() }" accessibilityRole="button" accessibilityLabel="Start next round"><text class="primary-text">Next round  →</text></pressable>
                      <text class="footnote">Your turn to draw next.</text>
                    } @else {
                      <text class="footnote">Your partner will start the next round.</text>
                    }
                  }
                }
              </view>
              <text class="privacy">For fun, not secrecy: the shared game data includes the word.</text>
            } @else if (!error()) {
              <text class="loading">Getting your canvas ready…</text>
            }
          </view>
        </scroll-view>
        @if (state(); as game) {
          @if (game.phase === 'solved' && !hasUnsaved()) {
            <app-game-result [resultKey]="game.round" [badge]="'ROUND ' + game.round + ' COMPLETE'"
              [title]="isDrawer() ? 'They guessed it!' : 'You guessed it!'"
              [detail]="'The word was ' + game.word + '. ' + (isDrawer() ? 'Your partner draws next.' : 'You draw next.')"
              [actionLabel]="isDrawer() ? '' : 'Next round'" [actionDisabled]="!!error()"
              reviewLabel="See the drawing" (action)="nextRound()" />
          }
        }
      </safe-area-view>
    </safe-area-provider>
  `,
  styles: `
    :host { flex: 1; }
    .screen { flex: 1; background-color: #f5f6fc; }
    .header { flex-direction: row; align-items: center; justify-content: space-between; padding: 12px 20px; }
    .back, .header-spacer { width: 44px; height: 44px; }
    .back { border-radius: 15px; background-color: var(--dash-soft, #e8ebfb); justify-content: center; }
    .back-icon { text-align: center; color: var(--dash-ink, #4b51b6); font-size: 30px; }
    .mode-button { min-width: 56px; height: 40px; padding: 8px; border-radius: 14px; align-items: center; justify-content: center; background-color: var(--dash-soft, #e8ebfb); }
    .mode-button-text { color: var(--dash-ink, #5058ba); font-size: 12px; font-weight: 800; }
    .header-title { color: #343c70; font-size: 11px; font-weight: 800; letter-spacing: 1.8px; }
    .body { flex: 1; }
    .content { padding: 12px; padding-bottom: 48px; align-items: center; gap: 20px; }
    .intro { align-items: center; gap: 8px; padding: 12px 6px 6px; }
    .eyebrow { color: var(--dash-ink, #747ad4); font-weight: 800; font-size: 10px; letter-spacing: 1.5px; text-align: center; }
    .title { color: #1c2344; font-size: 32px; font-weight: 800; text-align: center; }
    .subtitle { color: #737d99; font-size: 14px; line-height: 21px; text-align: center; }
    .game-card, .error-card { width: 100%; max-width: 480px; border-radius: 26px; padding: 14px; background-color: var(--dash-surface, #ffffff); border-width: 1px; border-color: var(--dash-outline, #e7e9f5); gap: 12px; }
    .card-top { flex-direction: row; justify-content: space-between; align-items: center; }
    .round { color: var(--dash-ink, #5b62c7); font-weight: 800; font-size: 11px; letter-spacing: 1px; }
    .role { color: #898fa8; font-weight: 700; font-size: 10px; }
    .card-title { color: #202748; font-size: 21px; font-weight: 800; }
    .card-copy { color: #77809a; font-size: 14px; line-height: 21px; }
    .word-inline { color: var(--dash-ink, #555dc5); font-weight: 800; }
    .mode-notice { background-color: var(--dash-soft, #f0f1ff); padding: 10px 12px; border-radius: 12px; }
    .mode-notice-text { color: var(--dash-ink, #6269bc); font-size: 12px; font-weight: 700; }
    .canvas-frame { padding: 5px; border-radius: 15px; background-color: #eceef9; margin-top: 5px; }
    .canvas { width: 100%; flex-direction: row; flex-wrap: wrap; background-color: #fff; border-radius: 10px; overflow: hidden; }
    .pixel { aspect-ratio: 1; }
    .pixel.blank { border-width: 0.5px; border-color: #f0f1f8; }
    .stroke-layer { position: absolute; top: 0; left: 0; right: 0; bottom: 0; }
    .tools, .guess-area { gap: 10px; padding-top: 4px; }
    .tool-label { color: #8a92ac; font-size: 10px; font-weight: 800; letter-spacing: 1px; }
    .palette-heading { flex-direction: row; align-items: center; justify-content: space-between; }
    .palette { flex-direction: row; flex-wrap: wrap; align-items: center; gap: 4px; }
    .swatch-wrap { width: 40px; height: 40px; border-radius: 20px; align-items: center; justify-content: center; border-width: 2px; border-color: transparent; }
    .swatch-wrap.selected { border-color: var(--dash-ink, #656bd2); }
    .swatch { width: 28px; height: 28px; border-radius: 14px; background-color: #f1f2f8; align-items: center; justify-content: center; }
    .eraser { color: #858da7; font-size: 22px; }
    .clear { margin-left: auto; padding: 10px; }
    .clear-text { color: var(--dash-ink, #626ac4); font-weight: 700; font-size: 13px; }
    .input { color: #202748; background-color: var(--dash-soft, #f5f6fb); border-width: 1px; border-color: var(--dash-outline, #e5e8f4); border-radius: 14px; padding: 14px; font-size: 16px; }
    .primary { background-color: var(--dash-primary, #575ed0); border-radius: 15px; padding: 16px; align-items: center; transition: transform 140ms ease, opacity 140ms ease; }
    .primary:active, .back:active, .mode-button:active, .swatch-wrap:active, .clear:active { transform: scale(0.96); opacity: 0.8; }
    .primary-text { color: #fff; font-size: 15px; font-weight: 800; }
    .footnote, .privacy, .loading, .saving { color: #8a92aa; font-size: 12px; line-height: 18px; text-align: center; }
    .guess-message { color: #b5667c; font-size: 13px; }
    .error-card { border-color: #f2cbd3; background-color: #fff7f8; }
    .error-title { color: #9c475c; font-weight: 800; font-size: 16px; }
    .error-text { color: #a45e70; font-size: 13px; line-height: 19px; }
    .error-action-text { color: #9c475c; font-weight: 800; }
    @media (prefers-color-scheme: dark) {
      .screen { background-color: #101326; } .header-title, .title, .card-title { color: #f1f2ff; }
      .back { background-color: var(--dash-soft, #272d50); } .back-icon, .eyebrow, .round, .clear-text, .word-inline { color: var(--dash-ink, #b3baff); }
      .mode-button, .mode-notice { background-color: var(--dash-soft, #2a3153); } .mode-button-text, .mode-notice-text { color: var(--dash-ink, #b3baff); }
      .subtitle, .card-copy, .footnote, .privacy, .loading { color: #a2acc7; }
      .game-card { background-color: var(--dash-surface, #1b2038); border-color: var(--dash-outline, #303750); }
      .canvas-frame { background-color: #303854; } .input { background-color: var(--dash-soft, #252c47); border-color: var(--dash-outline, #384160); color: #fff; }
      .error-card { background-color: #3a2533; border-color: #704055; } .error-title, .error-text, .error-action-text { color: #ffc0ce; }
    }
    @media (prefers-reduced-motion: reduce) { .primary { transition: none; } .primary:active, .back:active, .mode-button:active, .swatch-wrap:active, .clear:active { transform: none; } }
  `,
})
export class DrawGuessComponent implements OnInit, OnDestroy {
  @Input() coupleId: number | null = null;
  @Input() gameId: number | null = null;
  @Output() back = new EventEmitter<void>();

  readonly state = signal<DrawingState | null>(null);
  readonly player = signal<Player | null>(null);
  readonly ink = signal<Ink>('indigo');
  readonly guess = signal('');
  readonly guessMessage = signal('');
  readonly error = signal('');
  readonly hasUnsaved = signal(false);
  readonly drawMode = signal(false);
  readonly syncNotice = signal('');
  readonly paletteOpen = signal(false);
  readonly visibleColors = computed(() => {
    const ink = this.ink();
    if (this.paletteOpen()) return COLORS;
    return ink && !QUICK_COLORS.includes(ink) ? [...QUICK_COLORS, ink] : QUICK_COLORS;
  });
  readonly swatchStyles = Object.fromEntries(COLORS.map(color => [color, { backgroundColor: INKS[color] }]));
  private readonly gridSide = computed(() => this.state()?.pixels.length === LEGACY_SIDE ** 2 ? LEGACY_SIDE : GRID_SIDE);
  readonly cellStyles = computed(() => {
    const side = this.gridSide();
    return Object.fromEntries((['', ...COLORS] satisfies Ink[]).map(ink => [ink, cellStyle(side, ink)]));
  });
  private subscription: Subscription | null = null;
  private destroyed = false;
  private revision = 0;
  private saving = false;
  private confirmedState: string | null = null;
  private canvasSize = { width: 0, height: 0 };
  private stroke: { id: number | undefined; originX: number; originY: number; last: number | null } | null = null;
  private strokeSync: ReturnType<typeof setTimeout> | undefined;

  constructor(private games: GameService, private http: HttpClient, private polling: PollingService) {}

  ngOnInit(): void {
    this.subscription = this.polling.watch(() => this.refresh());
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.stroke = null;
    clearTimeout(this.strokeSync);
    this.subscription?.unsubscribe();
  }

  handleBack(): void {
    this.cancelStroke();
    if (!this.hasUnsaved() || this.error()) this.back.emit();
  }
  isDrawer(): boolean { return !!this.player() && this.state()?.drawer === this.player(); }
  canDraw(): boolean { return this.isDrawer() && this.state()?.phase === 'drawing' && !this.error(); }
  cellLabel(index: number, ink: Ink): string {
    const side = this.gridSide();
    return `Canvas row ${Math.floor(index / side) + 1}, column ${index % side + 1}, ${ink || 'blank'}`;
  }

  toggleDrawMode(): void {
    if (!this.isDrawer() || this.state()?.phase !== 'drawing') return;
    this.cancelStroke();
    this.drawMode.update(value => !value);
  }

  onCanvasLayout(event: LayoutEvent): void {
    const { width, height } = event.nativeEvent.layout;
    this.canvasSize = { width, height };
    this.cancelStroke();
  }

  startStroke(event: TouchEvent): void {
    if (!this.drawMode() || !this.canDraw() || this.stroke ||
        this.canvasSize.width <= 0 || this.canvasSize.height <= 0) return;
    const touch = event.nativeEvent;
    const { pageX, pageY, locationX, locationY } = touch;
    if (typeof pageX !== 'number' || typeof pageY !== 'number' ||
        typeof locationX !== 'number' || typeof locationY !== 'number' ||
        ![pageX, pageY, locationX, locationY].every(Number.isFinite)) return;
    this.stroke = {
      id: touch.identifier,
      originX: pageX - locationX,
      originY: pageY - locationY,
      last: null,
    };
    this.moveStroke(event);
  }

  moveStroke(event: TouchEvent): void {
    const stroke = this.stroke;
    if (!stroke || !this.drawMode() || !this.canDraw()) return;
    const touches = event.nativeEvent.changedTouches;
    const touch = touches ? touches.find(item => item.identifier === stroke.id) : event.nativeEvent;
    if (!touch || (stroke.id !== undefined && touch.identifier !== stroke.id) ||
        typeof touch.pageX !== 'number' || typeof touch.pageY !== 'number') return;
    const x = touch.pageX - stroke.originX;
    const y = touch.pageY - stroke.originY;
    if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || y < 0 || x >= this.canvasSize.width || y >= this.canvasSize.height) {
      stroke.last = null;
      return;
    }
    const side = this.gridSide();
    const column = Math.floor(x * side / this.canvasSize.width);
    const row = Math.floor(y * side / this.canvasSize.height);
    const index = row * side + column;
    if (index === stroke.last) return;
    const from = stroke.last ?? index;
    const fromX = from % side;
    const fromY = Math.floor(from / side);
    const steps = Math.max(Math.abs(column - fromX), Math.abs(row - fromY));
    const indices: number[] = [];
    for (let step = 0; step <= steps; step++) {
      const ratio = steps ? step / steps : 0;
      indices.push(Math.round(fromY + (row - fromY) * ratio) * side + Math.round(fromX + (column - fromX) * ratio));
    }
    stroke.last = index;
    this.paintPixels(indices, true);
  }

  endStroke(event: TouchEvent): void {
    if (!this.stroke) return;
    const touches = event.nativeEvent.changedTouches;
    if (touches && !touches.some(item => item.identifier === this.stroke?.id)) return;
    if (!touches && this.stroke.id !== undefined && event.nativeEvent.identifier !== this.stroke.id) return;
    this.moveStroke(event);
    this.cancelStroke();
  }

  cancelStroke(event?: TouchEvent): void {
    if (event?.nativeEvent.changedTouches?.length &&
        !event.nativeEvent.changedTouches.some(touch => touch.identifier === this.stroke?.id)) return;
    this.stroke = null;
    if (this.strokeSync === undefined) return;
    clearTimeout(this.strokeSync);
    this.strokeSync = undefined;
    void this.flush();
  }

  private async refresh(): Promise<void> {
    if (this.destroyed || this.hasUnsaved()) return;
    if (!this.coupleId || !this.gameId) {
      this.error.set('Missing game or couple details. Return to games and try again.');
      return;
    }
    const revision = this.revision;
    try {
      if (!this.player()) {
        const userId = await AsyncStorage.getItem('userId');
        if (!userId) throw new Error('Please sign in again to play.');
        const couple = await firstValueFrom(this.http.get<Couple>(`${environment.apiUrl}/couple/${userId}`));
        if (this.destroyed) return;
        if (couple.coupleId !== this.coupleId) throw new Error('This game belongs to a different couple.');
        const player = String(couple.user1Id) === userId ? 1 : String(couple.user2Id) === userId ? 2 : null;
        if (!player) throw new Error('You are not a player in this couple.');
        this.player.set(player);
      }
      const run = await this.games.getGameRun(this.coupleId, this.gameId);
      if (this.destroyed || this.hasUnsaved() || revision !== this.revision) return;
      if (!run || !run.isActive) throw new Error('This game is no longer active. Return to games to start again.');
      const incoming = parseState(run.gameState);
      const current = this.state();
      if (!current || incoming.version > current.version ||
          (incoming.version === current.version && incoming.round === current.round &&
           current.phase === 'drawing' && incoming.phase === 'solved')) {
        if (current && (current.round !== incoming.round || current.phase !== incoming.phase)) {
          this.guess.set('');
          this.guessMessage.set('');
          this.syncNotice.set('');
        }
        this.state.set(incoming);
        this.confirmedState = run.gameState;
        if (incoming.phase !== 'drawing' || incoming.drawer !== this.player()) {
          this.drawMode.set(false);
          this.stroke = null;
        }
      }
      this.error.set('');
    } catch (error) {
      if (!this.destroyed && revision === this.revision && !this.hasUnsaved()) {
        this.error.set(error instanceof Error && error.message !== 'Invalid drawing state'
          ? error.message : 'Could not read the shared game. Please try again.');
      }
    }
  }

  startRound(): void {
    const state = this.state();
    if (!state || state.phase !== 'setup' || !this.isDrawer() || this.hasUnsaved() || this.error()) return;
    this.commit({ ...state, phase: 'drawing', word: WORDS[Math.floor(Math.random() * WORDS.length)] });
  }

  paint(index: number): void {
    this.paintPixels([index]);
  }

  private paintPixels(indices: number[], isStroke = false): void {
    const state = this.state();
    if (!state || !this.canDraw()) return;
    const pixels = [...state.pixels];
    let changed = false;
    for (const index of indices) {
      if (Number.isInteger(index) && index >= 0 && index < pixels.length && pixels[index] !== this.ink()) {
        pixels[index] = this.ink();
        changed = true;
      }
    }
    if (!changed) return;
    this.commit({ ...state, pixels }, isStroke);
  }

  clearCanvas(): void {
    const state = this.state();
    if (!state || !this.canDraw() || state.pixels.every(pixel => !pixel)) return;
    this.commit({ ...state, pixels: Array<Ink>(state.pixels.length).fill('') });
  }

  submitGuess(): void {
    const state = this.state();
    if (!state || state.phase !== 'drawing' || !this.player() || this.isDrawer() || this.hasUnsaved() || this.error()) return;
    const answer = this.guess().trim();
    if (!answer) { this.guessMessage.set('Type a guess first.'); return; }
    if (answer.toLocaleLowerCase() !== state.word.trim().toLocaleLowerCase()) {
      this.guessMessage.set('Not quite — try another guess!');
      return;
    }
    this.guessMessage.set('');
    this.commit({ ...state, phase: 'solved' });
  }

  nextRound(): void {
    const state = this.state();
    if (!state || state.phase !== 'solved' || !this.player() || this.isDrawer() || this.hasUnsaved() || this.error()) return;
    this.guess.set('');
    this.commit({ ...initialState(), round: state.round + 1, drawer: this.player()!, version: state.version });
  }

  private commit(next: DrawingState, isStroke = false): void {
    this.revision++;
    this.state.set({ ...next, version: next.version + 1 });
    this.syncNotice.set('');
    this.hasUnsaved.set(true);
    if (!isStroke) {
      this.cancelStroke();
      void this.flush();
    } else if (this.strokeSync === undefined) {
      this.strokeSync = setTimeout(() => {
        this.strokeSync = undefined;
        void this.flush();
      }, 80);
    }
  }

  retrySave(): void {
    if (!this.hasUnsaved() || this.saving || this.destroyed) return;
    this.error.set('');
    void this.flush();
  }

  private async flush(): Promise<void> {
    if (this.saving || this.destroyed || !this.coupleId || !this.gameId || this.confirmedState === null) return;
    this.saving = true;
    try {
      let conflicts = 0;
      while (this.hasUnsaved() && !this.destroyed && this.strokeSync === undefined) {
        const snapshot = this.state();
        const revision = this.revision;
        if (!snapshot) break;
        const expected = this.confirmedState;
        const serialized = JSON.stringify(snapshot);
        try {
          await this.games.updateGameState(this.coupleId, this.gameId, serialized, expected);
        } catch (error) {
          if ((error as { status?: number })?.status !== 409 || ++conflicts > 5) throw error;
          await this.reconcile(expected);
          continue;
        }
        if (this.destroyed) return;
        this.confirmedState = serialized;
        conflicts = 0;
        if (revision === this.revision) {
          this.hasUnsaved.set(false);
          if (this.syncNotice()) this.syncNotice.set(snapshot.phase === 'solved'
            ? 'Your guess matched — the latest drawing is synced.'
            : 'Your latest changes are synced.');
        }
      }
    } catch {
      if (!this.destroyed) this.error.set('Your changes have not been saved. Check your connection and retry.');
    } finally {
      this.saving = false;
    }
  }

  private async reconcile(expected: string): Promise<void> {
    const run = await this.games.getGameRun(this.coupleId!, this.gameId!);
    if (this.destroyed) return;
    if (!run?.isActive) throw new Error('Game no longer active');
    const remote = parseState(run.gameState);
    const base = parseState(expected);
    const local = this.state();
    if (!local) throw new Error('No local game');
    this.confirmedState = run.gameState;

    let merged: DrawingState | null = null;
    const sameRound = local.round === remote.round && local.drawer === remote.drawer;
    if (sameRound && local.word === remote.word && local.phase === 'solved' && remote.phase === 'drawing') {
      merged = { ...remote, phase: 'solved' };
    } else if (sameRound && local.word === remote.word && local.phase === 'drawing' && remote.phase === 'drawing' &&
               local.pixels.length === remote.pixels.length && local.pixels.length === base.pixels.length &&
               base.round === local.round && base.drawer === local.drawer && base.word === local.word && base.phase === 'drawing') {
      merged = { ...remote, pixels: remote.pixels.map((pixel, index) =>
        local.pixels[index] !== base.pixels[index] ? local.pixels[index] : pixel) };
    } else if (sameRound && local.phase === 'drawing' && remote.phase === 'setup' &&
               base.round === remote.round && base.phase === 'setup') {
      merged = local;
    } else if (local.round === remote.round + 1 && local.phase === 'setup' &&
               remote.phase === 'solved' && base.round === remote.round && base.phase === 'solved') {
      merged = local;
    }

    this.revision++;
    if (merged) {
      this.state.set({ ...merged, version: Math.max(local.version, remote.version) + 1 });
      this.hasUnsaved.set(true);
      this.syncNotice.set(local.phase === 'solved' ? 'Your guess matched! Bringing in the latest drawing…' : 'Syncing your latest changes…');
    } else {
      this.state.set(remote);
      this.hasUnsaved.set(false);
      this.drawMode.set(false);
      this.cancelStroke();
      this.syncNotice.set(remote.phase === 'solved'
        ? 'Your partner guessed it! The round is complete.'
        : 'The game has moved on. Showing the latest round.');
    }
  }
}
