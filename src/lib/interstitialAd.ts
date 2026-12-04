import type { TierList } from '../store/types';
import { useTierStore } from '../store/useTierStore';
import type { AdsSdk } from './adsSdk';
import { track } from './analytics';
import { adsSdk, startAds } from './rewardedAd';

/**
 * The interstitial between two lists played in a row: once the player has answered two
 * lists today, the third one opens behind an ad, then every three lists (before the 6th,
 * the 9th…). It is loaded in advance (results, home), so the tap never waits for it: not
 * ready, the list simply opens.
 */
export const INTERSTITIAL_UNIT_ID = {
  // TODO: the "Interstitiel" ad unit created in AdMob (ca-app-pub-6928338731034491/…). Until then, no ad in release.
  release: null as string | null,
  // Google's iOS test unit: a development build must never request real ads.
  dev: 'ca-app-pub-3940256099942544/4411468910',
};

/** Answered lists after which the next one opens behind an ad: 2, then every 3 (5, 8…). */
const FIRST = 2;
const EVERY = 3;

const localDay = (at: Date) => `${at.getFullYear()}-${at.getMonth() + 1}-${at.getDate()}`;

/** Daily and public lists the player validated today (their own day). */
export function answeredToday(lists: TierList[], now = new Date()): number {
  const today = localDay(now);
  return lists.filter((l) => {
    const at = l.daily?.validatedAt ?? l.popular?.validatedAt;
    return at !== undefined && localDay(new Date(at)) === today;
  }).length;
}

/** Whether a new list opened after `answered` lists today goes behind an ad, none shown yet at that count. */
export function interstitialDue(answered: number, shownAt: number | null): boolean {
  return answered >= FIRST && (answered - FIRST) % EVERY === 0 && shownAt !== answered;
}

type Ad = ReturnType<AdsSdk['InterstitialAd']['createForAdRequest']>;

/** The day and count of the last ad shown: one ad per step, even if the player backs out of the list. */
let shown: { day: string; count: number } | null = null;
let loading = false;
let ready: { ad: Ad; loadedAt: number } | null = null;
let showing = false;

// A loaded interstitial stays valid an hour: past that, another one is loaded.
const MAX_AGE = 55 * 60_000;

function due(now = new Date()): boolean {
  const count = answeredToday(Object.values(useTierStore.getState().lists), now);
  return interstitialDue(count, shown?.day === localDay(now) ? shown.count : null);
}

function unitId(): string | null {
  return __DEV__ ? INTERSTITIAL_UNIT_ID.dev : INTERSTITIAL_UNIT_ID.release;
}

/** Consent known without asking (no form here: the rewarded ad's tap asks it). */
async function canRequestAds(ads: AdsSdk): Promise<boolean> {
  try {
    return (await ads.AdsConsent.requestInfoUpdate()).canRequestAds;
  } catch {
    try {
      return (await ads.AdsConsent.getConsentInfo()).canRequestAds;
    } catch {
      return false;
    }
  }
}

/** Loads the ad when the next list to open will need it. Called by the results and the home screen. */
export async function prepareInterstitial(): Promise<void> {
  const ads = adsSdk();
  const unit = unitId();
  if (!ads || !unit || loading || showing || !due()) return;
  if (ready && Date.now() - ready.loadedAt < MAX_AGE) return;
  ready?.ad.destroy();
  ready = null;
  loading = true;
  try {
    if (!(await canRequestAds(ads))) return;
    await startAds(ads);
    const ad = ads.InterstitialAd.createForAdRequest(unit, { requestNonPersonalizedAdsOnly: true });
    await new Promise<void>((resolve) => {
      const offLoaded = ad.addAdEventListener(ads.AdEventType.LOADED, () => {
        offLoaded();
        offError();
        ready = { ad, loadedAt: Date.now() };
        resolve();
      });
      const offError = ad.addAdEventListener(ads.AdEventType.ERROR, () => {
        offLoaded();
        offError();
        resolve();
      });
      ad.load();
    });
  } catch {
    // No ad this time: the list opens straight away.
  } finally {
    loading = false;
  }
}

/**
 * Opens a list the player hasn't answered yet (`go`): behind the interstitial when it's
 * due and loaded, directly otherwise. The list opens when the ad closes.
 */
export function openNewList(go: () => void): void {
  if (showing) return;
  const ads = adsSdk();
  const now = new Date();
  if (!ads || !ready || !due(now) || Date.now() - ready.loadedAt >= MAX_AGE) {
    go();
    return;
  }
  const { ad } = ready;
  ready = null;
  showing = true;
  shown = { day: localDay(now), count: answeredToday(Object.values(useTierStore.getState().lists), now) };
  let done = false;
  const end = () => {
    if (done) return;
    done = true;
    showing = false;
    ad.removeAllListeners();
    ad.destroy();
    go();
  };
  ad.addAdEventListener(ads.AdEventType.CLOSED, end);
  ad.addAdEventListener(ads.AdEventType.ERROR, end);
  track('interstitial_shown', { count: shown.count });
  ad.show().catch(end);
}

/** Tests only. */
export function resetInterstitial(): void {
  shown = null;
  loading = false;
  ready = null;
  showing = false;
}
