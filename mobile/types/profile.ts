// types/profile.ts — shape of GET /api/profiles/owner (Profile.toPublic)

export type ProfileStat = { label: string; value: number };

export type PublicProfile = {
  username: string;
  displayName: string;
  avatarUrl: string;
  coverUrl: string;
  bio: string;
  roles: string[];
  stats: ProfileStat[];
  /** https link for the Donate button; '' when not set */
  donateUrl: string;
};
