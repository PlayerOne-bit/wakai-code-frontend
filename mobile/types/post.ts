// types/post.ts — shape of /api/posts documents

export const POST_CATEGORIES = ['Design', 'Code', 'Art', 'Photography', 'Other'] as const;
export type PostCategory = (typeof POST_CATEGORIES)[number];

export type PostComment = {
  _id: string;
  authorId: string;
  authorName: string;
  text: string;
  createdAt: string;
};

export type PostMedia = {
  _id?: string;
  url: string;
  type: 'image' | 'video' | 'file';
  fileName: string;
};

export type PostDoc = {
  _id: string;
  title: string;
  description?: string;
  imageUrl?: string; // legacy single-image posts
  media?: PostMedia[];
  category: string;
  likes?: string[];
  comments?: PostComment[];
  createdAt: string;
};

// Legacy posts only have imageUrl; newer ones use the media array.
export function mediaOf(post: PostDoc): PostMedia[] {
  if (post.media && post.media.length > 0) return post.media;
  if (post.imageUrl) return [{ url: post.imageUrl, type: 'image', fileName: 'image' }];
  return [];
}
