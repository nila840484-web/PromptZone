import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { ADMIN_EMAIL } from '../constants/appConfig';
import {
  DEFAULT_MONETIZATION_CONFIG,
  DEFAULT_RELEASE_CONFIG,
  STARTER_CATEGORIES,
  STARTER_PROMPTS,
} from '../data/starterData';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { AppReleaseConfig, CategoryItem, MonetizationConfig, PromptItem } from '../types/prompt';

function sanitizeId(raw: string): string {
  const clean = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
  return clean || `item-${Date.now()}`;
}

export function subscribePrompts(
  onData: (prompts: PromptItem[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!db) {
    onData([]);
    return () => {};
  }
  const path = 'prompts';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(250));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: PromptItem[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          type: d.type === 'video' ? 'video' : 'image',
          title: String(d.title ?? ''),
          promptText: String(d.promptText ?? ''),
          category: String(d.category ?? 'Trending'),
          tags: Array.isArray(d.tags) ? d.tags.map(String) : [],
          imageUrl: String(d.imageUrl ?? ''),
          videoUrl: d.videoUrl ? String(d.videoUrl) : undefined,
          hasReference: Boolean(d.hasReference),
          referenceCount: Number(d.referenceCount ?? 0),
          duration: d.duration ? String(d.duration) : undefined,
          aspectRatio: (d.aspectRatio as PromptItem['aspectRatio']) || '3:4',
          savesCount: Number(d.savesCount ?? 0),
          isTrending: Boolean(d.isTrending),
          isNew: Boolean(d.isNew),
          isVip: Boolean(d.isVip),
          authorEmail: String(d.authorEmail ?? ADMIN_EMAIL),
          createdAt: d.createdAt,
          updatedAt: d.updatedAt,
        };
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    }
  );
}

export function subscribeCategories(
  onData: (categories: CategoryItem[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!db) {
    onData([]);
    return () => {};
  }
  const path = 'categories';
  const q = query(collection(db, path), orderBy('order', 'asc'), limit(40));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: CategoryItem[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          name: String(d.name ?? ''),
          slug: String(d.slug ?? docSnap.id),
          thumbnailUrl: String(d.thumbnailUrl ?? ''),
          order: Number(d.order ?? 0),
        };
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    }
  );
}

