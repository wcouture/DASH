import { HttpClient } from '@angular/common/http';
import { Component, EventEmitter, Input, OnDestroy, OnInit, Output, signal } from '@angular/core';
import { Pressable, SafeAreaProvider, SafeAreaView, ScrollView, Text, TextInput, View, type LayoutEvent, type TouchEvent } from '@ng-native/components';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { firstValueFrom, Subscription } from 'rxjs';
import { Couple } from '../models/Couple';
import { environment } from '../environment';
import { GameService } from '../services/GameService';
import { PollingService } from '../services/PollingService';
import { SoundFeedbackDirective } from '../services/SoundService';

type Player = 1 | 2;
type Ink = '' | 'indigo' | 'rose' | 'gold' | 'teal';
interface DrawingState {
  version: number;
  round: number;
  drawer: Player;
  phase: 'setup' | 'drawing' | 'solved';
  word: string;
  pixels: Ink[];
}

const SIZE = 144;
const WORDS = ['apple', 'balloon', 'butterfly', 'castle', 'coffee', 'dolphin', 'flower', 'guitar', 'moon', 'mountain', 'penguin', 'rainbow', 'rocket', 'sailboat', 'sunflower', 'umbrella'];
const INKS: Ink[] = ['', 'indigo', 'rose', 'gold', 'teal'];

function initialState(): DrawingState {
  return { version: 0, round: 1, drawer: 1, phase: 'setup', word: '', pixels: Array(SIZE).fill('') };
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
      !Array.isArray(value.pixels) || value.pixels.length !== SIZE ||
      !value.pixels.every(pixel => INKS.includes(pixel))) {
    throw new Error('Invalid drawing state');
  }
  return value;
}

