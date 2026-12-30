import { measure, render, screen } from '@ng-native/testing/device';
import { Subscription } from 'rxjs';
import { expect, it } from 'vitest';
import { PollingService } from '../services/PollingService';
import { BattleshipComponent } from './battleship';

it('keeps both battle grids above the fold at iPhone 14 Pro and 16 viewport sizes', async () => {
  const game = await render(BattleshipComponent, {
    providers: [{ provide: PollingService, useValue: { watch: () => new Subscription() } }],
  });
  const fleet = { ships: [[0, 1, 2, 3, 4], [10, 11, 12, 13], [20, 21, 22], [30, 31, 32], [40, 41]], shots: [] };
  game.instance.player.set(1);
  game.instance.gameState.set({ kind: 'battleship', revision: 2, fleets: [fleet, fleet], turn: 1, winner: null });
  await game.settle();

  const viewport = measure(screen.getByTestId('battleship-scroll'));
  const attack = measure(screen.getByTestId('battleship-attack-board'));
  const defense = measure(screen.getByTestId('battleship-own-board'));
  expect(viewport).not.toBeNull();
  expect(attack).not.toBeNull();
  expect(defense).not.toBeNull();
  if (!viewport || !attack || !defense) throw new Error('Could not measure the Battleship layout');

  expect(attack.width).toBeGreaterThan(defense.width);
  expect(attack.y + attack.height).toBeLessThan(defense.y);
  if (viewport.width >= 390 && viewport.height >= 697) {
    expect(attack.y).toBeGreaterThanOrEqual(viewport.y);
    expect(defense.y + defense.height).toBeLessThanOrEqual(viewport.y + viewport.height);
  }
});
