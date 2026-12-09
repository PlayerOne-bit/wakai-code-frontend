// components/Profile/ProfileHeader.tsx — the owner's profile banner at the
// top of the portfolio. Always on its dark maroon look, in both themes.
import React, { useState } from 'react';
import { View, Text, Image, StyleSheet, Share, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeInUp,
  FadeOutUp,
  LinearTransition,
  ZoomIn,
  useAnimatedStyle,
  withSpring,
} from 'react-native-reanimated';
import PressableScale from '../ui/PressableScale';
import Skeleton from '../ui/Skeleton';
import AnimatedNumber from '../ui/AnimatedNumber';
import { staggerDelay } from '../../constants/theme';
import { PublicProfile } from '../../types/profile';

const ACCENT = '#e0455f';
const AVATAR_SIZE = 84;
const COVER_HEIGHT = 130;

type ProfileHeaderProps = {
  profile: PublicProfile | null;
  /** Owner view: edit buttons instead of Donate/Message. */
  editable?: boolean;
  uploading?: { avatar: boolean; cover: boolean };
  onDonate?: () => void;
  onMessage?: () => void;
  onEditProfile?: () => void;
  onChangeCover?: () => void;
  onChangeAvatar?: () => void;
};

function UploadOverlay({ round }: { round?: boolean }) {
  return (
    <Animated.View
      entering={FadeIn.duration(150)}
      style={[StyleSheet.absoluteFill, styles.uploadOverlay, round && { borderRadius: AVATAR_SIZE / 2 }]}
    >
      <ActivityIndicator color="#fff" />
    </Animated.View>
  );
}

