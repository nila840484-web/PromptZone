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

function StandaloneAdminRoot() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [cloudPrompts, setCloudPrompts] = useState<PromptItem[] | null>(null);
  const [cloudCategories, setCloudCategories] = useState<CategoryItem[] | null>(null);
  const [cloudRelease, setCloudRelease] = useState<AppReleaseConfig | null>(null);
  const [cloudMonetization, setCloudMonetization] = useState<MonetizationConfig | null>(null);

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

  const isUsingFallbackData = cloudPrompts !== null && cloudPrompts.length === 0;
  const activePrompts =
    cloudPrompts && cloudPrompts.length > 0 ? cloudPrompts : STARTER_PROMPTS;
  const activeCategories =
    cloudCategories && cloudCategories.length > 0 ? cloudCategories : STARTER_CATEGORIES;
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
