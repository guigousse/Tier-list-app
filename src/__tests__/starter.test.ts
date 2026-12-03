import type { Template } from '../constants/presets';
import { chooseStarter, starterCandidates } from '../lib/starter';

const list = (key: string, extra: Partial<Template> = {}): Template => ({ key, title: key, emoji: '⭐', items: ['A', 'B'], ...extra });

describe('the first list of a new player', () => {
  it('is the popular list with the most votes on its current cards', () => {
    const lists = [list('food'), list('fruits'), list('games')];
    expect(chooseStarter(lists, [1, 4, 2])?.key).toBe('fruits');
  });

  it('keeps the most popular on a tie, without votes, or when the server does not answer', () => {
    const lists = [list('food'), list('fruits')];
    expect(chooseStarter(lists, [3, 3])?.key).toBe('food');
    expect(chooseStarter(lists, [0, 0])?.key).toBe('food');
    expect(chooseStarter(lists, [null, null])?.key).toBe('food');
    expect(chooseStarter(lists, [null, 2])?.key).toBe('fruits');
  });

  it('is nothing when there is no list at all', () => {
    expect(chooseStarter([], [])).toBeUndefined();
  });

  it('comes from the most popular templates the player may vote on, not past daily or app lists', () => {
    const featured = [
      list('daily-2026-11-01', { day: '2026-11-01' }),
      list('election', { voteRegions: ['FR'] }),
      list('mobile-games', { appStoreIds: [1, 2] }),
      list('ranked', { ranks: [0, -1] }),
      ...['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((k) => list(k)),
    ];
    expect(starterCandidates(featured, 'GR').map((t) => t.key)).toEqual(['a', 'b', 'c', 'd', 'e', 'f']);
    expect(starterCandidates(featured, 'FR').map((t) => t.key)).toEqual(['election', 'a', 'b', 'c', 'd', 'e']);
  });
});