export default function ProfileHeader({
  profile,
  editable = false,
  uploading = { avatar: false, cover: false },
  onDonate,
  onMessage,
  onEditProfile,
  onChangeCover,
  onChangeAvatar,
}: ProfileHeaderProps) {
  const [expanded, setExpanded] = useState(false);

  const chevronStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: withSpring(expanded ? '180deg' : '0deg', { damping: 14 }) }],
  }));

  const name = profile?.displayName || profile?.username || '';
  const hasDetails = !!profile && (profile.bio.length > 0 || profile.stats.length > 0);

  async function handleShare() {
    if (!profile) return;
    await Share.share({
      message: `Check out ${name}'s portfolio on Wakai One${profile.roles.length ? ` — ${profile.roles.join(' · ')}` : ''}.`,
    }).catch(() => {});
  }

  return (
    <Animated.View style={styles.container} layout={LinearTransition.springify().damping(18)}>
      {/* Cover photo / gradient banner */}
      <View style={styles.coverWrapper}>
        {profile?.coverUrl ? (
          <Animated.Image
            key={profile.coverUrl}
            entering={FadeIn.duration(400)}
            source={{ uri: profile.coverUrl }}
            style={styles.cover}
          />
        ) : (
          <LinearGradient
            colors={['#0a0a0a', '#4a0f0f', '#8a1c1c']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.cover}
          />
        )}
        {uploading.cover && <UploadOverlay />}

        {editable && (
          <PressableScale
            style={styles.coverEditButton}
            onPress={onChangeCover}
            disabled={uploading.cover}
            scaleTo={0.85}
            haptic
          >
            <Ionicons name="camera" size={16} color="#fff" />
          </PressableScale>
        )}
      </View>

      <View style={styles.content}>
        {/* Avatar — pulled upward to straddle the seam */}
        <Animated.View entering={ZoomIn.delay(100).springify().damping(12)} style={styles.avatarWrapper}>
          <View style={styles.avatar}>
            {profile?.avatarUrl ? (
              <Image key={profile.avatarUrl} source={{ uri: profile.avatarUrl }} style={styles.avatarImage} />
            ) : profile ? (
              <Text style={styles.avatarInitial}>{name.charAt(0).toUpperCase()}</Text>
            ) : (
              <Ionicons name="person" size={42} color="#8a8a8a" />
            )}
            {uploading.avatar && <UploadOverlay round />}
          </View>
          {editable && (
            <PressableScale
              style={styles.avatarEditButton}
              onPress={onChangeAvatar}
              disabled={uploading.avatar}
              scaleTo={0.85}
              haptic
            >
              <Ionicons name="camera" size={13} color="#2b0a0a" />
            </PressableScale>
          )}
        </Animated.View>

        {profile ? (
          <>
            <Animated.Text entering={FadeInUp.delay(180).duration(400)} style={styles.name}>
              {name}
            </Animated.Text>
            <Animated.Text entering={FadeInUp.delay(240).duration(400)} style={styles.subtitle}>
              @{profile.username}
              {profile.roles.length > 0 ? ` · ${profile.roles.join(' · ')}` : ''}
            </Animated.Text>
          </>
        ) : (
          <View style={{ alignItems: 'center' }}>
            <Skeleton style={{ width: 150, height: 20, opacity: 0.25 }} />
            <Skeleton style={{ width: 210, height: 12, marginTop: 8, opacity: 0.2 }} />
          </View>
        )}

        <Animated.View entering={FadeInUp.delay(300).duration(400)} style={styles.buttonRow}>
          {editable ? (
            <PressableScale style={styles.donateButton} onPress={onEditProfile} haptic>
              <Ionicons name="create-outline" size={16} color="#2b0a0a" />
              <Text style={styles.donateButtonText}>Edit profile</Text>
            </PressableScale>
          ) : (
            <>
              {profile?.donateUrl ? (
                <PressableScale style={styles.donateButton} onPress={onDonate} haptic>
                  <Ionicons name="heart" size={16} color="#2b0a0a" />
                  <Text style={styles.donateButtonText}>Donate</Text>
                </PressableScale>
              ) : null}
              {/* Message becomes the main button when there's no Donate */}
              <PressableScale
                style={profile?.donateUrl ? styles.secondaryButton : styles.donateButton}
                haptic
                onPress={onMessage}
              >
                {!profile?.donateUrl && <Ionicons name="chatbubble" size={15} color="#2b0a0a" />}
                <Text style={profile?.donateUrl ? styles.secondaryButtonText : styles.donateButtonText}>Message</Text>
              </PressableScale>
            </>
          )}
          <PressableScale style={styles.secondaryButton} haptic onPress={handleShare}>
            <Ionicons name="share-outline" size={15} color="#fff" />
          </PressableScale>
        </Animated.View>

        {hasDetails ? (
          <PressableScale style={styles.dropdownToggle} onPress={() => setExpanded(e => !e)} hitSlop={8}>
            <Text style={styles.dropdownToggleText}>{expanded ? 'Hide details' : 'About & stats'}</Text>
            <Animated.View style={chevronStyle}>
              <Ionicons name="chevron-down" size={16} color="#e5b8b8" />
            </Animated.View>
          </PressableScale>
        ) : editable && profile ? (
          <PressableScale style={styles.dropdownToggle} onPress={onEditProfile} hitSlop={8}>
            <Ionicons name="add-circle-outline" size={15} color="#e5b8b8" />
            <Text style={[styles.dropdownToggleText, { marginLeft: 4 }]}>Add a bio and highlights</Text>
          </PressableScale>
        ) : null}

        {expanded && hasDetails && profile && (
          <Animated.View entering={FadeIn.duration(250)} exiting={FadeOutUp.duration(180)} style={styles.details}>
            {profile.stats.length > 0 && (
              <View style={styles.statsRow}>
                {profile.stats.map((stat, i) => (
                  <Animated.View
                    key={`${stat.label}-${i}`}
                    entering={FadeInDown.delay(staggerDelay(i, 70)).springify().damping(14)}
                    style={styles.statBlock}
                  >
                    <AnimatedNumber value={stat.value} duration={700} style={styles.statValue} />
                    <Text style={styles.statLabel}>{stat.label}</Text>
                  </Animated.View>
                ))}
              </View>
            )}

            {profile.bio.length > 0 && (
              <>
                <Animated.Text entering={FadeIn.delay(200)} style={styles.aboutHeading}>About Me</Animated.Text>
                <Animated.Text entering={FadeIn.delay(260)} style={styles.aboutText}>{profile.bio}</Animated.Text>
              </>
            )}
          </Animated.View>
        )}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: { backgroundColor: '#2b0a0a' },

  coverWrapper: { height: COVER_HEIGHT, width: '100%' },
  cover: { width: '100%', height: '100%' },
  coverEditButton: {
    position: 'absolute',
    top: 12,
    right: 12,
    backgroundColor: 'rgba(0,0,0,0.4)',
    padding: 8,
    borderRadius: 20,
  },
  uploadOverlay: {
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
  },

  content: {
    alignItems: 'center',
    paddingBottom: 16,
    paddingHorizontal: 20,
  },

  // Pulls the avatar up by half its own height, so half sits over
  // the cover and half sits over the content background below it
  avatarWrapper: {
    marginTop: -(AVATAR_SIZE / 2),
    marginBottom: 10,
  },
  avatar: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    borderRadius: AVATAR_SIZE / 2,
    backgroundColor: '#5a1a24',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#2b0a0a', // matches content bg, reads as a clean ring
    overflow: 'hidden',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  avatarInitial: { color: '#fff', fontSize: 34, fontWeight: '800' },
  avatarEditButton: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: '#fff',
    width: 26,
    height: 26,
    borderRadius: 13,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#2b0a0a',
  },

  name: { fontSize: 20, fontWeight: '700', color: '#fff' },
  subtitle: { fontSize: 13, color: '#e5b8b8', marginTop: 4, textAlign: 'center' },
  buttonRow: { flexDirection: 'row', marginTop: 16 },
  donateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: ACCENT,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 8,
  },
  donateButtonText: { color: '#2b0a0a', fontWeight: '700', marginLeft: 6, fontSize: 13 },
  secondaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 8,
  },
  secondaryButtonText: { color: '#fff', fontSize: 13, fontWeight: '600' },
  dropdownToggle: { flexDirection: 'row', alignItems: 'center', marginTop: 18 },
  dropdownToggleText: { color: '#e5b8b8', fontSize: 13, marginRight: 4 },
  details: { width: '100%', marginTop: 14 },
  statsRow: { flexDirection: 'row', justifyContent: 'space-around', marginBottom: 16 },
  statBlock: { alignItems: 'center', flex: 1 },
  statValue: { fontSize: 18, fontWeight: '700', color: '#fff' },
  statLabel: { fontSize: 10, color: '#e5b8b8', marginTop: 2, textTransform: 'uppercase', textAlign: 'center', letterSpacing: 0.4 },
  aboutHeading: { fontSize: 13, fontWeight: '700', color: '#fff', marginBottom: 6 },
  aboutText: { fontSize: 13, color: '#e5b8b8', lineHeight: 19 },
});
