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

  it('starts with a short list when there is one, wherever it is in the popularity order', () => {
    const long = (key: string) => list(key, { items: Array.from({ length: 24 }, (_, i) => `Card ${i}`) });
    const short = list('fast-food', { items: Array.from({ length: 10 }, (_, i) => `Card ${i}`) });
    const featured = [...['a', 'b', 'c', 'd', 'e', 'f', 'g'].map(long), short];
    expect(starterCandidates(featured, null).map((t) => t.key)).toEqual(['fast-food']);
    expect(starterCandidates(featured.slice(0, 7), null).map((t) => t.key)).toEqual(['a', 'b', 'c', 'd', 'e', 'f']);
  });
});
