import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState, type Ref } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  interpolateColor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { colors, radius, spacing } from '../constants/theme';
import { Clickable } from './Clickable';
import { ENERGY, EnergyIcon } from './Energy';

const TILE = 58;
const PLAY = 48;
const GOLD = ['#FFF0A0', ENERGY, '#FFA51F'] as const;
const INK = '#241A00';
// Warm dark, not yellow over grey: gold reads rich on it, never khaki.
const CARD_LIVE = ['#2C2412', '#1A170F'] as const;
const SHEEN_W = 90;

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
 * The rewarded ad, the whole card one button. One gold accent and one rhythm: the border
 * breathes, a soft sheen crosses the card now and then, a ring ripples out of the play
 * button. The reward is a tile: the bolt, and "×5" on a gold tag across its foot.
 * Watched for the day: quiet and grey, with when it comes back.
 */
export function AdRewardCard({ ref, title, body, amount, live, busy, onPress, accessibilityLabel }: Props) {
  const reduceMotion = useReducedMotion();
  const breath = useSharedValue(0);
  const sheen = useSharedValue(0);
  const ripple = useSharedValue(0);
  const [width, setWidth] = useState(0);
  const animate = live && !reduceMotion;
  useEffect(() => {
    if (!animate) {
      [breath, sheen, ripple].forEach((v) => cancelAnimation(v));
      breath.value = live ? 0.5 : 0;
      sheen.value = 0;
      ripple.value = 0;
      return;
    }
    breath.value = withRepeat(withTiming(1, { duration: 1600, easing: Easing.inOut(Easing.sin) }), -1, true);
    sheen.value = withRepeat(withSequence(withDelay(2600, withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.cubic) })), withTiming(0, { duration: 0 })), -1);
    ripple.value = withRepeat(withSequence(withTiming(1, { duration: 1400, easing: Easing.out(Easing.quad) }), withDelay(600, withTiming(0, { duration: 0 }))), -1);
  }, [animate, live, breath, sheen, ripple]);

  const glowStyle = useAnimatedStyle(() => ({
    shadowOpacity: live ? 0.2 + breath.value * 0.45 : 0,
    shadowRadius: 8 + breath.value * 10,
    borderColor: live ? interpolateColor(breath.value, [0, 1], ['rgba(255, 216, 74, 0.35)', 'rgba(255, 226, 120, 0.95)']) : colors.border,
  }));
  const sheenStyle = useAnimatedStyle(() => ({
    opacity: sheen.value > 0 && sheen.value < 1 ? 1 : 0,
    transform: [{ translateX: -SHEEN_W + sheen.value * (width + SHEEN_W * 2) }, { rotate: '18deg' }],
  }));
  const rippleStyle = useAnimatedStyle(() => ({ opacity: 0.55 * (1 - ripple.value), transform: [{ scale: 1 + ripple.value * 0.45 }] }));

  return (
    // The glow on a view of its own: iOS clips a shadow with an overflow.
    <Animated.View style={[styles.frame, live && styles.frameLive, glowStyle]}>
      <Clickable
        ref={ref}
        collapsable={false}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ disabled: !live || busy, busy }}
        disabled={!live || busy}
        onPress={onPress}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        style={({ pressed }) => [styles.card, pressed && { transform: [{ scale: 0.985 }] }]}
      >
        {live ? <LinearGradient colors={CARD_LIVE} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} /> : null}
        {live ? (
          <Animated.View pointerEvents="none" style={[styles.sheen, sheenStyle]}>
            <LinearGradient
              colors={['rgba(255,240,180,0)', 'rgba(255,240,180,0.14)', 'rgba(255,240,180,0)']}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 1, y: 0.5 }}
              style={StyleSheet.absoluteFill}
            />
          </Animated.View>
        ) : null}

        <View style={styles.tileWrap}>
          <View style={[styles.tile, !live && styles.tileOff]}>
            {live ? <EnergyIcon size={34} /> : <Ionicons name="checkmark" size={28} color={colors.textMuted} />}
          </View>
          {live ? (
            <View style={styles.tag}>
              <LinearGradient colors={GOLD} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={StyleSheet.absoluteFill} />
              <Text style={styles.tagText}>×{amount}</Text>
            </View>
          ) : null}
        </View>

        <View style={styles.text}>
          <Text numberOfLines={1} style={[styles.title, !live && styles.titleOff]}>
            {title}
          </Text>
          <Text numberOfLines={2} style={styles.body}>
            {body}
          </Text>
        </View>

        {live ? (
          <View style={styles.playWrap}>
            {!busy ? <Animated.View pointerEvents="none" style={[styles.ripple, rippleStyle]} /> : null}
            <View style={styles.play}>
              <LinearGradient colors={GOLD} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={StyleSheet.absoluteFill} />
              {busy ? <ActivityIndicator color={INK} /> : <Ionicons name="play" size={22} color={INK} style={styles.playIcon} />}
            </View>
          </View>
        ) : (
          <View style={[styles.play, styles.playOff]}>
            <Ionicons name="time-outline" size={22} color={colors.textMuted} />
          </View>
        )}
      </Clickable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  frame: {
    borderRadius: radius.xl,
    borderWidth: 1,
    backgroundColor: colors.surface,
    shadowColor: ENERGY,
    shadowOffset: { width: 0, height: 0 },
  },
  frameLive: { elevation: 8 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.xl - 1,
    overflow: 'hidden',
  },
  sheen: { position: 'absolute', left: 0, top: -30, bottom: -30, width: SHEEN_W },
  // Room under the tile for its tag.
  tileWrap: { width: TILE, height: TILE + 8, alignItems: 'center' },
  tile: {
    width: TILE,
    height: TILE,
    borderRadius: 16,
    backgroundColor: '#140F04',
    borderWidth: 1,
    borderColor: 'rgba(255, 216, 74, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileOff: { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
  tag: {
    position: 'absolute',
    bottom: 0,
    height: 20,
    minWidth: 34,
    paddingHorizontal: 7,
    borderRadius: 10,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#140F04',
  },
  tagText: { color: INK, fontSize: 13, fontWeight: '900', fontVariant: ['tabular-nums'], letterSpacing: 0.2 },
  text: { flex: 1, gap: 3 },
  title: { color: colors.text, fontSize: 17, fontWeight: '800', letterSpacing: -0.2 },
  titleOff: { color: colors.textMuted },
  body: { color: colors.textMuted, fontSize: 13, lineHeight: 18 },
  playWrap: { width: PLAY, height: PLAY, alignItems: 'center', justifyContent: 'center' },
  ripple: { position: 'absolute', width: PLAY, height: PLAY, borderRadius: PLAY / 2, borderWidth: 2, borderColor: ENERGY },
  play: {
    width: PLAY,
    height: PLAY,
    borderRadius: PLAY / 2,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playOff: { backgroundColor: colors.surfaceAlt },
  // The play triangle looks centred a little to the right.
  playIcon: { marginLeft: 3 },
});
