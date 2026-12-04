import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, type Ref } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  interpolateColor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { colors, radius, spacing } from '../constants/theme';
import { Clickable } from './Clickable';
import { ENERGY, EnergyIcon } from './Energy';

const BADGE = 56;
const PLAY = 46;
const GOLD = ['#FFF1A6', ENERGY, '#FFA21F'] as const;

type Props = {
  /** The card, where the bolts of the reward fly from. */
  ref?: Ref<View>;
  title: string;
  body: string;
  amount: number;
  /** Today's ad can still be watched. */
  live: boolean;
  /** The ad on its way (ticket, consent, loading) or the reward being paid. */
  busy: boolean;
  onPress: () => void;
  accessibilityLabel: string;
};

/**
 * The rewarded ad, the whole card one button: the bolt with a stylised "x5", the title and
 * its line, a gold play button. While it can be watched, its border glows and breathes, the
 * bolt bobs and sparkles twinkle. Once watched for the day: grey and still, with the time
 * of the next one.
 */
export function AdRewardCard({ ref, title, body, amount, live, busy, onPress, accessibilityLabel }: Props) {
  const reduceMotion = useReducedMotion();
  const glow = useSharedValue(0);
  const twinkle = useSharedValue(0);
  const animate = live && !reduceMotion;
  useEffect(() => {
    if (!animate) {
      cancelAnimation(glow);
      cancelAnimation(twinkle);
      glow.value = live ? 0.6 : 0;
      twinkle.value = 0;
      return;
    }
    glow.value = withRepeat(withTiming(1, { duration: 1200, easing: Easing.inOut(Easing.quad) }), -1, true);
    twinkle.value = withRepeat(withTiming(1, { duration: 1800, easing: Easing.linear }), -1);
  }, [animate, live, glow, twinkle]);

  // The glow outside the card, its border brightening with it.
  const glowStyle = useAnimatedStyle(() => ({
    shadowOpacity: live ? 0.25 + glow.value * 0.6 : 0,
    shadowRadius: 6 + glow.value * 12,
    borderColor: live ? interpolateColor(glow.value, [0, 1], ['rgba(255, 216, 74, 0.45)', '#FFE98A']) : colors.border,
  }));
  const boltStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -2 * glow.value }, { rotate: `${-8 + 16 * glow.value}deg` }] }));
  const haloStyle = useAnimatedStyle(() => ({ opacity: 0.15 + glow.value * 0.35, transform: [{ scale: 1 + glow.value * 0.18 }] }));
  const playStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1 + glow.value * 0.08 }] }));
  const sparkA = useAnimatedStyle(() => {
    const p = twinkle.value < 0.5 ? twinkle.value * 2 : 0;
    return { opacity: Math.sin(Math.PI * p), transform: [{ scale: 0.4 + 0.8 * Math.sin(Math.PI * p) }] };
  });
  const sparkB = useAnimatedStyle(() => {
    const p = twinkle.value >= 0.5 ? (twinkle.value - 0.5) * 2 : 0;
    return { opacity: Math.sin(Math.PI * p), transform: [{ scale: 0.4 + 0.8 * Math.sin(Math.PI * p) }] };
  });

  return (
    // The glow on a view of its own: iOS clips a shadow with an overflow, and a pressed card fades.
    <Animated.View style={[styles.glow, live && styles.glowLive, glowStyle]}>
      <Clickable
        ref={ref}
        collapsable={false}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ disabled: !live || busy, busy }}
        disabled={!live || busy}
        onPress={onPress}
        style={({ pressed }) => [styles.card, live && styles.cardLive, pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] }]}
      >
        <View style={styles.badge}>
          {live ? <Animated.View style={[styles.halo, haloStyle]} /> : null}
          <View style={[styles.disc, !live && styles.discOff]}>
            <Animated.View style={boltStyle}>
              {live ? <EnergyIcon size={34} /> : <Ionicons name="time-outline" size={26} color={colors.textMuted} />}
            </Animated.View>
          </View>
          {live ? (
            <>
              <View style={styles.times}>
                <LinearGradient colors={GOLD} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={StyleSheet.absoluteFill} />
                <Text style={styles.timesText}>x{amount}</Text>
              </View>
              <Animated.View style={[styles.spark, { top: -4, right: 0 }, sparkA]}>
                <Ionicons name="sparkles" size={15} color="#FFF3B0" />
              </Animated.View>
              <Animated.View style={[styles.spark, { top: 6, left: -6 }, sparkB]}>
                <Ionicons name="sparkles" size={11} color="#FFF3B0" />
              </Animated.View>
            </>
          ) : null}
        </View>

        <View style={styles.text}>
          <Text style={[styles.title, live && styles.titleLive]}>{title}</Text>
          <Text style={styles.body}>{body}</Text>
        </View>

        {live ? (
          <Animated.View style={[styles.play, playStyle]}>
            <LinearGradient colors={GOLD} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={StyleSheet.absoluteFill} />
            {busy ? <ActivityIndicator color="#2A1B00" /> : <Ionicons name="play" size={22} color="#2A1B00" style={styles.playIcon} />}
          </Animated.View>
        ) : null}
      </Clickable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  glow: {
    borderRadius: radius.lg,
    borderWidth: 1.5,
    shadowColor: ENERGY,
    shadowOffset: { width: 0, height: 0 },
    backgroundColor: colors.surface,
  },
  glowLive: { elevation: 8 },
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg, borderRadius: radius.lg - 1.5 },
  cardLive: { backgroundColor: 'rgba(255, 216, 74, 0.1)' },
  badge: { width: BADGE, height: BADGE, alignItems: 'center', justifyContent: 'center' },
  halo: { position: 'absolute', width: BADGE, height: BADGE, borderRadius: BADGE / 2, backgroundColor: ENERGY },
  disc: {
    width: BADGE - 8,
    height: BADGE - 8,
    borderRadius: (BADGE - 8) / 2,
    backgroundColor: '#3A2A00',
    borderWidth: 2,
    borderColor: ENERGY,
    alignItems: 'center',
    justifyContent: 'center',
  },
  discOff: { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
  // The "x5": a gold tag across the bolt's corner, tilted like a sticker.
  times: {
    position: 'absolute',
    right: -8,
    bottom: -4,
    minWidth: 30,
    height: 22,
    paddingHorizontal: 5,
    borderRadius: 11,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#2A1B00',
    transform: [{ rotate: '-10deg' }],
  },
  timesText: { color: '#2A1B00', fontSize: 14, fontWeight: '900', fontStyle: 'italic', letterSpacing: -0.5 },
  spark: { position: 'absolute' },
  text: { flex: 1, gap: 4 },
  title: { color: colors.text, fontSize: 18, fontWeight: '800' },
  titleLive: { color: ENERGY },
  body: { color: colors.textMuted, fontSize: 14, lineHeight: 20 },
  play: {
    width: PLAY,
    height: PLAY,
    borderRadius: PLAY / 2,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFF6C9',
  },
  // The play triangle looks centred a little to the right.
  playIcon: { marginLeft: 3 },
});
