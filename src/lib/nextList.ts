import { useMemo } from 'react';

import type { Template } from '../constants/presets';
import type { DailyList } from './api';
import { canVote } from './i18n/regions';
import { useRegion } from './i18n/useT';
import { useCatalog, useFeaturedTemplates } from '../store/useCatalog';
import type { TierList } from '../store/types';
import { useTierStore } from '../store/useTierStore';

/** Cards of a list quick enough to chain right after another. */
const QUICK = 12;

export type NextList = { kind: 'daily'; daily: DailyList } | { kind: 'popular'; template: Template };

/**
 * The list offered at the end of the results, to play the next one at once: today's daily
 * list while it isn't validated, then the most popular list never validated, the quick ones
 * (12 cards at most) first. Nothing when everything has been played.
 */
export function pickNext(
  current: TierList,
  lists: TierList[],
  featured: Template[],
  daily: DailyList | null,
  region: string | null,
): NextList | null {
  const playedDaily = (day: string) => lists.some((l) => l.daily?.day === day && l.daily.validatedAt);
  if (daily && current.daily?.day !== daily.day && !playedDaily(daily.day)) return { kind: 'daily', daily };
  const played = new Set(lists.filter((l) => l.popular?.validatedAt).map((l) => l.popular!.key));
  const open = featured.filter(
    (t) => t.key !== current.popular?.key && !played.has(t.key) && !t.appStoreIds && canVote(t, region) && !(t.day && playedDaily(t.day)),
  );
  const template = open.find((t) => t.items.length <= QUICK) ?? open[0];
  return template ? { kind: 'popular', template } : null;
}

export function useNextList(current: TierList | undefined): NextList | null {
  const lists = useTierStore((s) => s.lists);
  const featured = useFeaturedTemplates();
  const daily = useCatalog((s) => s.daily);
  const region = useRegion();
  return useMemo(
    () => (current ? pickNext(current, Object.values(lists), featured, daily, region) : null),
    [current, lists, featured, daily, region],
  );
}
