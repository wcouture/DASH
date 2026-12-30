import { HttpClient } from '@angular/common/http';
import { render, screen, userEvent } from '@ng-native/testing';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BattleshipComponent } from './battleship';
import { GameService } from '../services/GameService';
import { PollingService } from '../services/PollingService';

vi.mock('@react-native-async-storage/async-storage', () => ({ default: { getItem: vi.fn() } }));

describe('BattleshipComponent', () => {
  let game: GameService;
  let http: HttpClient;
  let json: string;
  const run = (state: string) => ({ gameRunId: 1, gameId: 3, coupleId: 7, isActive: true, gameState: state });
  const component = () => {
    const result = new BattleshipComponent(game, http, new PollingService());
    result.coupleId = 7;
    result.gameId = 3;
    return result;
  };
  const loadAs = async (c: BattleshipComponent, id: string) => {
    vi.mocked(AsyncStorage.getItem).mockResolvedValue(id);
    await c.refresh();
  };
  const deploy = (c: BattleshipComponent) => {
    c.shuffleFleet();
    return c.deploy();
  };

  beforeEach(() => {
    json = '{}';
    game = {
      getGameRun: vi.fn(async () => run(json)),
      updateGameState: vi.fn(async (_couple: number, _game: number, state: string, expected?: string) => {
        if (expected !== json) throw { status: 409 };
        json = state;
      }),
    } as unknown as GameService;
    http = { get: vi.fn().mockReturnValue(of({ coupleId: 7, user1Id: 1, user2Id: 2 })) } as unknown as HttpClient;
  });
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

  it('plays a synchronized match, prevents invalid moves, and resets for both players', async () => {
    const one = component(), two = component();
    await loadAs(one, '1');
    await loadAs(two, '2');
    expect(one.player()).toBe(1);
    expect(two.player()).toBe(2);
    expect(two.canDeploy()).toBe(false);
    await deploy(two);
    expect(game.updateGameState).not.toHaveBeenCalled();
    expect(one.stageLabel()).toBe('01 / FLEET SETUP');
    await one.deploy();
    expect(game.updateGameState).not.toHaveBeenCalled();
    one.shuffleFleet();
    const preview = one.draftFleet();
    expect(preview).not.toBeNull();
    expect(one.stageLabel()).toBe('02 / CONFIRM YOUR FLEET');
    expect(game.updateGameState).not.toHaveBeenCalled();
    expect(one.canFire(0)).toBe(false);
    await one.deploy();
    expect(one.myFleet()).toEqual(preview);
    expect(one.stageLabel()).toBe('02 / FLEET LOCKED');
    expect(one.myFleet()?.ships.map(ship => ship.length)).toEqual([5, 4, 3, 3, 2]);
    expect(new Set(one.myFleet()!.ships.flat()).size).toBe(17);
    await two.refresh();
    await deploy(two);
    await one.refresh();
    expect(one.stageLabel()).toBe('03 / BATTLE');
    expect(one.statusDetail()).toContain('first shot');
    expect(one.canFire(0)).toBe(true);
    expect(two.canFire(0)).toBe(false);

    const target = two.myFleet()!;
    const shipCells = target.ships.flat();
    const miss = Array.from({ length: 100 }, (_, i) => i).find(i => !shipCells.includes(i))!;
    await one.fire(miss);
    expect(one.isMiss(one.opponentFleet()!, miss)).toBe(true);
    expect(one.canFire(miss)).toBe(false);
    await two.refresh();
    expect(two.isMiss(two.myFleet()!, miss)).toBe(true);
    const oneMiss = Array.from({ length: 100 }, (_, i) => i).find(i => !one.myFleet()!.ships.flat().includes(i))!;
    await two.fire(oneMiss);
    await one.refresh();

    for (const cell of shipCells) {
      await one.fire(cell);
      if (cell !== shipCells[shipCells.length - 1]) {
        await two.refresh();
        const available = Array.from({ length: 100 }, (_, i) => i).find(i => !two.opponentFleet()!.shots.includes(i) && !two.hasShip(two.opponentFleet()!, i))!;
        await two.fire(available);
        await one.refresh();
      }
    }
    expect(one.gameState()?.winner).toBe(1);
    expect(one.isHit(one.opponentFleet()!, shipCells[0])).toBe(true);
    expect(one.canFire(99)).toBe(false);
    await two.refresh();
    await two.reset();
    expect(two.gameState()?.winner).toBe(1);
    await one.reset();
    await two.refresh();
    expect(two.gameState()?.fleets).toEqual([null, null]);
    expect(two.gameState()?.winner).toBeNull();
    expect(two.gameState()?.turn).toBe(1);
  });

  it('never reveals an unshot enemy ship in target labels', async () => {
    const one = component(), two = component();
    await loadAs(one, '1');
    await loadAs(two, '2');
    await deploy(one);
    await two.refresh();
    await deploy(two);
    await one.refresh();
    const occupied = two.myFleet()!.ships[0][0];
    expect(one.targetLabel(occupied)).toContain('unknown');
    expect(one.targetLabel(occupied)).not.toContain('ship');
    await one.fire(occupied);
    expect(one.targetLabel(occupied)).toContain('hit');
  });

  it('shows a defeat popup to the losing player without offering a rematch action', async () => {
    const one = component(), two = component();
    await loadAs(one, '1');
    await deploy(one);
    await loadAs(two, '2');
    await deploy(two);
    const state = two.gameState()!;
    const defeated = two.myFleet()!;
    json = JSON.stringify({
      ...state,
      fleets: [state.fleets[0], { ...defeated, shots: defeated.ships.flat() }],
      winner: 1,
      revision: state.revision + 1,
    });
    await render(BattleshipComponent, {
      componentProperties: { coupleId: 7, gameId: 3 },
      providers: [{ provide: GameService, useValue: game }, { provide: HttpClient, useValue: http }],
    });
    expect(await screen.findByRole('header', { name: 'Fleet lost' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Start a rematch' })).toBeNull();
    await userEvent.setup().press(screen.getByRole('button', { name: 'Review board' }));
    expect(screen.queryByRole('header', { name: 'Fleet lost' })).toBeNull();
    expect(screen.getByText('Your waters')).toBeTruthy();
  });

  it('ignores polling responses started before a write and older later snapshots', async () => {
    const c = component();
    await loadAs(c, '1');
    let resolve!: (value: ReturnType<typeof run>) => void;
    vi.mocked(game.getGameRun).mockReturnValueOnce(new Promise(r => { resolve = r; }));
    const pending = c.refresh();
    await deploy(c);
    resolve(run('{}'));
    await pending;
    expect(c.myFleet()).not.toBeNull();
    vi.mocked(game.getGameRun).mockResolvedValueOnce(run('{}'));
    await c.refresh();
    expect(c.myFleet()).not.toBeNull();
  });

  it('uses the exact observed and saved JSON as the compare-and-swap precondition', async () => {
    json = ' {  } ';
    const one = component(), two = component();
    await loadAs(one, '1');
    await deploy(one);
    expect(game.updateGameState).toHaveBeenLastCalledWith(7, 3, expect.any(String), ' {  } ');
    const firstSave = json;
    await loadAs(two, '2');
    await deploy(two);
    expect(game.updateGameState).toHaveBeenLastCalledWith(7, 3, expect.any(String), firstSave);
    await one.refresh();
    const beforeShot = json;
    await one.fire(0);
    expect(game.updateGameState).toHaveBeenLastCalledWith(7, 3, expect.any(String), beforeShot);
  });

  it('reconciles a conflict without overwriting another device and keeps the message visible', async () => {
    const first = component(), stale = component();
    await loadAs(first, '1');
    await loadAs(stale, '1');
    await deploy(first);
    const winnerJson = json;
    await deploy(stale);
    expect(game.updateGameState).toHaveBeenLastCalledWith(7, 3, expect.any(String), '{}');
    expect(json).toBe(winnerJson);
    expect(stale.gameState()).toEqual(first.gameState());
    expect(stale.error()).toBeNull();
    expect(stale.conflictNotice()).toContain('not saved');
    await stale.refresh();
    expect(stale.conflictNotice()).toContain('not saved');
    expect(stale.canDeploy()).toBe(false);
  });

  it('does not overwrite either player’s shots when a stale device fires', async () => {
    const first = component(), partner = component(), stale = component();
    await loadAs(first, '1');
    await loadAs(partner, '2');
    await deploy(first);
    await partner.refresh();
    await deploy(partner);
    await first.refresh();
    await loadAs(stale, '1');
    await first.fire(0);
    await partner.refresh();
    await partner.fire(1);
    const latest = json;
    await stale.fire(2);
    expect(json).toBe(latest);
    expect(stale.opponentFleet()?.shots).toEqual([0]);
    expect(stale.myFleet()?.shots).toEqual([1]);
    expect(stale.canFire(2)).toBe(true);
    expect(stale.conflictNotice()).toContain('not saved');
    await stale.fire(2);
    expect(stale.opponentFleet()?.shots).toEqual([0, 2]);
  });

  it('blocks actions if conflict reconciliation fails and adopts the authoritative state on retry', async () => {
    const first = component(), stale = component();
    await loadAs(first, '1');
    await loadAs(stale, '1');
    await deploy(first);
    vi.mocked(game.getGameRun).mockRejectedValueOnce(new Error('offline'));
    await deploy(stale);
    expect(stale.conflictNotice()).toContain('not saved');
    expect(stale.error()).toContain('Could not load');
    expect(stale.canDeploy()).toBe(false);
    await stale.refresh();
    expect(stale.error()).toBeNull();
    expect(stale.gameState()).toEqual(first.gameState());
  });

  it('keeps controls blocked while a conflict refresh is pending', async () => {
    const first = component(), stale = component();
    await loadAs(first, '1');
    await loadAs(stale, '1');
    await deploy(first);
    let resolve!: (value: ReturnType<typeof run>) => void;
    vi.mocked(game.getGameRun).mockReturnValueOnce(new Promise(r => { resolve = r; }));
    const pending = deploy(stale);
    await vi.waitFor(() => expect(stale.error()).toContain('Refreshing'));
    expect(stale.canDeploy()).toBe(false);
    resolve(run(json));
    await pending;
    expect(stale.error()).toBeNull();
    expect(stale.gameState()).toEqual(first.gameState());
  });

  it('reconciles a conflict even when the authoritative game has an older revision', async () => {
    const c = component();
    await loadAs(c, '1');
    await deploy(c);
    expect(c.gameState()?.revision).toBe(1);
    const state = c.gameState()!;
    const finished = { ...state, fleets: [state.fleets[0], state.fleets[0]], winner: 1 as const };
    json = JSON.stringify(finished);
    await c.refresh();
    json = ' { } ';
    await c.reset();
    expect(c.conflictNotice()).toContain('not saved');
    expect(c.gameState()?.revision).toBe(0);
    expect(c.gameState()?.fleets).toEqual([null, null]);
    await deploy(c);
    expect(game.updateGameState).toHaveBeenLastCalledWith(7, 3, expect.any(String), ' { } ');
  });

  it('keeps state on failed writes, reports errors, and retries failed loading', async () => {
    const c = component();
    vi.mocked(AsyncStorage.getItem).mockResolvedValue('1');
    vi.mocked(game.getGameRun).mockRejectedValueOnce(new Error('offline'));
    await c.refresh();
    expect(c.error()).toContain('Could not load');
    await c.refresh();
    expect(c.error()).toBeNull();
    vi.mocked(game.updateGameState).mockRejectedValueOnce(new Error('offline'));
    await deploy(c);
    expect(c.myFleet()).toBeNull();
    expect(c.error()).toContain('Could not confirm');
    expect(c.canDeploy()).toBe(false);
    await c.refresh();
    await deploy(c);
    expect(c.myFleet()).not.toBeNull();
    expect(c.error()).toBeNull();
  });

  it('reconciles an unconfirmed write before allowing another action', async () => {
    const c = component();
    await loadAs(c, '1');
    vi.mocked(game.updateGameState).mockImplementationOnce(async (_couple, _game, state) => {
      json = state;
      throw new Error('response lost');
    });
    await deploy(c);
    expect(c.myFleet()).toBeNull();
    expect(c.canDeploy()).toBe(false);
    await c.refresh();
    expect(c.myFleet()).not.toBeNull();
    expect(c.canDeploy()).toBe(false);
  });

  it('rejects invalid game data and unauthorized couple identities', async () => {
    const c = component();
    json = '{"kind":"battleship","revision":1,"fleets":[null,null],"turn":3,"winner":null}';
    await loadAs(c, '1');
    expect(c.gameState()).toBeNull();
    expect(c.error()).toContain('invalid');
    const stranger = component();
    await loadAs(stranger, '9');
    expect(stranger.player()).toBeNull();
    expect(stranger.error()).toContain('not a player');
    const wrongCouple = component();
    wrongCouple.coupleId = 8;
    await loadAs(wrongCouple, '1');
    expect(wrongCouple.error()).toContain('different couple');
  });

  it('unsubscribes on destroy and ignores in-flight refreshes', async () => {
    vi.useFakeTimers();
    vi.mocked(AsyncStorage.getItem).mockResolvedValue('1');
    let resolve!: (value: ReturnType<typeof run>) => void;
    vi.mocked(game.getGameRun).mockReturnValueOnce(new Promise(r => { resolve = r; }));
    const c = component();
    c.ngOnInit();
    await vi.advanceTimersByTimeAsync(0);
    c.ngOnDestroy();
    resolve(run('{}'));
    await vi.advanceTimersByTimeAsync(1000);
    expect(c.gameState()).toBeNull();
    expect(game.getGameRun).toHaveBeenCalledTimes(1);
  });
});
