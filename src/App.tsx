/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { AdminPanel } from './components/AdminPanel';
import { CinematicSplash } from './components/CinematicSplash';
import { ErrorBoundary } from './components/ErrorBoundary';
import { MarketingWebsite } from './components/MarketingWebsite';
import { MobileAppShell } from './components/MobileAppShell';
import { UpdateBannerModal } from './components/UpdateBannerModal';
import { APP_VERSION_CODE } from './constants/appConfig';
import {
  DEFAULT_MONETIZATION_CONFIG,
  DEFAULT_RELEASE_CONFIG,
  STARTER_CATEGORIES,
  STARTER_PROMPTS,
} from './data/starterData';
import { auth, testConnection } from './firebase';
import {
  subscribeCategories,
  subscribeMonetizationConfig,
  subscribePrompts,
  subscribeReleaseConfig,
} from './services/firestoreService';
import type {
  AppReleaseConfig,
  AppRoute,
  CategoryItem,
  MonetizationConfig,
  PromptItem,
} from './types/prompt';
import { fetchBundledCatalog, mergeCategories, mergePrompts } from './utils/catalogLoader';

function resolveInitialRoute(isNative: boolean): AppRoute {
  if (isNative) return 'app';
  const path = window.location.pathname.toLowerCase();
  if (path.startsWith('/admin')) return 'admin';
  if (path.startsWith('/app')) return 'app';
  return 'landing';
}

