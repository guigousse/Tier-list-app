import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Platform, StyleSheet, Text, View } from 'react-native';
import { ScrollView } from 'react-native-gesture-handler';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ActionSheet, Button, Field, IconButton, Sheet, type MenuAction } from '../../components/ui';
import { CardFocus } from '../../components/editor/CardFocus';
import { CardSheet, type CardDraft } from '../../components/editor/CardSheet';
import { DragProvider, useDragContext } from '../../components/editor/DragDrop';
import { TierRow } from '../../components/editor/TierRow';
import { TierSheet } from '../../components/editor/TierSheet';
import { Tray } from '../../components/editor/Tray';
import { AiSheet } from '../../components/editor/AiSheet';
import { MagicWand } from '../../components/editor/MagicWand';
import { aiBusy, useAiJob } from '../../lib/aiGenerate';
import { isFixed, placementLocked, startsEditing } from '../../lib/editorMode';
import { colors, spacing } from '../../constants/theme';
import { answerMail } from '../../lib/api';
import { syncDailyVotes } from '../../lib/daily';
import { claimChallenges } from '../../lib/challenge';
import { TierStrip } from '../../components/TierStrip';
import { socialError } from '../../lib/social';
import { sentRanksState, validateSentRanks } from '../../lib/sentRanks';
import { useCatalog, useKeptVote } from '../../store/useCatalog';
import { useRegionName } from '../../components/RegionPicker';
import { useMail } from '../../store/useMail';
import { playClick } from '../../lib/sound';
import { useResponsive } from '../../lib/layout';
import { POOL, type Card, type TierList, type Zone } from '../../store/types';
import { isUntouchedDraft, rankingOf, useTierStore } from '../../store/useTierStore';
import { Clickable } from '../../components/Clickable';
import { own } from '../../lib/own';
import { track } from '../../lib/analytics';
import { funnelStep } from '../../lib/funnel';
import { MAX_TITLE } from '../../lib/listTitle';
import { useT } from '../../lib/i18n/useT';
import { useLocalizedList } from '../../lib/i18n/useContent';

const AnimatedScrollView = Animated.createAnimatedComponent(ScrollView);
const noop = () => {};

export default function EditorScreen() {
  // `edit`: a list just created opens in edit mode, to name it and add its cards.
  const { id, edit } = useLocalSearchParams<{ id: string; edit?: string }>();
  // Daily and popular lists read in the player's language; the save keeps the French labels.
  const list = useLocalizedList(useTierStore((s) => own(s.lists, id)));
  const settings = useTierStore((s) => s.settings);
  const moveCard = useTierStore((s) => s.moveCard);
  const { cardSize } = useResponsive();
  const { t } = useT();

  useEffect(() => {
    if (id) useTierStore.getState().markOpened(id);
  }, [id]);

  const onMove = useCallback((cardId: string, zone: Zone, index: number) => moveCard(id!, cardId, zone, index), [id, moveCard]);
  // The mode lives here: dragging is locked while editing (DragProvider wraps the editor).
  const [editing, setEditing] = useState(() => Boolean(list && startsEditing(list, edit === '1')));

  if (!list) {
    return (
      <View style={styles.missing}>
        <Text style={styles.missingText}>{t('editor.missing')}</Text>
        <Button label={t('editor.backHome')} onPress={() => router.dismissTo('/')} />
      </View>
    );
  }

  return (
    <DragProvider
      cardSize={cardSize(settings.cardSize)}
      showLabels={settings.showCardLabels}
      haptics={settings.haptics}
      locked={placementLocked(list, editing)}
      onMove={onMove}
    >
      <Editor list={list} editing={editing} setEditing={setEditing} />
    </DragProvider>
  );
}

