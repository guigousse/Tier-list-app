import type { Template } from '../constants/presets';
import { popularVoteKey } from '../store/useTierStore';
import { fetchListResults } from './api';
import { canVote } from './i18n/regions';

/** Popular lists asked for their votes: the most popular ones only, one request each. */
const CANDIDATES = 6;
/** Cards of a first list, at most: ranked in well under a minute. */
const MAX_CARDS = 10;
/** The first launch never waits longer than this for the answers. */
const TIMEOUT_MS = 2500;

/**
 * The list a new player ranks first: among `candidates` (most popular first), the one with
 * the most votes on its current cards, so the results right after show other players'
 * rankings. Ties, and no votes at all, keep the most popular.
 */
export function chooseStarter(candidates: Template[], votes: (number | null)[]): Template | undefined {
  let best = 0;
  votes.forEach((v, i) => {
    if ((v ?? 0) > (votes[best] ?? 0)) best = i;
  });
  return candidates[best];
}

/**
 * Lists a new player can start with: templates the player's region may vote on, without
 * past daily lists (their votes are kept apart) nor app lists (their cards wait for App
 * Store icons, and some start already ranked). Short ones only, a first game being quick,
 * while there are any.
 */
export function starterCandidates(featured: Template[], region: string | null): Template[] {
  const playable = featured.filter((t) => !t.day && !t.appStoreIds && !t.ranks && canVote(t, region));
  const short = playable.filter((t) => t.items.length <= MAX_CARDS);
  return (short.length ? short : playable).slice(0, CANDIDATES);
}

const votesOf = (t: Template) =>
  Promise.race([
    fetchListResults(popularVoteKey(t)).then((r) => r.votes ?? 0),
    new Promise<null>((resolve) => setTimeout(() => resolve(null), TIMEOUT_MS)),
  ]).catch(() => null);

/** Asks the server for each candidate's votes, then picks (offline: the most popular). */
export async function pickStarter(featured: Template[], region: string | null): Promise<Template | undefined> {
  const candidates = starterCandidates(featured, region);
  return chooseStarter(candidates, await Promise.all(candidates.map(votesOf)));
}
