// hooks/useOwnerProfile.ts — the portfolio owner's public profile, plus
// (for the owner) avatar/cover uploading with an instant local preview.
import { useCallback, useState } from 'react';
import { Alert } from 'react-native';
import { useFocusEffect } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import api from '../api/config';
import { PublicProfile } from '../types/profile';

export type ImageKind = 'avatar' | 'cover';

export function useOwnerProfile() {
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState<Record<ImageKind, boolean>>({ avatar: false, cover: false });

  const reload = useCallback(async () => {
    try {
      const res = await api.get<PublicProfile>('/api/profiles/owner');
      setProfile(res.data);
      setError('');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Could not load the profile.');
    }
  }, []);

  // Refetch on focus so edits made on the Edit Profile screen show up.
  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload])
  );

  const pickAndUpload = useCallback(
    async (kind: ImageKind) => {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Permission needed', 'Allow photo library access to change your picture.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: kind === 'avatar' ? [1, 1] : [16, 9],
        quality: 0.8,
      });
      if (result.canceled) return;

      const asset = result.assets[0];
      const field = kind === 'avatar' ? 'avatarUrl' : 'coverUrl';
      const previous = profile?.[field] ?? '';

      // Show the picked image right away; roll back if the upload fails.
      setProfile(p => (p ? { ...p, [field]: asset.uri } : p));
      setUploading(u => ({ ...u, [kind]: true }));

      try {
        const form = new FormData();
        form.append(kind, {
          uri: asset.uri,
          name: asset.fileName ?? `${kind}-${Date.now()}.jpg`,
          type: asset.mimeType ?? 'image/jpeg',
        } as any);
        const res = await api.post<{ profile: PublicProfile }>(`/api/upload/${kind}`, form, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        setProfile(res.data.profile);
      } catch (err: any) {
        setProfile(p => (p ? { ...p, [field]: previous } : p));
        Alert.alert('Upload failed', err.response?.data?.error || 'Please try again.');
      } finally {
        setUploading(u => ({ ...u, [kind]: false }));
      }
    },
    [profile]
  );

  return { profile, error, reload, uploading, pickAndUpload };
}