function detectNativePlatform(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

const MONETIZATION_CACHE_KEY = 'pz_monetization_cache';

function readCachedMonetization(): MonetizationConfig | null {
  try {
    const raw = localStorage.getItem(MONETIZATION_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<MonetizationConfig>;
    if (typeof parsed.enabled !== 'boolean') return null;
    return {
      enabled: parsed.enabled,
      directLinkUrl: typeof parsed.directLinkUrl === 'string' ? parsed.directLinkUrl : '',
      waitSeconds:
        typeof parsed.waitSeconds === 'number' && parsed.waitSeconds >= 3
          ? parsed.waitSeconds
          : DEFAULT_MONETIZATION_CONFIG.waitSeconds,
      unlockDurationHours:
        typeof parsed.unlockDurationHours === 'number' && parsed.unlockDurationHours >= 1
          ? parsed.unlockDurationHours
          : DEFAULT_MONETIZATION_CONFIG.unlockDurationHours,
      updatedBy: typeof parsed.updatedBy === 'string' ? parsed.updatedBy : DEFAULT_MONETIZATION_CONFIG.updatedBy,
    };
  } catch {
    return null;
  }
}

function PromptZoneRoot() {
  const isNativeApp = detectNativePlatform();
  const [route, setRoute] = useState<AppRoute>(() => resolveInitialRoute(isNativeApp));
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine
  );

  const [cloudPrompts, setCloudPrompts] = useState<PromptItem[] | null>(null);
  const [cloudCategories, setCloudCategories] = useState<CategoryItem[] | null>(null);
  const [cloudRelease, setCloudRelease] = useState<AppReleaseConfig | null>(null);
  const [cloudMonetization, setCloudMonetization] = useState<MonetizationConfig | null>(() =>
    readCachedMonetization()
  );
  const [monetizationResolved, setMonetizationResolved] = useState<boolean>(() =>
    Boolean(readCachedMonetization())
  );
  const [bundledPrompts, setBundledPrompts] = useState<PromptItem[]>([]);
  const [bundledCategories, setBundledCategories] = useState<CategoryItem[]>([]);

  const [savedIds, setSavedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('pz_saved_prompt_ids');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const [updateDismissed, setUpdateDismissed] = useState(false);
  const [simulatedUpdate, setSimulatedUpdate] = useState(false);
  const [showSplash, setShowSplash] = useState<boolean>(() => resolveInitialRoute(isNativeApp) === 'app');

  // Load offline/static prompt catalog bundle once on mount
  useEffect(() => {
    let active = true;
    fetchBundledCatalog().then((catalog) => {
      if (!active || !catalog) return;
      setBundledPrompts(catalog.prompts);
      setBundledCategories(catalog.categories);
    });
    return () => {
      active = false;
    };
  }, []);

  // Startup connection check & Auth Readiness Gate
  useEffect(() => {
    testConnection();
    if (!auth) {
      setAuthReady(true);
      return;
    }
    try {
      const unsubAuth = onAuthStateChanged(
        auth,
        (currentUser) => {
          setUser(currentUser);
          setAuthReady(true);
        },
        () => {
          setAuthReady(true);
        }
      );
      return unsubAuth;
    } catch {
      setAuthReady(true);
      return undefined;
    }
  }, []);

  // Live Firestore subscriptions after auth readiness
  useEffect(() => {
    if (!authReady) return;
    const unsubPrompts = subscribePrompts(
      (items) => setCloudPrompts(items),
      () => setCloudPrompts([])
    );
    const unsubCategories = subscribeCategories(
      (items) => setCloudCategories(items),
      () => setCloudCategories([])
    );
    const unsubRelease = subscribeReleaseConfig(
      (cfg) => setCloudRelease(cfg),
      () => setCloudRelease(null)
    );
    const unsubMonetization = subscribeMonetizationConfig(
      (cfg) => {
        setCloudMonetization(cfg);
        setMonetizationResolved(true);
        try {
          localStorage.setItem(MONETIZATION_CACHE_KEY, JSON.stringify(cfg));
        } catch {
          // Ignore storage quota errors
        }
      },
      () => {
        // Keep cached monetization on transient/offline errors instead of disabling VIP lock
        setMonetizationResolved(true);
      }
    );
    return () => {
      unsubPrompts();
      unsubCategories();
      unsubRelease();
      unsubMonetization();
    };
  }, [authReady]);

  // Live online/offline listener for strict VIP ad gating
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Browser history sync
  useEffect(() => {
    const onPopState = () => {
      setRoute(resolveInitialRoute(isNativeApp));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [isNativeApp]);

  const navigate = (next: AppRoute) => {
    setRoute(next);
    if (!isNativeApp) {
      const targetPath = next === 'landing' ? '/' : `/${next}`;
      if (window.location.pathname !== targetPath) {
        window.history.pushState({}, '', targetPath);
      }
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const toggleSavePrompt = (promptId: string) => {
    setSavedIds((prev) => {
      const next = prev.includes(promptId)
        ? prev.filter((id) => id !== promptId)
        : [promptId, ...prev];
      try {
        localStorage.setItem('pz_saved_prompt_ids', JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  };

  const clearSavedPrompts = () => {
    setSavedIds([]);
    try {
      localStorage.removeItem('pz_saved_prompt_ids');
    } catch {
      // Ignore
    }
  };

  const isUsingFallbackData =
    cloudPrompts !== null && cloudPrompts.length === 0 && bundledPrompts.length === 0;
  const activePrompts = useMemo(
    () => mergePrompts(cloudPrompts, bundledPrompts, STARTER_PROMPTS),
    [cloudPrompts, bundledPrompts]
  );
  const activeCategories = useMemo(
    () => mergeCategories(cloudCategories, bundledCategories, STARTER_CATEGORIES),
    [cloudCategories, bundledCategories]
  );
  const activeRelease = cloudRelease ?? DEFAULT_RELEASE_CONFIG;
  const activeMonetization = cloudMonetization ?? DEFAULT_MONETIZATION_CONFIG;

  const hasRemoteUpdate = activeRelease.versionCode > APP_VERSION_CODE;
  const showUpdateBanner =
    route === 'app' && !showSplash && !updateDismissed && (hasRemoteUpdate || simulatedUpdate);

  const previewRelease: AppReleaseConfig = simulatedUpdate && !hasRemoteUpdate
    ? {
        ...activeRelease,
        currentVersion: '1.1.0',
        versionCode: APP_VERSION_CODE + 1,
        releaseNotes: 'Test Preview: New Dark Violet Reels & Instant Copy Updates!',
      }
    : activeRelease;

  return (
    <>
      {route === 'landing' && (
        <MarketingWebsite
          prompts={activePrompts}
          releaseConfig={activeRelease}
          onNavigate={navigate}
        />
      )}

      {route === 'app' && (
        <MobileAppShell
          prompts={activePrompts}
          categories={activeCategories}
          releaseConfig={activeRelease}
          monetization={activeMonetization}
          monetizationResolved={monetizationResolved}
          isOnline={isOnline}
          savedIds={savedIds}
          isNativeApp={isNativeApp}
          onToggleSave={toggleSavePrompt}
          onClearSaved={clearSavedPrompts}
          onNavigate={navigate}
          onTriggerUpdateCheck={() => {
            setUpdateDismissed(false);
            setSimulatedUpdate(true);
          }}
        />
      )}

      {route === 'admin' && (
        <AdminPanel
          user={user}
          prompts={activePrompts}
          categories={activeCategories}
          releaseConfig={activeRelease}
          monetization={activeMonetization}
          isUsingFallbackData={isUsingFallbackData}
          onNavigate={navigate}
          onSimulateUpdateInApp={() => {
            setUpdateDismissed(false);
            setSimulatedUpdate(true);
            navigate('app');
          }}
        />
      )}

      <UpdateBannerModal
        release={previewRelease}
        isVisible={showUpdateBanner}
        onDismiss={() => {
          setUpdateDismissed(true);
          setSimulatedUpdate(false);
        }}
      />

      <CinematicSplash visible={route === 'app' && showSplash} onFinish={() => setShowSplash(false)} />
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <PromptZoneRoot />
    </ErrorBoundary>
  );
}