function Editor({ list, editing, setEditing }: { list: TierList; editing: boolean; setEditing: (on: boolean) => void }) {
  const insets = useSafeAreaInsets();
  const { t } = useT();
  const store = useTierStore.getState();
  const { scrollRef, viewportRef, onScrollLayout, onContentSize } = useDragContext();

  const [editingTierId, setEditingTierId] = useState<string | null>(null);
  const [cardSheet, setCardSheet] = useState<{ cardId: string | null } | null>(null);
  const [aiOpen, setAiOpen] = useState(false);
  const aiRunning = useAiJob((s) => (aiBusy(s.job, list.id) ? s.job!.kind : null));
  const [menuOpen, setMenuOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [title, setTitle] = useState(list.title);

  const editingTierIndex = list.tiers.findIndex((t) => t.id === editingTierId);
  const editingTier = editingTierIndex >= 0 ? list.tiers[editingTierIndex] : null;
  const editingCard = cardSheet?.cardId ? list.cards[cardSheet.cardId] ?? null : null;

  const daily = list.daily;
  const popular = list.popular;
  const mail = list.mail;
  // A list opened from a share link: ranked once, then compared with the sharer's ranking.
  const challenge = list.challenge;
  const fixed = isFixed(list);
  // The player's own lists have two modes: editing (title, tiers, cards, never their
  // place) and ranking (only placing the cards), where they land once saved.
  const editable = !fixed && editing;
  // A received list's ranking is frozen once sent back; daily and popular ones can
  // change and be validated again.
  const validated = Boolean(mail?.answeredAt || challenge?.answeredAt);
  const [sending, setSending] = useState(false);
  const ranked = popular ?? daily;
  // A national vote (an election…) seen from abroad: ranking stays possible, the vote isn't.
  const keptTo = useKeptVote(list);
  const regionName = useRegionName();
  const currentRanks = ranked ? rankingOf(list, ranked.cardIds) : null;
  const upToDate = Boolean(currentRanks && ranked?.validatedRanks?.join() === currentRanks.join());

  // No ranking ever validated: the first list (opened by the welcome) says what to do.
  const neverValidated = useTierStore((s) => Object.values(s.lists).every((l) => !l.popular?.validatedAt && !l.daily?.validatedAt));
  const [coachDone, setCoachDone] = useState(false);
  // Nothing ever ranked, in any list: the tray shows how to place a card.
  const firstGame = useTierStore((s) => Object.values(s.lists).every((l) => Object.values(l.placement).every((ids) => ids.length === 0)));

  const cardsOf = (ids: string[] | undefined) => (ids ?? []).map((cid) => list.cards[cid]).filter(Boolean) as Card[];
  const total = Object.keys(list.cards).length;

  // Tapping a card opens its edit sheet (tier choice included); on the daily tier list,
  // a view with the tiers to place it.
  const [focusId, setFocusId] = useState<string | null>(null);
  const openCard = useCallback(
    (card: Card) => {
      playClick();
      // Outside edit mode, cards can't be edited: only offer to place them.
      if (editable) setCardSheet({ cardId: card.id });
      else setFocusId(card.id);
    },
    [editable],
  );
  const focusCard = focusId ? (list.cards[focusId] ?? null) : null;
  const focusZone: Zone | null = focusCard
    ? list.pool.includes(focusCard.id)
      ? POOL
      : (list.tiers.find((t) => list.placement[t.id]?.includes(focusCard.id))?.id ?? POOL)
    : null;
  const openTier = useCallback((tier: { id: string }) => setEditingTierId(tier.id), []);

  const createCards = (drafts: CardDraft[]) => drafts.forEach((d) => store.addCard(list.id, d));

  // A list sent to friends: they compare with the ranking the player validates.
  const outbox = useMail((s) => s.outbox);
  const sentState = sentRanksState(list, outbox);
  useEffect(() => {
    if (!fixed && !useMail.getState().loaded) useMail.getState().refresh();
  }, [fixed]);

  const validateOwn = async () => {
    setSending(true);
    try {
      await validateSentRanks(list.id);
    } catch (e) {
      Alert.alert(t('editor.oops'), socialError(e));
    } finally {
      setSending(false);
    }
  };

  const save = () => {
    playClick();
    // A new list joins "Mes listes" now.
    store.keepList(list.id);
    setEditing(false);
    setCardSheet(null);
    setEditingTierId(null);
  };

  const confirmReset = () =>
    Alert.alert(t('editor.resetTitle'), t('editor.resetBody'), [
      { text: t('editor.cancel'), style: 'cancel' },
      { text: t('editor.reset'), style: 'destructive', onPress: () => store.resetPlacement(list.id) },
    ]);

  const showComparison = () =>
    mail
      ? router.push({ pathname: '/mail/[id]', params: { id: mail.id } })
      : challenge && router.push({ pathname: '/challenge/[id]', params: { id: list.id } });

  const validateChallenge = () => {
    if (!store.answerChallenge(list.id)) return;
    // The sharer may earn credits: told to the server once Apple vouched for this wallet.
    claimChallenges();
    showComparison();
  };

  // A received list: the ranking goes back to the friend, then both are compared.
  const sendRanking = async () => {
    const secret = useTierStore.getState().profile?.secret;
    const ranks = mail ? rankingOf(list, mail.cardIds) : null;
    if (!mail || !secret || !ranks) return;
    setSending(true);
    try {
      await answerMail(secret, mail.id, ranks);
      store.markMailAnswered(list.id);
      await useMail.getState().refresh();
      showComparison();
    } catch (e) {
      Alert.alert(t('editor.oops'), socialError(e));
    } finally {
      setSending(false);
    }
  };

  // Sent to a friend, the ranking is frozen: asked first. Daily and popular rankings can
  // be validated again, so they go at once, no dialog in the way of the results.
  const confirmValidate = () =>
    challenge
      ? Alert.alert(t('editor.challengeTitle'), challenge.from ? t('editor.challengeBody', { name: challenge.from }) : t('editor.challengeBodyAnon'), [
          { text: t('editor.cancel'), style: 'cancel' },
          { text: t('editor.validate'), onPress: validateChallenge },
        ])
      : mail
      ? Alert.alert(t('editor.sendTitle'), t('editor.sendBody', { name: mail.from }), [
          { text: t('editor.cancel'), style: 'cancel' },
          { text: t('editor.send'), onPress: sendRanking },
        ])
      : validate();

  const validate = () => {
    const first = !list.popular?.validatedAt;
    const ok = daily ? store.validateDaily(list.id) : store.validatePopular(list.id);
    if (!ok) return;
    if (useTierStore.getState().settings.haptics) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    track('list_validated', { kind: daily ? 'daily' : 'public', first: first ? 1 : 0 });
    funnelStep('validated');
    // Count this player's first completed ranking right away (stats refresh later).
    if (list.popular && first) useCatalog.getState().bumpStat(list.popular.key, 'completions', 1);
    syncDailyVotes();
    showResults();
  };

  // Leaving a new list never saved: nothing in it, it goes quietly; with the player's
  // work in it (AI cards are paid for), they choose. Every way out: back, gesture, replace.
  const navigation = useNavigation();
  const leaving = useRef(false);
  useEffect(
    () =>
      navigation.addListener('beforeRemove', (e) => {
        const current = useTierStore.getState().lists[list.id];
        if (leaving.current || !current?.draft) return;
        const drop = () => setTimeout(() => useTierStore.getState().deleteList(list.id), 300);
        if (isUntouchedDraft(current)) {
          drop();
          return;
        }
        // No dialog on the web build (screenshots): the work is kept.
        if (Platform.OS === 'web') {
          useTierStore.getState().keepList(list.id);
          return;
        }
        e.preventDefault();
        Alert.alert(t('editor.draftTitle'), t('editor.draftBody'), [
          { text: t('editor.cancel'), style: 'cancel' },
          {
            text: t('editor.discard'),
            style: 'destructive',
            onPress: () => {
              leaving.current = true;
              navigation.dispatch(e.data.action);
              drop();
            },
          },
          {
            text: t('editor.save'),
            onPress: () => {
              useTierStore.getState().keepList(list.id);
              navigation.dispatch(e.data.action);
            },
          },
        ]);
      }),
    [navigation, list.id, t],
  );

  const confirmDelete = () =>
    Alert.alert(t('editor.deleteTitle'), t('editor.deleteBody', { title: list.title }), [
      { text: t('editor.cancel'), style: 'cancel' },
      {
        text: t('editor.delete'),
        style: 'destructive',
        onPress: () => {
          leaving.current = true;
          router.back();
          setTimeout(() => store.deleteList(list.id), 300);
        },
      },
    ]);

  // The results replace this screen: going back returns where the player came from.
  const showResults = () => router.replace({ pathname: '/results/[id]', params: { id: list.id } });

  const menuActions: MenuAction[] = fixed
    ? [
        ...(validated ? [{ label: t('editor.seeComparison'), icon: 'git-compare-outline', onPress: showComparison } as const] : []),
        ...(!mail && ranked?.validatedAt ? [{ label: t('editor.seeAverage'), icon: 'people-outline', onPress: showResults } as const] : []),
        ...(validated ? [] : [{ label: t('editor.resetRanking'), icon: 'refresh-outline', onPress: confirmReset } as const]),
        { label: t('editor.deleteList'), icon: 'trash-outline', destructive: true, onPress: confirmDelete },
      ]
    : [
        ...(editable
          ? ([
              { label: t('editor.addCards'), icon: 'add-circle-outline', onPress: () => setCardSheet({ cardId: null }) },
              { label: t('editor.addTier'), icon: 'reorder-four-outline', onPress: () => store.addTier(list.id) },
            ] as const)
          : ([{ label: t('editor.editList'), icon: 'create-outline', onPress: () => setEditing(true) }] as const)),
        {
          label: list.favorite ? t('editor.removeFavorite') : t('editor.addFavorite'),
          icon: list.favorite ? 'star' : 'star-outline',
          onPress: () => store.toggleFavorite(list.id),
        },
        {
          label: t('editor.duplicate'),
          icon: 'copy-outline',
          onPress: () => {
            const copy = store.duplicateList(list.id);
            if (copy) router.replace({ pathname: '/editor/[id]', params: { id: copy, edit: '1' } });
          },
        },
        { label: t('editor.resetRanking'), icon: 'refresh-outline', onPress: confirmReset },
        { label: t('editor.deleteList'), icon: 'trash-outline', destructive: true, onPress: confirmDelete },
      ];

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={[styles.header, { paddingTop: insets.top + spacing.xs }]}>
        <IconButton icon="chevron-back" label={t('editor.back')} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} size={26} />
        <Clickable
          accessibilityRole="button"
          accessibilityHint={editable ? t('editor.rename') : undefined}
          disabled={!editable}
          style={styles.titleWrap}
          onPress={() => {
            setTitle(list.title);
            setRenaming(true);
          }}
        >
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={styles.title}>
            {list.title}
          </Text>
          {editable ? <Ionicons name="pencil" size={14} color={colors.textMuted} /> : null}
        </Clickable>
        {fixed || editing ? null : <IconButton icon="create-outline" label={t('editor.editList')} onPress={() => setEditing(true)} />}
        <IconButton icon="ellipsis-horizontal-circle-outline" label={t('editor.options')} onPress={() => setMenuOpen(true)} />
      </View>
      <TierStrip style={styles.strip} />

      <View ref={viewportRef} collapsable={false} style={{ flex: 1 }} onLayout={(e) => onScrollLayout(e.nativeEvent.layout.height)}>
        <AnimatedScrollView
          ref={scrollRef}
          contentContainerStyle={{ paddingBottom: spacing.lg }}
          onContentSizeChange={(_w: number, h: number) => onContentSize(h)}
        >
          <View style={styles.capture}>
            {list.tiers.map((tier) => (
              <TierRow
                key={tier.id}
                tier={tier}
                cards={cardsOf(list.placement[tier.id])}
                onPressTier={editable ? openTier : undefined}
                onPressCard={validated ? noop : openCard}
              />
            ))}
            <Text style={styles.watermark}>Tiercraft</Text>
          </View>
          {!editable ? null : (
            <View style={styles.below}>
              <Button label={t('editor.addTier')} icon="add" variant="ghost" onPress={() => store.addTier(list.id)} />
            </View>
          )}
        </AnimatedScrollView>
        {/* AI generation: personal lists being edited only (daily and popular cards are fixed). */}
        {!editable ? null : (
          <View style={styles.wand} pointerEvents="box-none">
            <MagicWand onPress={() => setAiOpen(true)} busy={aiRunning !== null} />
          </View>
        )}
      </View>

      {validated ? (
        <View style={[styles.dailyBar, { paddingBottom: insets.bottom + spacing.md }]}>
          <Text style={styles.dailyText}>{mail ? t('editor.sentTo', { name: mail.from }) : t('editor.challengeDone')}</Text>
          <Button label={t('editor.seeComparison')} icon="git-compare-outline" onPress={showComparison} />
        </View>
      ) : (
        <>
          <Tray
            bottomInset={!fixed && !editing && sentState === 'none'}
            cards={cardsOf(list.pool)}
            total={total}
            onAdd={editable ? () => setCardSheet({ cardId: null }) : undefined}
            onPressCard={openCard}
            hint={firstGame && !editable}
            editing={editable}
          />
          {editable ? (
            <View style={[styles.dailyBar, { paddingBottom: insets.bottom + spacing.md }]}>
              <Text style={styles.dailyText}>{t('editor.editMode')}</Text>
              <Button label={t('editor.save')} icon="checkmark" onPress={save} disabled={total === 0} />
              {total === 0 ? <Text style={styles.dailyText}>{t('editor.addCardsToSave')}</Text> : null}
            </View>
          ) : !fixed && sentState === 'sent' ? (
            <View style={[styles.dailyBar, { paddingBottom: insets.bottom + spacing.md }]}>
              <Text style={styles.dailyText}>{t('editor.sentToFriends')}</Text>
            </View>
          ) : !fixed && sentState === 'pending' ? (
            <View style={[styles.dailyBar, { paddingBottom: insets.bottom + spacing.md }]}>
              <Button
                label={sending ? t('editor.sending') : t('editor.validateMine')}
                icon="checkmark-done"
                onPress={validateOwn}
                disabled={list.pool.length > 0 || sending}
                progress={total > 0 ? 1 - list.pool.length / total : undefined}
              />
              <Text style={styles.dailyText}>
                {list.pool.length > 0 ? t('editor.rankAll') : t('editor.friendsCompare')}
              </Text>
            </View>
          ) : upToDate ? (
            <View style={[styles.dailyBar, { paddingBottom: insets.bottom + spacing.md }]}>
              <Text style={styles.dailyText}>{t('editor.validated')}</Text>
              <Button label={t('editor.seeAverage')} icon="people-outline" onPress={showResults} />
            </View>
          ) : fixed ? (
            <View style={[styles.dailyBar, { paddingBottom: insets.bottom + spacing.md }]}>
              {mail ? <Text style={styles.dailyText}>{t('editor.sentBy', { name: mail.from })}</Text> : null}
              {challenge ? (
                <Text style={styles.dailyText}>{challenge.from ? t('editor.challengeBy', { name: challenge.from }) : t('editor.challengeAnon')}</Text>
              ) : null}
              <Button
                label={mail ? (sending ? t('editor.sending') : t('editor.sendMineTo', { name: mail.from })) : ranked?.validatedAt ? t('editor.validateChanges') : t('editor.validateMine')}
                icon={mail ? 'paper-plane' : 'checkmark-done'}
                onPress={confirmValidate}
                disabled={list.pool.length > 0 || sending}
                progress={total > 0 ? 1 - list.pool.length / total : undefined}
              />
              {list.pool.length > 0 ? <Text style={styles.dailyText}>{t('editor.rankAll')}</Text> : null}
              {keptTo ? <Text style={styles.dailyText}>{t('editor.voteKept', { countries: keptTo.map(regionName).join(', ') })}</Text> : null}
            </View>
          ) : null}
        </>
      )}

      {/* The very first list: what to do, then the list for itself (not shown once a card is placed). */}
      {neverValidated && (list.popular || daily) && !editable && !coachDone && list.pool.length === total && total > 0 ? (
        <View style={styles.coachVeil}>
          <View style={styles.coach}>
            <Ionicons name="sparkles" size={32} color={colors.primary} />
            <Text style={styles.coachTitle}>{t('editor.firstCoachTitle')}</Text>
            <Text style={styles.coachText}>{t('editor.firstCoach')}</Text>
            <Button label={t('editor.firstCoachStart')} icon="play" onPress={() => setCoachDone(true)} style={{ alignSelf: 'stretch' }} />
          </View>
        </View>
      ) : null}

      <CardFocus
        card={focusCard}
        zone={focusZone}
        tiers={list.tiers}
        onClose={() => setFocusId(null)}
        onPlace={(zone) => {
          if (focusCard) store.moveCard(list.id, focusCard.id, zone);
          if (useTierStore.getState().settings.haptics) Haptics.selectionAsync().catch(() => {});
        }}
      />

      <TierSheet
        tier={editingTier}
        index={editingTierIndex}
        count={list.tiers.length}
        cardCount={editingTier ? (list.placement[editingTier.id]?.length ?? 0) : 0}
        onClose={() => setEditingTierId(null)}
        onSave={(patch) => editingTier && store.updateTier(list.id, editingTier.id, patch)}
        onMove={(dir) => editingTier && store.moveTier(list.id, editingTier.id, dir)}
        onInsert={(where) => store.addTier(list.id, editingTierIndex + (where === 'below' ? 1 : 0))}
        onDelete={() => editingTier && store.removeTier(list.id, editingTier.id)}
      />

      <CardSheet
        visible={cardSheet !== null}
        card={editingCard}
        onClose={() => setCardSheet(null)}
        onCreate={createCards}
        onUpdate={(patch) => editingCard && store.updateCard(list.id, editingCard.id, patch)}
        onDelete={() => editingCard && store.deleteCard(list.id, editingCard.id)}
      />

      <ActionSheet
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        title={t('editor.options')}
        actions={menuActions}
      />

      {fixed ? null : (
        <>
          <AiSheet visible={aiOpen} onClose={() => setAiOpen(false)} listId={list.id} title={list.title} />
        </>
      )}


      <Sheet
        visible={renaming}
        onClose={() => setRenaming(false)}
        title={t('editor.rename')}
        footer={
          <Button
            label={t('editor.save')}
            onPress={() => {
              store.renameList(list.id, title);
              setRenaming(false);
            }}
          />
        }
      >
        <Field value={title} onChangeText={setTitle} autoFocus placeholder={t('editor.titlePlaceholder')} maxLength={MAX_TITLE} />
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingBottom: spacing.sm,
  },
  titleWrap: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: spacing.xs },
  title: { color: colors.text, fontSize: 18, fontWeight: '800', flexShrink: 1 },
  capture: { backgroundColor: colors.background },
  watermark: { color: colors.border, fontSize: 11, fontWeight: '700', textAlign: 'right', padding: 6 },
  below: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
  strip: { marginHorizontal: spacing.md, marginBottom: spacing.sm },
  coachVeil: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(11, 12, 18, 0.82)', alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  coach: {
    width: '100%',
    maxWidth: 420,
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.xl,
    borderRadius: 24,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  coachTitle: { color: colors.text, fontSize: 26, fontWeight: '900', textAlign: 'center', letterSpacing: -0.5 },
  coachText: { color: colors.textMuted, fontSize: 16, lineHeight: 22, textAlign: 'center', marginBottom: spacing.sm },
  wand: { position: 'absolute', right: spacing.lg, bottom: spacing.md, flexDirection: 'row', gap: spacing.md },
  dailyBar: { gap: spacing.sm, paddingHorizontal: spacing.lg, paddingTop: spacing.md, backgroundColor: colors.tray },
  dailyText: { color: colors.textMuted, fontSize: 13, textAlign: 'center' },
  missing: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.lg, padding: spacing.xl },
  missingText: { color: colors.textMuted, fontSize: 16 },
});
