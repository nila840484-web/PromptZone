import { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { AdminPanel } from './components/AdminPanel';
import { ErrorBoundary } from './components/ErrorBoundary';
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
  CategoryItem,
  MonetizationConfig,
  PromptItem,
} from './types/prompt';
import { fetchBundledCatalog, mergeCategories, mergePrompts } from './utils/catalogLoader';

function StandaloneAdminRoot() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [cloudPrompts, setCloudPrompts] = useState<PromptItem[] | null>(null);
  const [cloudCategories, setCloudCategories] = useState<CategoryItem[] | null>(null);
  const [cloudRelease, setCloudRelease] = useState<AppReleaseConfig | null>(null);
  const [cloudMonetization, setCloudMonetization] = useState<MonetizationConfig | null>(null);
  const [bundledPrompts, setBundledPrompts] = useState<PromptItem[]>([]);
  const [bundledCategories, setBundledCategories] = useState<CategoryItem[]>([]);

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
        () => setAuthReady(true)
      );
      return unsubAuth;
    } catch {
      setAuthReady(true);
      return undefined;
    }
  }, []);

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
      (cfg) => setCloudMonetization(cfg),
      () => setCloudMonetization(null)
    );
    return () => {
      unsubPrompts();
      unsubCategories();
      unsubRelease();
      unsubMonetization();
    };
  }, [authReady]);

  const isUsingFallbackData =
    cloudPrompts !== null && cloudPrompts.length === 0 && bundledPrompts.length === 0;
  const activePrompts = mergePrompts(cloudPrompts, bundledPrompts, STARTER_PROMPTS);
  const activeCategories = mergeCategories(
    cloudCategories,
    bundledCategories,
    STARTER_CATEGORIES
  );
  const activeRelease = cloudRelease ?? DEFAULT_RELEASE_CONFIG;
  const activeMonetization = cloudMonetization ?? DEFAULT_MONETIZATION_CONFIG;

  return (
    <AdminPanel
      standaloneMode
      user={user}
      prompts={activePrompts}
      categories={activeCategories}
      releaseConfig={activeRelease}
      monetization={activeMonetization}
      isUsingFallbackData={isUsingFallbackData}
      onNavigate={() => {}}
      onSimulateUpdateInApp={() => {}}
    />
  );
}

export default function AdminApp() {
  return (
    <ErrorBoundary>
      <StandaloneAdminRoot />
    </ErrorBoundary>
  );
}
