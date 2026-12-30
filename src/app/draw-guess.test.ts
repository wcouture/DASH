import { HttpClient } from '@angular/common/http';
import { fireEvent, render, screen, userEvent } from '@ng-native/testing';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DrawGuessComponent } from './draw-guess';
import { GameService } from '../services/GameService';
import { PollingService } from '../services/PollingService';

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: { getItem: vi.fn() },
}));

const drawing = () => ({
  version: 1, round: 1, drawer: 1 as const, phase: 'drawing' as const,
  word: 'apple', pixels: Array(144).fill(''),
});
const run = (gameState: string) => ({ gameRunId: 1, gameId: 3, coupleId: 7, isActive: true, gameState });
const refresh = (component: DrawGuessComponent) =>
  (component as unknown as { refresh(): Promise<void> }).refresh();
const settle = async () => { for (let i = 0; i < 10; i++) await Promise.resolve(); };

describe('DrawGuessComponent', () => {
  let games: GameService;
  let http: HttpClient;
  let shared: string;

  beforeEach(() => {
    shared = '{}';
    games = {
      getGameRun: vi.fn(async () => run(shared)),
      updateGameState: vi.fn(async (_couple: number, _game: number, state: string, expected?: string) => {
        if (expected !== shared) throw { status: 409 };
        shared = state;
      }),
    } as unknown as GameService;
    http = { get: vi.fn(() => of({ coupleId: 7, user1Id: 1, user2Id: 2 })) } as unknown as HttpClient;
    vi.mocked(AsyncStorage.getItem).mockResolvedValue('1');
  });

  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

  function component() {
    const result = new DrawGuessComponent(games, http, new PollingService());
    result.coupleId = 7;
    result.gameId = 3;
    return result;
  }

  it('plays a round, synchronizes drawing and alternates roles', async () => {
    const drawer = component();
    await refresh(drawer);
    drawer.startRound();
    await settle();
    const word = drawer.state()!.word;
    drawer.paint(0);
    drawer.ink.set('rose');
    drawer.paint(13);
    await settle();

    vi.mocked(AsyncStorage.getItem).mockResolvedValue('2');
    const guesser = component();
    await refresh(guesser);
    expect(guesser.state()?.pixels.slice(0, 14)).toEqual(['indigo', ...Array(12).fill(''), 'rose']);
    guesser.paint(1);
    expect(guesser.state()?.pixels[1]).toBe('');
    guesser.guess.set('wrong');
    guesser.submitGuess();
    expect(guesser.guessMessage()).toContain('Not quite');
    guesser.guess.set(`  ${word.toUpperCase()} `);
    guesser.submitGuess();
    await settle();
    await refresh(drawer);
    expect(drawer.state()?.phase).toBe('solved');
    guesser.nextRound();
    await settle();
    await refresh(drawer);
    expect(drawer.state()).toMatchObject({ round: 2, drawer: 2, phase: 'setup', word: '' });
    expect(drawer.state()?.pixels.every(pixel => !pixel)).toBe(true);
    expect(guesser.isDrawer()).toBe(true);
  });

  it('hides the prompt from the guesser and allows canvas presses by the drawer', async () => {
    shared = JSON.stringify(drawing());
    vi.mocked(AsyncStorage.getItem).mockResolvedValue('2');
    const rendered = await render(DrawGuessComponent, {
      componentProperties: { coupleId: 7, gameId: 3 },
      providers: [{ provide: GameService, useValue: games }, { provide: HttpClient, useValue: http }],
    });
    expect(await screen.findByText('What do you see?')).toBeTruthy();
    expect(screen.queryByText('Draw this: apple')).toBeNull();
    expect(screen.queryByText('apple')).toBeNull();
    rendered.unmount();

    vi.mocked(AsyncStorage.getItem).mockResolvedValue('1');
    await render(DrawGuessComponent, {
      componentProperties: { coupleId: 7, gameId: 3 },
      providers: [{ provide: GameService, useValue: games }, { provide: HttpClient, useValue: http }],
    });
    expect(await screen.findByText('Draw this: apple')).toBeTruthy();
    await userEvent.setup().press(screen.getByRole('button', { name: 'Canvas row 1, column 1, blank' }));
    await settle();
    expect(JSON.parse(shared).pixels[0]).toBe('indigo');
  });

  it('coalesces rapid strokes and ignores an older in-flight poll', async () => {
    shared = JSON.stringify(drawing());
    const drawer = component();
    await refresh(drawer);
    let finishRead!: (value: ReturnType<typeof run>) => void;
    vi.mocked(games.getGameRun).mockReturnValueOnce(new Promise(resolve => { finishRead = resolve; }));
    const pendingRead = refresh(drawer);
    let finishWrite!: () => void;
    const write = vi.mocked(games.updateGameState).getMockImplementation()!;
    vi.mocked(games.updateGameState).mockImplementationOnce(async (...args) => {
      await new Promise<void>(resolve => { finishWrite = resolve; });
      await write(...args);
    });
    drawer.paint(0);
    drawer.paint(1);
    expect(games.updateGameState).toHaveBeenCalledTimes(1);
    finishWrite();
    await settle();
    finishRead(run(JSON.stringify(drawing())));
    await pendingRead;
    expect(drawer.state()?.pixels.slice(0, 2)).toEqual(['indigo', 'indigo']);
    expect(JSON.parse(shared).pixels.slice(0, 2)).toEqual(['indigo', 'indigo']);
    expect(games.updateGameState).toHaveBeenCalledTimes(2);
    expect(vi.mocked(games.updateGameState).mock.calls[1][3])
      .toBe(vi.mocked(games.updateGameState).mock.calls[0][2]);
  });

  it('pauses scrolling in draw mode and paints an interpolated drag, retaining tap fallback', async () => {
    shared = JSON.stringify(drawing());
    await render(DrawGuessComponent, {
      componentProperties: { coupleId: 7, gameId: 3 },
      providers: [{ provide: GameService, useValue: games }, { provide: HttpClient, useValue: http }],
    });
    expect(await screen.findByText('Draw this: apple')).toBeTruthy();
    expect(screen.getByTestId('game-scroll').props['scrollEnabled']).toBe(true);
    await userEvent.setup().press(screen.getByRole('button', { name: 'Enable drag drawing' }));
    expect(screen.getByText('✦  Draw mode on · scrolling paused')).toBeTruthy();
    expect(screen.getByTestId('game-scroll').props['scrollEnabled']).toBe(false);
    await fireEvent.layout(screen.getByTestId('drawing-canvas'), { width: 120, height: 120 });
    const cell = screen.getByRole('button', { name: 'Canvas row 1, column 1, blank' });
    await fireEvent(cell, 'touchStart', { pageX: 105, pageY: 205, locationX: 5, locationY: 5, identifier: 1 });
    await fireEvent(cell, 'touchMove', { pageX: 145, pageY: 245, identifier: 1 });
    await fireEvent(cell, 'touchEnd', { pageX: 145, pageY: 245, identifier: 1 });
    await settle();
    const pixels = JSON.parse(shared).pixels;
    expect([0, 13, 26, 39, 52].map(index => pixels[index])).toEqual(Array(5).fill('indigo'));
    await userEvent.setup().press(screen.getByRole('button', { name: 'Enable scrolling' }));
    expect(screen.getByTestId('game-scroll').props['scrollEnabled']).toBe(true);
    await userEvent.setup().press(screen.getByRole('button', { name: 'Canvas row 1, column 2, blank' }));
    await settle();
    expect(JSON.parse(shared).pixels[1]).toBe('indigo');
  });

  it('retains a correct guess when a drawing is saved first', async () => {
    shared = JSON.stringify(drawing());
    const drawer = component();
    await refresh(drawer);
    vi.mocked(AsyncStorage.getItem).mockResolvedValue('2');
    const guesser = component();
    await refresh(guesser);
    const original = shared;
    const write = vi.mocked(games.updateGameState).getMockImplementation()!;
    let release!: () => void;
    vi.mocked(games.updateGameState).mockImplementationOnce(async (...args) => {
      await new Promise<void>(resolve => { release = resolve; });
      await write(...args);
    });
    guesser.guess.set('apple');
    guesser.submitGuess();
    drawer.paint(0);
    await settle();
    expect(JSON.parse(shared).pixels[0]).toBe('indigo');
    release();
    await settle();
    expect(JSON.parse(shared)).toMatchObject({ phase: 'solved' });
    expect(JSON.parse(shared).pixels[0]).toBe('indigo');
    expect(guesser.hasUnsaved()).toBe(false);
    expect(vi.mocked(games.updateGameState).mock.calls[0][3]).toBe(original);
  });

  it('discards stale strokes when a guess or next round is saved first', async () => {
    shared = JSON.stringify(drawing());
    const drawer = component();
    await refresh(drawer);
    vi.mocked(AsyncStorage.getItem).mockResolvedValue('2');
    const guesser = component();
    await refresh(guesser);
    const write = vi.mocked(games.updateGameState).getMockImplementation()!;
    let release!: () => void;
    vi.mocked(games.updateGameState).mockImplementationOnce(async (...args) => {
      await new Promise<void>(resolve => { release = resolve; });
      await write(...args);
    });
    drawer.paint(0);
    guesser.guess.set('apple');
    guesser.submitGuess();
    await settle();
    guesser.nextRound();
    await settle();
    release();
    await settle();
    expect(JSON.parse(shared)).toMatchObject({ round: 2, phase: 'setup', drawer: 2 });
    expect(drawer.state()).toMatchObject({ round: 2, phase: 'setup', drawer: 2 });
    expect(drawer.hasUnsaved()).toBe(false);
    expect(drawer.syncNotice()).toContain('moved on');
  });

  it('adopts a solved round rather than replaying pending strokes', async () => {
    shared = JSON.stringify(drawing());
    const drawer = component();
    await refresh(drawer);
    const solved = { ...drawing(), version: 2, phase: 'solved' };
    shared = JSON.stringify(solved);
    drawer.paint(0);
    await settle();
    expect(drawer.state()).toEqual(solved);
    expect(JSON.parse(shared)).toEqual(solved);
    expect(drawer.hasUnsaved()).toBe(false);
    expect(drawer.syncNotice()).toContain('partner guessed');
  });

  it('rebases local strokes on a concurrent drawing without losing either', async () => {
    const original = drawing();
    original.pixels[0] = 'gold';
    shared = JSON.stringify(original);
    const drawer = component();
    await refresh(drawer);
    const remote = { ...original, version: 2, pixels: [...original.pixels] };
    remote.pixels[5] = 'rose';
    shared = JSON.stringify(remote);
    drawer.ink.set('');
    drawer.paint(0);
    drawer.ink.set('teal');
    drawer.paint(1);
    await settle();
    const result = JSON.parse(shared);
    expect(result.pixels[0]).toBe('');
    expect(result.pixels[1]).toBe('teal');
    expect(result.pixels[5]).toBe('rose');
    expect(drawer.hasUnsaved()).toBe(false);
  });

  it('retains a pending guess if conflict recovery is offline, then reconciles on retry', async () => {
    shared = JSON.stringify(drawing());
    vi.mocked(AsyncStorage.getItem).mockResolvedValue('2');
    const guesser = component();
    await refresh(guesser);
    const newer = drawing();
    newer.version = 2;
    newer.pixels[4] = 'rose';
    shared = JSON.stringify(newer);
    vi.mocked(games.getGameRun).mockRejectedValueOnce(new Error('offline'));
    guesser.guess.set('apple');
    guesser.submitGuess();
    await settle();
    expect(guesser.hasUnsaved()).toBe(true);
    expect(guesser.error()).toContain('not been saved');
    guesser.retrySave();
    await settle();
    expect(guesser.hasUnsaved()).toBe(false);
    expect(JSON.parse(shared).phase).toBe('solved');
    expect(JSON.parse(shared).pixels[4]).toBe('rose');
  });

  it('ignores other fingers, stops after cancellation, and does not bridge an outside excursion', async () => {
    shared = JSON.stringify(drawing());
    await render(DrawGuessComponent, {
      componentProperties: { coupleId: 7, gameId: 3 },
      providers: [{ provide: GameService, useValue: games }, { provide: HttpClient, useValue: http }],
    });
    await screen.findByText('Draw this: apple');
    await userEvent.setup().press(screen.getByRole('button', { name: 'Enable drag drawing' }));
    await fireEvent.layout(screen.getByTestId('drawing-canvas'), { width: 120, height: 120 });
    const cell = screen.getByRole('button', { name: 'Canvas row 1, column 1, blank' });
    await fireEvent(cell, 'touchStart', { pageX: 5, pageY: 5, locationX: 5, locationY: 5, identifier: 1 });
    await fireEvent(cell, 'touchMove', { pageX: 55, pageY: 5, identifier: 2 });
    await fireEvent(cell, 'touchMove', { pageX: 140, pageY: 5, identifier: 1 });
    await fireEvent(cell, 'touchMove', { pageX: 55, pageY: 5, identifier: 1 });
    await fireEvent(cell, 'touchCancel', { identifier: 1 });
    await fireEvent(cell, 'touchMove', { pageX: 75, pageY: 5, identifier: 1 });
    await settle();
    expect(JSON.parse(shared).pixels.slice(0, 8)).toEqual(['indigo', '', '', '', '', 'indigo', '', '']);
  });

  it('keeps unsaved changes for retry and blocks polling from replacing them', async () => {
    shared = JSON.stringify(drawing());
    const drawer = component();
    await refresh(drawer);
    vi.mocked(games.updateGameState).mockRejectedValueOnce(new Error('offline'));
    drawer.paint(0);
    await settle();
    expect(drawer.hasUnsaved()).toBe(true);
    expect(drawer.error()).toContain('not been saved');
    await refresh(drawer);
    expect(drawer.state()?.pixels[0]).toBe('indigo');
    drawer.retrySave();
    await settle();
    expect(drawer.hasUnsaved()).toBe(false);
    expect(drawer.error()).toBe('');
    expect(JSON.parse(shared).pixels[0]).toBe('indigo');
  });

  it('supports erasing and clearing the canvas', async () => {
    shared = JSON.stringify(drawing());
    const drawer = component();
    await refresh(drawer);
    drawer.paint(0);
    drawer.paint(1);
    await settle();
    drawer.ink.set('');
    drawer.paint(0);
    await settle();
    expect(drawer.state()?.pixels.slice(0, 2)).toEqual(['', 'indigo']);
    drawer.clearCanvas();
    await settle();
    expect(JSON.parse(shared).pixels.every((pixel: string) => !pixel)).toBe(true);
  });

  it('does not apply an in-flight response after destruction', async () => {
    const player = component();
    let finishRead!: (value: ReturnType<typeof run>) => void;
    vi.mocked(games.getGameRun).mockReturnValueOnce(new Promise(resolve => { finishRead = resolve; }));
    const pending = refresh(player);
    await settle();
    player.ngOnDestroy();
    finishRead(run(JSON.stringify(drawing())));
    await pending;
    expect(player.state()).toBeNull();
  });

  it('retries failed initialization and stops polling after destruction', async () => {
    vi.useFakeTimers();
    vi.mocked(games.getGameRun).mockRejectedValueOnce(new Error('offline'));
    const player = component();
    player.ngOnInit();
    await vi.advanceTimersByTimeAsync(0);
    expect(player.error()).toBe('offline');
    await vi.advanceTimersByTimeAsync(334);
    expect(player.state()?.phase).toBe('setup');
    expect(player.error()).toBe('');
    player.ngOnDestroy();
    await vi.advanceTimersByTimeAsync(1000);
    expect(games.getGameRun).toHaveBeenCalledTimes(2);
  });

  it('rejects invalid game data and users outside the couple', async () => {
    const player = component();
    vi.mocked(AsyncStorage.getItem).mockResolvedValue('9');
    await refresh(player);
    expect(player.state()).toBeNull();
    expect(player.error()).toContain('not a player');
    vi.mocked(AsyncStorage.getItem).mockResolvedValue('1');
    shared = '{"pixels":[]}';
    await refresh(player);
    expect(player.state()).toBeNull();
    expect(player.error()).toContain('Could not read');
  });
});
