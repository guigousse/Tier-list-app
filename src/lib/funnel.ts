import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';

import { useTierStore } from '../store/useTierStore';
import { sendFunnelStep } from './api';

/**
 * The first launch, step by step, counted on the server for new installs only (no name,
 * no IP, whatever the statistics consent: see supabase/migrations/*_install_funnel.sql).
 */
export type FunnelStep = 'open' | 'welcome' | 'first_card' | 'validated';

const KEY = 'tiercraft.funnel';
let sent: Promise<Set<string>> | null = null;
const load = () =>
  (sent ??= AsyncStorage.getItem(KEY)
    .then((raw) => new Set<string>(raw ? (JSON.parse(raw) as string[]) : []))
    .catch(() => new Set<string>()));

/** Sends `step` once per install (retried at the next occasion when offline). */
export async function funnelStep(step: FunnelStep): Promise<void> {
  try {
    const done = await load();
    // Only installs whose first launch was counted: an update brings no partial rows.
    if (done.has(step) || (step !== 'open' && !done.has('open'))) return;
    done.add(step);
    try {
      await sendFunnelStep(useTierStore.getState().deviceId, step, Constants.expoConfig?.version);
      await AsyncStorage.setItem(KEY, JSON.stringify([...done]));
    } catch {
      done.delete(step);
    }
  } catch {
    // Counting never gets in the way of playing.
  }
}

const hasPlacedCard = () =>
  Object.values(useTierStore.getState().lists).some((l) => Object.values(l.placement).some((ids) => ids.length > 0));

/** At launch: a new install counts its first launch, then its first card placed. */
export function watchFirstLaunch(): void {
  const { settings } = useTierStore.getState();
  if (settings.onboarded) return;
  funnelStep('open');
  if (hasPlacedCard()) return void funnelStep('first_card');
  const stop = useTierStore.subscribe(() => {
    if (!hasPlacedCard()) return;
    stop();
    funnelStep('first_card');
  });
}
