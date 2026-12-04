import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { colors } from '../constants/theme';
import { ENERGY, EnergyIcon } from './Energy';

const BADGE = 52;

/**
 * The bolt of the rewarded ad, while it can be watched: a gold halo breathing behind it,
 * the bolt bobbing, two sparkles twinkling in turn. Still once watched for the day.
 */
export function AdRewardBadge({ live }: { live: boolean }) {
  const reduceMotion = useReducedMotion();
  const breath = useSharedValue(0);
  const twinkle = useSharedValue(0);
  const animate = live && !reduceMotion;
  useEffect(() => {
    if (!animate) {
      cancelAnimation(breath);
      cancelAnimation(twinkle);
      breath.value = 0;
      twinkle.value = 0;
      return;
    }
    breath.value = withRepeat(withTiming(1, { duration: 1200, easing: Easing.inOut(Easing.quad) }), -1, true);
    twinkle.value = withRepeat(withTiming(1, { duration: 1800, easing: Easing.linear }), -1);
  }, [animate, breath, twinkle]);

  const haloStyle = useAnimatedStyle(() => ({ opacity: 0.25 + breath.value * 0.45, transform: [{ scale: 1 + breath.value * 0.22 }] }));
  const boltStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -2 * breath.value }, { rotate: `${-8 + 16 * breath.value}deg` }] }));
  const sparkA = useAnimatedStyle(() => {
    const p = twinkle.value < 0.5 ? twinkle.value * 2 : 0;
    return { opacity: Math.sin(Math.PI * p), transform: [{ scale: 0.4 + 0.8 * Math.sin(Math.PI * p) }] };
  });
  const sparkB = useAnimatedStyle(() => {
    const p = twinkle.value >= 0.5 ? (twinkle.value - 0.5) * 2 : 0;
    return { opacity: Math.sin(Math.PI * p), transform: [{ scale: 0.4 + 0.8 * Math.sin(Math.PI * p) }] };
  });

  return (
    <View style={styles.badge}>
      {live ? <Animated.View style={[styles.halo, haloStyle]} /> : null}
      <View style={[styles.disc, !live && styles.discOff]}>
        <Animated.View style={boltStyle}>{live ? <EnergyIcon size={32} /> : <Ionicons name="time-outline" size={26} color={colors.textMuted} />}</Animated.View>
      </View>
      {live ? (
        <>
          <Animated.View style={[styles.spark, { top: -2, right: -2 }, sparkA]}>
            <Ionicons name="sparkles" size={16} color="#FFF3B0" />
          </Animated.View>
          <Animated.View style={[styles.spark, { bottom: 0, left: -4 }, sparkB]}>
            <Ionicons name="sparkles" size={12} color="#FFF3B0" />
          </Animated.View>
        </>
      ) : null}
    </View>
  );
}

const PILL_W = 100;

/**
 * The gold "▶ +5 ⚡" of the rewarded ad: a light sweeping across it now and then, and a
 * soft pulse, so the reward catches the eye. A spinner while the ad loads.
 */
export function AdRewardCta({ amount, live, busy }: { amount: number; live: boolean; busy: boolean }) {
  const reduceMotion = useReducedMotion();
  const sweep = useSharedValue(0);
  const pulse = useSharedValue(0);
  const animate = live && !busy && !reduceMotion;
  useEffect(() => {
    if (!animate) {
      cancelAnimation(sweep);
      cancelAnimation(pulse);
      sweep.value = 0;
      pulse.value = 0;
      return;
    }
    sweep.value = withRepeat(withSequence(withTiming(1, { duration: 750, easing: Easing.inOut(Easing.quad) }), withDelay(1400, withTiming(0, { duration: 0 }))), -1);
    pulse.value = withRepeat(withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.quad) }), -1, true);
  }, [animate, sweep, pulse]);

  const sweepStyle = useAnimatedStyle(() => ({ transform: [{ translateX: -40 + sweep.value * (PILL_W + 80) }, { rotate: '20deg' }] }));
  const pulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + pulse.value * 0.06 }],
    shadowOpacity: 0.35 + pulse.value * 0.45,
  }));

  if (!live) return null;
  return (
    // The glow outside, the gradient and the sweep clipped inside: iOS clips a shadow with its view.
    <Animated.View style={[styles.pill, pulseStyle]}>
      <View style={styles.pillInner}>
        <LinearGradient colors={['#FFF1A6', ENERGY, '#FFA21F']} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={StyleSheet.absoluteFill} />
        {busy ? (
          <ActivityIndicator color="#2A1B00" />
        ) : (
          <>
            <Ionicons name="play" size={14} color="#2A1B00" />
            <Text style={styles.pillText}>+{amount}</Text>
            <View style={styles.pillBolt}>
              <EnergyIcon size={16} />
            </View>
          </>
        )}
        <Animated.View pointerEvents="none" style={[styles.sweep, sweepStyle]} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  badge: { width: BADGE, height: BADGE, alignItems: 'center', justifyContent: 'center' },
  halo: { position: 'absolute', width: BADGE, height: BADGE, borderRadius: BADGE / 2, backgroundColor: ENERGY },
  disc: {
    width: BADGE - 6,
    height: BADGE - 6,
    borderRadius: (BADGE - 6) / 2,
    backgroundColor: '#3A2A00',
    borderWidth: 2,
    borderColor: ENERGY,
    alignItems: 'center',
    justifyContent: 'center',
  },
  discOff: { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
  spark: { position: 'absolute' },
  pill: { width: PILL_W, height: 42, borderRadius: 21, shadowColor: ENERGY, shadowRadius: 10, shadowOffset: { width: 0, height: 0 }, elevation: 6 },
  pillInner: {
    flex: 1,
    borderRadius: 21,
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderWidth: 1.5,
    borderColor: '#FFF6C9',
  },
  pillBolt: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#2A1B00', alignItems: 'center', justifyContent: 'center' },
  pillText: { color: '#2A1B00', fontSize: 18, fontWeight: '900', fontVariant: ['tabular-nums'] },
  sweep: { position: 'absolute', left: 0, top: -20, width: 22, height: 90, backgroundColor: 'rgba(255,255,255,0.65)' },
});
