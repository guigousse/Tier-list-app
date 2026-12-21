import * as ads from 'react-native-google-mobile-ads';

import { answeredToday, INTERSTITIAL_UNIT_ID, interstitialDue, openNewList, prepareInterstitial, resetInterstitial } from '../lib/interstitialAd';
import type { TierList } from '../store/types';
import { useTierStore } from '../store/useTierStore';

type MockListener = () => void;
let mockFill = true;
const mockShown: number[] = [];
jest.mock('react-native-google-mobile-ads', () => {
  const initialize = jest.fn(async () => []);
  class FakeAd {
    listeners = new Map<string, MockListener>();
    addAdEventListener(type: string, fn: MockListener) {
      this.listeners.set(type, fn);
      return () => this.listeners.delete(type);
    }
    load() {
      setTimeout(() => this.listeners.get(mockFill ? 'loaded' : 'error')?.(), 0);
    }
    async show() {
      mockShown.push(1);
      setTimeout(() => this.listeners.get('closed')?.(), 0);
    }
    removeAllListeners = () => this.listeners.clear();
    destroy = jest.fn();
  }
  return {
    __esModule: true,
    default: () => ({ initialize }),
    AdsConsent: { requestInfoUpdate: jest.fn(async () => ({ canRequestAds: true })), getConsentInfo: jest.fn() },
    AdEventType: { LOADED: 'loaded', ERROR: 'error', OPENED: 'opened', CLOSED: 'closed' },
    InterstitialAd: { createForAdRequest: jest.fn(() => new FakeAd()) },
  };
});

const consent = ads.AdsConsent as unknown as { requestInfoUpdate: jest.Mock };

function answered(count: number, at = Date.now()): Record<string, TierList> {
  const lists: Record<string, TierList> = {};
  for (let i = 0; i < count; i++) {
    lists[`l${i}`] = {
      id: `l${i}`,
      popular: { key: `k${i}`, voteKey: `v${i}`, cardIds: [], validatedAt: at },
    } as unknown as TierList;
  }
  return lists;
}

const flush = async () => {
  for (let i = 0; i < 5; i++) await jest.runAllTimersAsync();
};

beforeEach(() => {
  jest.useFakeTimers();
  mockFill = true;
  mockShown.length = 0;
  consent.requestInfoUpdate.mockClear().mockResolvedValue({ canRequestAds: true });
  resetInterstitial();
  useTierStore.setState({ lists: {} });
});
afterEach(() => jest.useRealTimers());

describe('when the interstitial is due', () => {
  it('before the 3rd list of the day, then every 3 lists', () => {
    const due = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].filter((n) => interstitialDue(n, null));
    expect(due).toEqual([2, 5, 8]);
  });

  it('only once per step', () => {
    expect(interstitialDue(2, 2)).toBe(false);
    expect(interstitialDue(5, 2)).toBe(true);
  });

  it('counts only the lists answered today', () => {
    const now = new Date(2026, 11, 4, 15);
    const lists = [
      ...Object.values(answered(2, now.getTime())),
      ...Object.values(answered(1, new Date(2026, 11, 3, 23).getTime())).map((l) => ({ ...l, id: 'old' })),
      { id: 'mine' } as TierList,
    ];
    expect(answeredToday(lists, now)).toBe(2);
  });
});

describe('opening a new list', () => {
  it('opens straight away before the 3rd list', async () => {
    useTierStore.setState({ lists: answered(1) });
    await prepareInterstitial();
    const go = jest.fn();
    openNewList(go);
    expect(go).toHaveBeenCalledTimes(1);
    expect(mockShown).toHaveLength(0);
  });

  it('shows the ad, then opens the list when it closes, and not again at the same step', async () => {
    useTierStore.setState({ lists: answered(2) });
    const loading = prepareInterstitial();
    await flush();
    await loading;
    const go = jest.fn();
    openNewList(go);
    expect(go).not.toHaveBeenCalled();
    await flush();
    expect(mockShown).toHaveLength(1);
    expect(go).toHaveBeenCalledTimes(1);

    // Backed out without answering: the next list opens without an ad.
    const again = prepareInterstitial();
    await flush();
    await again;
    const go2 = jest.fn();
    openNewList(go2);
    expect(go2).toHaveBeenCalledTimes(1);
    expect(mockShown).toHaveLength(1);
  });

  it('never makes the player wait: no ad loaded, the list opens', async () => {
    mockFill = false;
    useTierStore.setState({ lists: answered(5) });
    const loading = prepareInterstitial();
    await flush();
    await loading;
    const go = jest.fn();
    openNewList(go);
    expect(go).toHaveBeenCalledTimes(1);
    expect(mockShown).toHaveLength(0);
  });

  it('asks for no consent form: without consent, no ad', async () => {
    consent.requestInfoUpdate.mockResolvedValue({ canRequestAds: false });
    useTierStore.setState({ lists: answered(2) });
    const loading = prepareInterstitial();
    await flush();
    await loading;
    const go = jest.fn();
    openNewList(go);
    expect(go).toHaveBeenCalledTimes(1);
    expect(mockShown).toHaveLength(0);
  });
});

describe('ad unit', () => {
  it('uses the AdMob interstitial unit in release and the test unit in development', () => {
    expect(INTERSTITIAL_UNIT_ID.release).toBe('ca-app-pub-6928338731034491/6130647584');
    expect(INTERSTITIAL_UNIT_ID.dev).toBe('ca-app-pub-3940256099942544/4411468910');
  });
});
