export type PromptType = 'image' | 'video';
export type AspectRatio = '3:4' | '9:16' | '1:1' | '16:9';
export type UpdateMode = 'apk' | 'ota';

export interface PromptItem {
  id: string;
  type: PromptType;
  title: string;
  promptText: string;
  category: string;
  tags: string[];
  imageUrl: string;
  videoUrl?: string;
  hasReference: boolean;
  referenceCount: number;
  duration?: string;
  aspectRatio: AspectRatio;
  savesCount: number;
  isTrending: boolean;
  isNew: boolean;
  isVip?: boolean;
  authorEmail: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CategoryItem {
  id: string;
  name: string;
  slug: string;
  thumbnailUrl: string;
  order: number;
}

export interface AppReleaseConfig {
  currentVersion: string;
  versionCode: number;
  apkDownloadUrl: string;
  apkSizeLabel?: string;
  releaseNotes: string;
  forceUpdate: boolean;
  updateMode: UpdateMode;
  updatedBy: string;
  updatedAt?: unknown;
}

export interface MonetizationConfig {
  enabled: boolean;
  directLinkUrl: string;
  waitSeconds: number;
  unlockDurationHours: number;
  updatedBy: string;
  updatedAt?: unknown;
}

export type AppRoute = 'landing' | 'app' | 'admin';
export type MobileTab = 'image' | 'video' | 'saved' | 'more';
