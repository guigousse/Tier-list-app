import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';

import { useTierStore } from '../store/useTierStore';
import { sendFunnelStep } from './api';
import { newId } from './id';

/**
 * The first launch, step by step, counted on the server for new installs only (no name,
 * no IP, whatever the statistics consent: see supabase/migrations/*_install_funnel.sql).
 */
export type FunnelStep = 'open' | 'welcome' | 'first_card' | 'validated';

const KEY = 'tiercraft.funnel';
/**
 * The install's own id and the steps already sent. Not the device id: that one changes at
 * launch when the Keychain gives back an earlier install's, which would split the install.
 */
type Saved = { id: string; steps: Set<string> };
let saved: Promise<Saved> | null = null;
const load = () =>
  (saved ??= AsyncStorage.getItem(KEY)
    .then((raw) => {
      const data = raw ? (JSON.parse(raw) as { id?: string; steps?: string[] }) : {};
      return { id: data.id ?? newId(), steps: new Set(data.steps ?? []) };
    })
    .catch(() => ({ id: newId(), steps: new Set<string>() })));

/** Sends `step` once per install (retried at the next occasion when offline). */
export async function funnelStep(step: FunnelStep): Promise<void> {
  try {
    const { id, steps } = await load();
    // Only installs whose first launch was counted: an update brings no partial rows.
    if (steps.has(step) || (step !== 'open' && !steps.has('open'))) return;
    steps.add(step);
    try {
      await sendFunnelStep(id, step, Constants.expoConfig?.version);
      await AsyncStorage.setItem(KEY, JSON.stringify({ id, steps: [...steps] }));
    } catch {
      steps.delete(step);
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