export function subscribeReleaseConfig(
  onData: (config: AppReleaseConfig | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!db) {
    onData(null);
    return () => {};
  }
  const path = 'appConfig/release';
  const ref = doc(db, 'appConfig', 'release');
  return onSnapshot(
    ref,
    (snapshot) => {
      if (!snapshot.exists()) {
        onData(null);
        return;
      }
      const d = snapshot.data();
      onData({
        currentVersion: String(d.currentVersion ?? DEFAULT_RELEASE_CONFIG.currentVersion),
        versionCode: Number(d.versionCode ?? DEFAULT_RELEASE_CONFIG.versionCode),
        apkDownloadUrl: String(d.apkDownloadUrl ?? DEFAULT_RELEASE_CONFIG.apkDownloadUrl),
        apkSizeLabel: d.apkSizeLabel ? String(d.apkSizeLabel) : undefined,
        releaseNotes: String(d.releaseNotes ?? DEFAULT_RELEASE_CONFIG.releaseNotes),
        forceUpdate: Boolean(d.forceUpdate),
        updateMode: d.updateMode === 'ota' ? 'ota' : 'apk',
        updatedBy: String(d.updatedBy ?? ADMIN_EMAIL),
        updatedAt: d.updatedAt,
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    }
  );
}

export async function savePrompt(
  prompt: Omit<PromptItem, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const id = existingId ? sanitizeId(existingId) : sanitizeId(`${prompt.type}-${prompt.title}-${Date.now()}`);
  const path = `prompts/${id}`;
  const cleanTags = prompt.tags
    .map((t) => t.trim().slice(0, 32))
    .filter(Boolean)
    .slice(0, 8);

  const basePayload: Record<string, unknown> = {
    type: prompt.type,
    title: prompt.title.trim().slice(0, 140),
    promptText: prompt.promptText.trim().slice(0, 4000),
    category: prompt.category.trim().slice(0, 60),
    tags: cleanTags,
    imageUrl: prompt.imageUrl.trim().slice(0, 1000),
    hasReference: Boolean(prompt.hasReference),
    referenceCount: Math.max(0, Math.min(5, Math.floor(prompt.referenceCount || 0))),
    aspectRatio: prompt.aspectRatio,
    savesCount: Math.max(0, Math.min(10000000, Math.floor(prompt.savesCount || 0))),
    isTrending: Boolean(prompt.isTrending),
    isNew: Boolean(prompt.isNew),
    isVip: Boolean(prompt.isVip),
    authorEmail: prompt.authorEmail.trim().slice(0, 120),
    updatedAt: serverTimestamp(),
  };

  if (prompt.videoUrl && prompt.videoUrl.trim()) {
    basePayload.videoUrl = prompt.videoUrl.trim().slice(0, 1000);
  }
  if (prompt.duration && prompt.duration.trim()) {
    basePayload.duration = prompt.duration.trim().slice(0, 40);
  }

  try {
    const ref = doc(db, 'prompts', id);
    if (existingId) {
      await updateDoc(ref, basePayload);
    } else {
      await setDoc(ref, {
        ...basePayload,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function removePrompt(promptId: string): Promise<void> {
  const path = `prompts/${promptId}`;
  try {
    await deleteDoc(doc(db, 'prompts', promptId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveCategory(
  category: Omit<CategoryItem, 'id'>,
  existingId?: string
): Promise<string> {
  const slug = sanitizeId(category.slug || category.name).slice(0, 60);
  const id = existingId ? sanitizeId(existingId) : `cat-${slug}-${Date.now()}`;
  const path = `categories/${id}`;

  const basePayload = {
    name: category.name.trim().slice(0, 60),
    slug,
    thumbnailUrl: category.thumbnailUrl.trim().slice(0, 1000),
    order: Math.max(0, Math.min(1000, Math.floor(category.order || 0))),
    updatedAt: serverTimestamp(),
  };

  try {
    const ref = doc(db, 'categories', id);
    if (existingId) {
      await updateDoc(ref, basePayload);
    } else {
      await setDoc(ref, {
        ...basePayload,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function removeCategory(categoryId: string): Promise<void> {
  const path = `categories/${categoryId}`;
  try {
    await deleteDoc(doc(db, 'categories', categoryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveReleaseConfig(config: Omit<AppReleaseConfig, 'updatedAt'>): Promise<void> {
  const path = 'appConfig/release';
  const payload: Record<string, unknown> = {
    currentVersion: config.currentVersion.trim().slice(0, 32),
    versionCode: Math.max(1, Math.min(1000000, Math.floor(config.versionCode))),
    apkDownloadUrl: config.apkDownloadUrl.trim().slice(0, 1000),
    releaseNotes: config.releaseNotes.trim().slice(0, 1000),
    forceUpdate: Boolean(config.forceUpdate),
    updateMode: config.updateMode === 'ota' ? 'ota' : 'apk',
    updatedBy: config.updatedBy.trim().slice(0, 120),
    updatedAt: serverTimestamp(),
  };

  if (config.apkSizeLabel && config.apkSizeLabel.trim()) {
    payload.apkSizeLabel = config.apkSizeLabel.trim().slice(0, 32);
  }

  try {
    await setDoc(doc(db, 'appConfig', 'release'), payload, { merge: false });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function seedStarterCatalog(adminEmail: string): Promise<void> {
  try {
    const batch = writeBatch(db);

    for (const cat of STARTER_CATEGORIES) {
      batch.set(doc(db, 'categories', cat.id), {
        name: cat.name,
        slug: cat.slug,
        thumbnailUrl: cat.thumbnailUrl,
        order: cat.order,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const p of STARTER_PROMPTS) {
      const payload: Record<string, unknown> = {
        type: p.type,
        title: p.title,
        promptText: p.promptText,
        category: p.category,
        tags: p.tags,
        imageUrl: p.imageUrl,
        hasReference: p.hasReference,
        referenceCount: p.referenceCount,
        aspectRatio: p.aspectRatio,
        savesCount: p.savesCount,
        isTrending: p.isTrending,
        isNew: p.isNew,
        isVip: Boolean(p.isVip),
        authorEmail: adminEmail,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (p.duration) payload.duration = p.duration;
      if (p.videoUrl) payload.videoUrl = p.videoUrl;
      batch.set(doc(db, 'prompts', p.id), payload);
    }

    batch.set(doc(db, 'appConfig', 'release'), {
      currentVersion: DEFAULT_RELEASE_CONFIG.currentVersion,
      versionCode: DEFAULT_RELEASE_CONFIG.versionCode,
      apkDownloadUrl: DEFAULT_RELEASE_CONFIG.apkDownloadUrl,
      apkSizeLabel: DEFAULT_RELEASE_CONFIG.apkSizeLabel || '12.4 MB',
      releaseNotes: DEFAULT_RELEASE_CONFIG.releaseNotes,
      forceUpdate: DEFAULT_RELEASE_CONFIG.forceUpdate,
      updateMode: DEFAULT_RELEASE_CONFIG.updateMode,
      updatedBy: adminEmail,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch-seed');
  }
}

export function subscribeMonetizationConfig(
  onData: (config: MonetizationConfig | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!db) {
    onData(null);
    return () => {};
  }
  const path = 'monetization/adsterra';
  const ref = doc(db, 'monetization', 'adsterra');
  return onSnapshot(
    ref,
    (snapshot) => {
      if (!snapshot.exists()) {
        onData(null);
        return;
      }
      const d = snapshot.data();
      onData({
        enabled: Boolean(d.enabled),
        directLinkUrl: String(d.directLinkUrl ?? ''),
        waitSeconds: Math.max(3, Math.min(30, Math.floor(Number(d.waitSeconds ?? 6)))),
        unlockDurationHours: Math.max(
          1,
          Math.min(720, Math.floor(Number(d.unlockDurationHours ?? 24)))
        ),
        updatedBy: String(d.updatedBy ?? ADMIN_EMAIL),
        updatedAt: d.updatedAt,
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    }
  );
}

export async function saveMonetizationConfig(
  config: Omit<MonetizationConfig, 'updatedAt'>
): Promise<void> {
  const path = 'monetization/adsterra';
  const payload = {
    enabled: Boolean(config.enabled),
    directLinkUrl: config.directLinkUrl.trim().slice(0, 1000),
    waitSeconds: Math.max(3, Math.min(30, Math.floor(config.waitSeconds || 6))),
    unlockDurationHours: Math.max(1, Math.min(720, Math.floor(config.unlockDurationHours || 24))),
    updatedBy: config.updatedBy.trim().slice(0, 120),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'monetization', 'adsterra'), payload, { merge: false });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function bulkImportPromptsToCloud(
  prompts: PromptItem[],
  categories: CategoryItem[],
  adminEmail: string,
  onProgress?: (completed: number, total: number) => void
): Promise<{ importedPrompts: number; importedCategories: number }> {
  if (!db) {
    throw new Error('Firebase Firestore is not initialized.');
  }

  let importedCategories = 0;
  if (categories.length > 0) {
    const catBatch = writeBatch(db);
    for (const cat of categories.slice(0, 40)) {
      const catId = sanitizeId(cat.id || `cat-${cat.slug || cat.name}`).slice(0, 100);
      catBatch.set(doc(db, 'categories', catId), {
        name: cat.name.trim().slice(0, 60),
        slug: sanitizeId(cat.slug || cat.name).slice(0, 60),
        thumbnailUrl: cat.thumbnailUrl.trim().slice(0, 1000),
        order: Math.max(0, Math.min(1000, Math.floor(cat.order || 0))),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      importedCategories++;
    }
    try {
      await catBatch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'categories-bulk');
    }
  }

  const CHUNK_SIZE = 40;
  let importedPrompts = 0;

  for (let i = 0; i < prompts.length; i += CHUNK_SIZE) {
    const chunk = prompts.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);

    for (const p of chunk) {
      const docId = sanitizeId(p.id || `${p.type}-${p.title}-${Date.now()}`);
      const cleanTags = (p.tags || [])
        .map((t) => String(t).trim().slice(0, 32))
        .filter(Boolean)
        .slice(0, 8);

      const safePromptText =
        p.promptText.trim().length >= 10
          ? p.promptText.trim().slice(0, 4000)
          : `${p.promptText.trim()} (AI Prompt)`.slice(0, 4000);

      const payload: Record<string, unknown> = {
        type: p.type === 'video' ? 'video' : 'image',
        title: (p.title.trim() || 'Untitled Prompt').slice(0, 140),
        promptText: safePromptText,
        category: (p.category.trim() || 'Portrait').slice(0, 60),
        tags: cleanTags,
        imageUrl: p.imageUrl.trim().slice(0, 1000),
        hasReference: Boolean(p.hasReference),
        referenceCount: p.hasReference
          ? Math.max(1, Math.min(5, Math.floor(p.referenceCount || 1)))
          : 0,
        aspectRatio: p.aspectRatio || '3:4',
        savesCount: Math.max(0, Math.min(10000000, Math.floor(p.savesCount || 0))),
        isTrending: Boolean(p.isTrending),
        isNew: Boolean(p.isNew),
        isVip: Boolean(p.isVip),
        authorEmail: (adminEmail || ADMIN_EMAIL).trim().slice(0, 120),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      if (p.videoUrl && p.videoUrl.trim()) {
        payload.videoUrl = p.videoUrl.trim().slice(0, 1000);
      }
      if (p.type === 'video' && p.duration && p.duration.trim()) {
        payload.duration = p.duration.trim().slice(0, 40);
      }

      batch.set(doc(db, 'prompts', docId), payload);
    }

    try {
      await batch.commit();
      importedPrompts += chunk.length;
      if (onProgress) onProgress(importedPrompts, prompts.length);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `prompts-bulk-${i}`);
    }
  }

  return { importedPrompts, importedCategories };
}

export async function bulkImportPromptsToCloud(
  prompts: PromptItem[],
  categories: CategoryItem[],
  adminEmail: string,
  onProgress?: (completed: number, total: number) => void
): Promise<{ importedPrompts: number; importedCategories: number }> {
  if (!db) {
    throw new Error('Firebase Firestore is not initialized.');
  }

  let importedCategories = 0;
  if (categories.length > 0) {
    const catBatch = writeBatch(db);
    for (const cat of categories.slice(0, 40)) {
      const catId = sanitizeId(cat.id || `cat-${cat.slug || cat.name}`).slice(0, 100);
      catBatch.set(doc(db, 'categories', catId), {
        name: cat.name.trim().slice(0, 60),
        slug: sanitizeId(cat.slug || cat.name).slice(0, 60),
        thumbnailUrl: cat.thumbnailUrl.trim().slice(0, 1000),
        order: Math.max(0, Math.min(1000, Math.floor(cat.order || 0))),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      importedCategories++;
    }
    try {
      await catBatch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'categories-bulk');
    }
  }

  const CHUNK_SIZE = 40;
  let importedPrompts = 0;

  for (let i = 0; i < prompts.length; i += CHUNK_SIZE) {
    const chunk = prompts.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);

    for (const p of chunk) {
      const docId = sanitizeId(p.id || `${p.type}-${p.title}-${Date.now()}`);
      const cleanTags = (p.tags || [])
        .map((t) => String(t).trim().slice(0, 32))
        .filter(Boolean)
        .slice(0, 8);

      const safePromptText =
        p.promptText.trim().length >= 10
          ? p.promptText.trim().slice(0, 4000)
          : `${p.promptText.trim()} (AI Prompt)`.slice(0, 4000);

      const payload: Record<string, unknown> = {
        type: p.type === 'video' ? 'video' : 'image',
        title: (p.title.trim() || 'Untitled Prompt').slice(0, 140),
        promptText: safePromptText,
        category: (p.category.trim() || 'Portrait').slice(0, 60),
        tags: cleanTags,
        imageUrl: p.imageUrl.trim().slice(0, 1000),
        hasReference: Boolean(p.hasReference),
        referenceCount: p.hasReference
          ? Math.max(1, Math.min(5, Math.floor(p.referenceCount || 1)))
          : 0,
        aspectRatio: p.aspectRatio || '3:4',
        savesCount: Math.max(0, Math.min(10000000, Math.floor(p.savesCount || 0))),
        isTrending: Boolean(p.isTrending),
        isNew: Boolean(p.isNew),
        isVip: Boolean(p.isVip),
        authorEmail: (adminEmail || ADMIN_EMAIL).trim().slice(0, 120),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      if (p.videoUrl && p.videoUrl.trim()) {
        payload.videoUrl = p.videoUrl.trim().slice(0, 1000);
      }
      if (p.type === 'video' && p.duration && p.duration.trim()) {
        payload.duration = p.duration.trim().slice(0, 40);
      }

      batch.set(doc(db, 'prompts', docId), payload);
    }

    try {
      await batch.commit();
      importedPrompts += chunk.length;
      if (onProgress) onProgress(importedPrompts, prompts.length);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `prompts-bulk-${i}`);
    }
  }

  return { importedPrompts, importedCategories };
}

export { DEFAULT_MONETIZATION_CONFIG };
