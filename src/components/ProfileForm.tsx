import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors, spacing } from '../constants/theme';
import { decodeAvatar, encodeAvatar, isAvatarCode, randomAvatar } from '../lib/avatar';
import { badgeById, knownBadges, showBadges } from '../lib/badges';
import { useT } from '../lib/i18n/useT';
import { saveProfile, socialError } from '../lib/social';
import { useTierStore } from '../store/useTierStore';
import { Avatar } from './Avatar';
import { AvatarEditor } from './AvatarEditor';
import { AvatarWithBadges } from './BadgeIcon';
import { Clickable } from './Clickable';
import { BadgeSlots } from './profile/BadgeSlots';
import { Button, Field } from './ui';

type Props = {
  /** Called once the profile is saved online. */
  onSaved: () => void;
  submitLabel?: string;
};

/**
 * The player's profile: creates it (pseudo and avatar), or edits it (pseudo and the
 * 3 badges pinned on the avatar; the wardrobe has its own button on Profil).
 */
export function ProfileForm({ onSaved, submitLabel }: Props) {
  const { t } = useT();
  const profile = useTierStore((s) => s.profile);
  const [pseudo, setPseudo] = useState(profile?.pseudo ?? '');
  // Profiles made before drawn avatars start from a random look.
  const [avatar, setAvatar] = useState(() => (profile && isAvatarCode(profile.avatar) ? profile.avatar : encodeAvatar(randomAvatar())));
  const [editing, setEditing] = useState(false);
  // A new editor at each opening, starting from the current look.
  const [session, setSession] = useState(0);
  const edit = () => {
    setSession((n) => n + 1);
    setEditing(true);
  };
  const config = useMemo(() => decodeAvatar(avatar), [avatar]);
  // Badges of older versions of the app are left out of the slots.
  const [badges, setBadges] = useState(() => useTierStore.getState().shownBadges.filter((id) => badgeById(id)));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // An avatar drawn before choosing a pseudo: the pseudo is asked for, or the look is lost.
  const [needPseudo, setNeedPseudo] = useState(false);
  const valid = pseudo.trim().length >= 2;

  const submit = async (look = avatar) => {
    setBusy(true);
    setError(null);
    // Badges stay on this phone first: they are saved even offline.
    if (profile) showBadges(badges);
    try {
      await saveProfile(pseudo, look);
      onSaved();
    } catch (e) {
      setError(socialError(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ gap: spacing.lg }}>
      <View style={styles.preview}>
        {profile ? (
          // Editing: the badges chosen below, pinned live; the look is changed in the wardrobe.
          <AvatarWithBadges avatar={avatar} seed={profile.id} size={112} badges={knownBadges(badges)} />
        ) : (
          <Clickable
            accessibilityRole="button"
            accessibilityLabel={t('social.customizeAvatar')}
            onPress={edit}
            style={({ pressed }) => [pressed && { opacity: 0.85 }]}
          >
            <Avatar avatar={avatar} seed={pseudo.trim() || '?'} size={112} />
            <View style={styles.editBadge}>
              <Ionicons name="color-palette" size={16} color={colors.primaryText} />
            </View>
          </Clickable>
        )}
        <Text style={styles.name} numberOfLines={1}>
          {pseudo.trim() || t('social.yourPseudo')}
          <Text style={styles.tag}>{profile ? ` #${profile.tag}` : ' #····'}</Text>
        </Text>
        {profile ? null : <Text style={styles.hint}>{t('social.tagHint')}</Text>}
      </View>
      <Field
        // Mounted again when the pseudo is asked for, to take the focus.
        key={needPseudo ? 'asked' : 'idle'}
        autoFocus={needPseudo}
        label={t('social.pseudo')}
        value={pseudo}
        onChangeText={setPseudo}
        placeholder={t('social.pseudoPlaceholder')}
        maxLength={20}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="done"
      />
      {profile ? (
        <BadgeSlots value={badges} onChange={setBadges} />
      ) : (
        <Button variant="secondary" icon="color-palette-outline" label={t('social.customizeAvatar')} onPress={edit} />
      )}
      {needPseudo && !valid ? <Text style={styles.error}>{t('social.pseudoToSave')}</Text> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Button
        label={busy ? t('social.saving') : (submitLabel ?? (profile ? t('social.save') : t('social.createProfile')))}
        icon="checkmark"
        disabled={!valid || busy}
        onPress={() => submit()}
      />
      <AvatarEditor
        key={session}
        visible={editing}
        initial={config}
        onClose={() => setEditing(false)}
        onDone={(c) => {
          const look = encodeAvatar(c);
          setAvatar(look);
          setEditing(false);
          // A new profile is created as soon as its avatar is done, if it has its pseudo.
          if (profile) return;
          if (valid) submit(look);
          else setNeedPseudo(true);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  preview: { alignItems: 'center', gap: spacing.sm },
  name: { color: colors.text, fontSize: 22, fontWeight: '800', maxWidth: '100%' },
  tag: { color: colors.textMuted, fontWeight: '600' },
  hint: { color: colors.textMuted, fontSize: 13, textAlign: 'center', lineHeight: 18 },
  editBadge: {
    position: 'absolute',
    right: 2,
    bottom: 2,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.primary,
    borderWidth: 3,
    borderColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  error: { color: colors.danger, fontSize: 14, textAlign: 'center' },
});
