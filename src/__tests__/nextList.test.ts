import type { Template } from '../constants/presets';
import type { DailyList } from '../lib/api';
import { pickNext } from '../lib/nextList';
import type { TierList } from '../store/types';

const template = (key: string, cards = 12, extra: Partial<Template> = {}): Template => ({
  key,
  title: key,
  emoji: '⭐',
  items: Array.from({ length: cards }, (_, i) => `Card ${i}`),
  ...extra,
});
const daily: DailyList = { day: '2026-12-05', title: 'Jour', emoji: '📅', items: ['A', 'B'] };
const list = (extra: Partial<TierList>): TierList =>
  ({ id: Math.random().toString(), title: 'x', tiers: [], cards: {}, placement: {}, pool: [], openedAt: 0, ...extra }) as TierList;
const played = (key: string) => list({ popular: { key, validatedAt: 1 } as TierList['popular'] });

describe('the list offered after the results', () => {
  const fruits = played('fruits');

  it('is the daily list while it is not played', () => {
    expect(pickNext(fruits, [fruits], [template('food')], daily, null)).toEqual({ kind: 'daily', daily });
  });

  it('is not the daily list once validated, nor when it is the one just played', () => {
    const today = list({ daily: { day: daily.day, validatedAt: 1 } as TierList['daily'] });
    expect(pickNext(fruits, [fruits, today], [template('food')], daily, null)).toEqual({ kind: 'popular', template: template('food') });
    const justPlayed = list({ daily: { day: daily.day } as TierList['daily'] });
    expect(pickNext(justPlayed, [justPlayed], [template('food')], daily, null)?.kind).toBe('popular');
  });

  it('is a popular list not played yet, a quick one first', () => {
    const featured = [template('fruits'), template('animals', 25), template('food', 12), template('sports')];
    expect(pickNext(fruits, [fruits, played('food')], featured, null, null)).toEqual({ kind: 'popular', template: template('sports') });
    expect(pickNext(fruits, [fruits], [template('animals', 25)], null, null)).toEqual({ kind: 'popular', template: template('animals', 25) });
  });

  it('leaves out app lists and lists the region may not vote on', () => {
    const featured = [template('mobile-games', 12, { appStoreIds: [1] }), template('election', 12, { voteRegions: ['FR'] })];
    expect(pickNext(fruits, [fruits], featured, null, 'BE')).toBeNull();
    expect(pickNext(fruits, [fruits], featured, null, 'FR')).toEqual({ kind: 'popular', template: featured[1] });
  });
});