@Component({
  selector: 'app-draw-guess',
  imports: [SafeAreaProvider, SafeAreaView, ScrollView, View, Text, TextInput, Pressable, SoundFeedbackDirective],
  host: { style: 'flex: 1' },
  template: `
    <safe-area-provider>
      <safe-area-view class="screen">
        <view class="header">
          <pressable appSound class="back" (press)="handleBack()" accessibilityRole="button" accessibilityLabel="Back to games"><text class="back-icon">‹</text></pressable>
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
                    <text class="card-copy">Tap squares to paint, or turn on Draw above and glide your finger across the canvas.</text>
                    <view class="mode-notice"><text class="mode-notice-text">{{ drawMode() && canDraw() ? '✦  Draw mode on · scrolling paused' : '✦  Tap to paint · Draw mode enables dragging' }}</text></view>
                  } @else {
                    <text class="card-title">What do you see?</text>
                    <text class="card-copy">Watch the drawing unfold, then take your best guess.</text>
                  }

                  <view class="canvas-frame">
                    <view class="canvas" testID="drawing-canvas" (layout)="onCanvasLayout($event)" (touchMove)="moveStroke($event)" (touchEnd)="endStroke($event)" (touchCancel)="cancelStroke()">
                      @for (pixel of game.pixels; track $index) {
                        <pressable appSound class="pixel" [class.indigo]="pixel === 'indigo'" [class.rose]="pixel === 'rose'" [class.gold]="pixel === 'gold'" [class.teal]="pixel === 'teal'"
                          (touchStart)="startStroke($event, $index)" (press)="paint($index)" accessibilityRole="button"
                          [accessibilityLabel]="'Canvas row ' + (floor($index / 12) + 1) + ', column ' + ($index % 12 + 1) + ', ' + (pixel || 'blank')"
                          [accessibilityState]="{ disabled: !canDraw() }"></pressable>
                      }
                    </view>
                  </view>

                  @if (game.phase === 'drawing' && isDrawer()) {
                    <view class="tools">
                      <text class="tool-label">YOUR PALETTE</text>
                      <view class="palette">
                        @for (color of colors; track color.name) {
                          <pressable appSound class="swatch-wrap" [class.selected]="ink() === color.value" (press)="ink.set(color.value)"
                            accessibilityRole="button" [accessibilityLabel]="color.name" [accessibilityState]="{ selected: ink() === color.value }">
                            <view class="swatch" [class.indigo]="color.value === 'indigo'" [class.rose]="color.value === 'rose'" [class.gold]="color.value === 'gold'" [class.teal]="color.value === 'teal'">
                              @if (!color.value) { <text class="eraser">×</text> }
                            </view>
                          </pressable>
                        }
                        <pressable appSound class="clear" (press)="clearCanvas()" [accessibilityState]="{ disabled: !canDraw() }" accessibilityRole="button" accessibilityLabel="Clear canvas"><text class="clear-text">Clear</text></pressable>
                      </view>
                    </view>
                  }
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
      </safe-area-view>
    </safe-area-provider>
  `,
  styles: `
    :host { flex: 1; }
    .screen { flex: 1; background-color: #f5f6fc; }
    .header { flex-direction: row; align-items: center; justify-content: space-between; padding: 12px 20px; }
    .back, .header-spacer { width: 44px; height: 44px; }
    .back { border-radius: 15px; background-color: #e8ebfb; justify-content: center; }
    .back-icon { text-align: center; color: #4b51b6; font-size: 30px; }
    .mode-button { min-width: 56px; height: 40px; padding: 8px; border-radius: 14px; align-items: center; justify-content: center; background-color: #e8ebfb; }
    .mode-button-text { color: #5058ba; font-size: 12px; font-weight: 800; }
    .header-title { color: #343c70; font-size: 11px; font-weight: 800; letter-spacing: 1.8px; }
    .body { flex: 1; }
    .content { padding: 20px; padding-bottom: 48px; align-items: center; gap: 20px; }
    .intro { align-items: center; gap: 8px; padding: 12px 6px 6px; }
    .eyebrow { color: #747ad4; font-weight: 800; font-size: 10px; letter-spacing: 1.5px; text-align: center; }
    .title { color: #1c2344; font-size: 32px; font-weight: 800; text-align: center; }
    .subtitle { color: #737d99; font-size: 14px; line-height: 21px; text-align: center; }
    .game-card, .error-card { width: 100%; max-width: 440px; border-radius: 26px; padding: 20px; background-color: #ffffff; border-width: 1px; border-color: #e7e9f5; gap: 12px; }
    .card-top { flex-direction: row; justify-content: space-between; align-items: center; }
    .round { color: #5b62c7; font-weight: 800; font-size: 11px; letter-spacing: 1px; }
    .role { color: #898fa8; font-weight: 700; font-size: 10px; }
    .card-title { color: #202748; font-size: 21px; font-weight: 800; }
    .card-copy { color: #77809a; font-size: 14px; line-height: 21px; }
    .word-inline { color: #555dc5; font-weight: 800; }
    .mode-notice { background-color: #f0f1ff; padding: 10px 12px; border-radius: 12px; }
    .mode-notice-text { color: #6269bc; font-size: 12px; font-weight: 700; }
    .canvas-frame { padding: 8px; border-radius: 18px; background-color: #eceef9; margin-top: 5px; }
    .canvas { width: 100%; flex-direction: row; flex-wrap: wrap; background-color: #fff; border-radius: 10px; overflow: hidden; }
    .pixel { width: 8.3333%; aspect-ratio: 1; background-color: #fff; border-width: 0.5px; border-color: #f0f1f8; }
    .indigo { background-color: #555bc8; } .rose { background-color: #e980a1; } .gold { background-color: #f3ba5c; } .teal { background-color: #65b7ad; }
    .tools, .guess-area { gap: 10px; padding-top: 4px; }
    .tool-label { color: #8a92ac; font-size: 10px; font-weight: 800; letter-spacing: 1px; }
    .palette { flex-direction: row; align-items: center; gap: 8px; }
    .swatch-wrap { width: 40px; height: 40px; border-radius: 20px; align-items: center; justify-content: center; border-width: 2px; border-color: transparent; }
    .swatch-wrap.selected { border-color: #656bd2; }
    .swatch { width: 28px; height: 28px; border-radius: 14px; background-color: #f1f2f8; align-items: center; justify-content: center; }
    .swatch.indigo { background-color: #555bc8; } .swatch.rose { background-color: #e980a1; } .swatch.gold { background-color: #f3ba5c; } .swatch.teal { background-color: #65b7ad; }
    .eraser { color: #858da7; font-size: 22px; }
    .clear { margin-left: auto; padding: 10px; }
    .clear-text { color: #626ac4; font-weight: 700; font-size: 13px; }
    .input { color: #202748; background-color: #f5f6fb; border-width: 1px; border-color: #e5e8f4; border-radius: 14px; padding: 14px; font-size: 16px; }
    .primary { background-color: #575ed0; border-radius: 15px; padding: 16px; align-items: center; transition: transform 140ms ease, opacity 140ms ease; }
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
      .back { background-color: #272d50; } .back-icon, .eyebrow, .round, .clear-text, .word-inline { color: #b3baff; }
      .mode-button, .mode-notice { background-color: #2a3153; } .mode-button-text, .mode-notice-text { color: #b3baff; }
      .subtitle, .card-copy, .footnote, .privacy, .loading { color: #a2acc7; }
      .game-card { background-color: #1b2038; border-color: #303750; }
      .canvas-frame { background-color: #303854; } .input { background-color: #252c47; border-color: #384160; color: #fff; }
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
  readonly floor = Math.floor;
  readonly colors: { name: string; value: Ink }[] = [
    { name: 'Indigo ink', value: 'indigo' }, { name: 'Rose ink', value: 'rose' },
    { name: 'Gold ink', value: 'gold' }, { name: 'Teal ink', value: 'teal' },
    { name: 'Eraser', value: '' },
  ];
  private subscription: Subscription | null = null;
  private destroyed = false;
  private revision = 0;
  private saving = false;
  private confirmedState: string | null = null;
  private canvasSize = { width: 0, height: 0 };
  private stroke: { id: number | undefined; originX: number; originY: number; last: number | null } | null = null;

  constructor(private games: GameService, private http: HttpClient, private polling: PollingService) {}

  ngOnInit(): void {
    this.subscription = this.polling.watch(() => this.refresh());
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.stroke = null;
    this.subscription?.unsubscribe();
  }

  handleBack(): void { this.back.emit(); }
  isDrawer(): boolean { return !!this.player() && this.state()?.drawer === this.player(); }
  canDraw(): boolean { return this.isDrawer() && this.state()?.phase === 'drawing' && !this.error(); }

  toggleDrawMode(): void {
    if (!this.isDrawer() || this.state()?.phase !== 'drawing') return;
    this.stroke = null;
    this.drawMode.update(value => !value);
  }

  onCanvasLayout(event: LayoutEvent): void {
    const { width, height } = event.nativeEvent.layout;
    this.canvasSize = { width, height };
    this.stroke = null;
  }

  startStroke(event: TouchEvent, index: number): void {
    if (!this.drawMode() || !this.canDraw() || this.stroke ||
        this.canvasSize.width <= 0 || this.canvasSize.height <= 0) return;
    const touch = event.nativeEvent;
    const { pageX, pageY, locationX, locationY } = touch;
    if (![pageX, pageY, locationX, locationY].every(value => typeof value === 'number' && Number.isFinite(value))) return;
    this.stroke = {
      id: touch.identifier,
      originX: pageX! - locationX! - (index % 12) * this.canvasSize.width / 12,
      originY: pageY! - locationY! - Math.floor(index / 12) * this.canvasSize.height / 12,
      last: index,
    };
    this.paint(index);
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
    const column = Math.floor(x * 12 / this.canvasSize.width);
    const row = Math.floor(y * 12 / this.canvasSize.height);
    const index = row * 12 + column;
    const from = stroke.last ?? index;
    const fromX = from % 12;
    const fromY = Math.floor(from / 12);
    const steps = Math.max(Math.abs(column - fromX), Math.abs(row - fromY));
    const indices: number[] = [];
    for (let step = 0; step <= steps; step++) {
      const ratio = steps ? step / steps : 0;
      indices.push(Math.round(fromY + (row - fromY) * ratio) * 12 + Math.round(fromX + (column - fromX) * ratio));
    }
    stroke.last = index;
    this.paintPixels(indices);
  }

  endStroke(event: TouchEvent): void {
    if (!this.stroke) return;
    const touches = event.nativeEvent.changedTouches;
    if (touches && !touches.some(item => item.identifier === this.stroke?.id)) return;
    if (!touches && this.stroke.id !== undefined && event.nativeEvent.identifier !== this.stroke.id) return;
    this.moveStroke(event);
    this.stroke = null;
  }

  cancelStroke(): void { this.stroke = null; }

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

  private paintPixels(indices: number[]): void {
    const state = this.state();
    if (!state || !this.canDraw()) return;
    const pixels = [...state.pixels];
    let changed = false;
    for (const index of indices) {
      if (Number.isInteger(index) && index >= 0 && index < SIZE && pixels[index] !== this.ink()) {
        pixels[index] = this.ink();
        changed = true;
      }
    }
    if (!changed) return;
    this.commit({ ...state, pixels });
  }

  clearCanvas(): void {
    const state = this.state();
    if (!state || !this.canDraw() || state.pixels.every(pixel => !pixel)) return;
    this.commit({ ...state, pixels: Array(SIZE).fill('') });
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

  private commit(next: DrawingState): void {
    this.revision++;
    this.state.set({ ...next, version: next.version + 1 });
    this.syncNotice.set('');
    this.hasUnsaved.set(true);
    void this.flush();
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
      while (this.hasUnsaved() && !this.destroyed) {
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
      this.stroke = null;
      this.syncNotice.set(remote.phase === 'solved'
        ? 'Your partner guessed it! The round is complete.'
        : 'The game has moved on. Showing the latest round.');
    }
  }
}
