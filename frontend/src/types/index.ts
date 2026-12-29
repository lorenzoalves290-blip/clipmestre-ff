export type ModuleId =
  | 'dashboard'
  | 'editor'
  | 'seo'
  | 'thumbnail'
  | 'youtube'
  | 'library'
  | 'settings';

export interface User {
  id: string;
  name: string;
  email: string;
  defaultLanguage: string;
  defaultPrivacy: string;
  subtitleColor: string;
  youtubeConnected: boolean;
  googleEmail?: string | null;
}

export interface VideoItem {
  id: string;
  title: string;
  originalName: string;
  processedPath: string | null;
  status: 'uploaded' | 'processing' | 'ready' | 'error';
  errorMessage: string | null;
  durationSec: number | null;
  processedDuration: number | null;
  silenceRemovedSec: number | null;
  transcriptSrt: string | null;
  createdAt: string;
}

export interface SeoResult {
  id: string;
  topic: string;
  titles: string[];
  description: string;
  hashtags: string[];
  tags: string[];
  keywords: string[];
  createdAt: string;
}

export interface ThumbnailItem {
  id: string;
  titleText: string;
  style: string;
  prompt: string | null;
  createdAt: string;
}

export interface YouTubeChannel {
  id: string;
  title: string;
  thumbnail: string;
  subscribers: number;
  views: number;
}

export interface YouTubePublication {
  id: string;
  videoId: string | null;
  thumbnailId: string | null;
  channelId: string;
  channelTitle: string;
  youtubeVideoId: string;
  title: string;
  description: string;
  tagsJson: string;
  privacyStatus: 'public' | 'private' | 'unlisted';
  scheduledAt: string | null;
  status: string;
  createdAt: string;
}