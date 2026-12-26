import React, { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import {
  browserPopupRedirectResolver,
  browserSessionPersistence,
  EmailAuthProvider,
  inMemoryPersistence,
  linkWithCredential,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  type User,
} from 'firebase/auth';
import {
  ArrowLeft,
  Check,
  Copy,
  Crown,
  Database,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  FileUp,
  FolderPlus,
  KeyRound,
  LogIn,
  LogOut,
  Mail,
  Plus,
  RefreshCw,
  Rocket,
  Search,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react';
import {
  ADMIN_EMAIL,
  APP_ICON_URL,
  APP_NAME,
  APP_VERSION,
  APP_VERSION_CODE,
  BUNDLED_IMAGE_PRESETS,
  PASSWORD_ADMIN_EMAIL,
} from '../constants/appConfig';
import { auth, googleProvider } from '../firebase';
import {
  bulkImportPromptsToCloud,
  removeCategory,
  removePrompt,
  saveCategory,
  saveMonetizationConfig,
  savePrompt,
  saveReleaseConfig,
  seedStarterCatalog,
} from '../services/firestoreService';
import type {
  AppReleaseConfig,
  AppRoute,
  AspectRatio,
  CategoryItem,
  MonetizationConfig,
  PromptItem,
  PromptType,
  UpdateMode,
} from '../types/prompt';
import { parsePromptsFromTxt } from '../utils/txtPromptParser';
import { SmartImage } from './SmartImage';

interface AdminPanelProps {
  standaloneMode?: boolean;
  user: User | null;
  prompts: PromptItem[];
  categories: CategoryItem[];
  releaseConfig: AppReleaseConfig;
  monetization: MonetizationConfig;
  isUsingFallbackData: boolean;
  onNavigate: (route: AppRoute) => void;
  onSimulateUpdateInApp: () => void;
}

type AdminTab = 'prompts' | 'import' | 'categories' | 'monetization' | 'updates' | 'deploy';

export const AdminPanel: React.FC<AdminPanelProps> = ({
  standaloneMode = false,
  user,
  prompts,
  categories,
  releaseConfig,
  monetization,
  isUsingFallbackData,
  onNavigate,
  onSimulateUpdateInApp,
}) => {
  const [tab, setTab] = useState<AdminTab>('prompts');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSuccess, setAuthSuccess] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [copiedDomain, setCopiedDomain] = useState(false);
  const [busy, setBusy] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);

  // Email + Password Login Form State
  const [loginEmail, setLoginEmail] = useState(PASSWORD_ADMIN_EMAIL);
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  // In-Panel Set / Change Password Modal State
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [passwordModalMsg, setPasswordModalMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [passwordBusy, setPasswordBusy] = useState(false);

  // Prompt Form State
  const [editingPromptId, setEditingPromptId] = useState<string | null>(null);
  const [pType, setPType] = useState<PromptType>('image');
  const [pTitle, setPTitle] = useState('');
  const [pText, setPText] = useState('');
  const [pCategory, setPCategory] = useState('Portrait');
  const [pTags, setPTags] = useState('New, Portrait');
  const [pImageUrl, setPImageUrl] = useState<string>(BUNDLED_IMAGE_PRESETS[0].url);
  const [pVideoUrl, setPVideoUrl] = useState('');
  const [pHasRef, setPHasRef] = useState(true);
  const [pRefCount, setPRefCount] = useState(1);
  const [pDuration, setPDuration] = useState('');
  const [pAspectRatio, setPAspectRatio] = useState<AspectRatio>('3:4');
  const [pTrending, setPTrending] = useState(true);
  const [pNew, setPNew] = useState(true);
  const [pVip, setPVip] = useState(false);

  // Category Form State
  const [cName, setCName] = useState('');
  const [cThumb, setCThumb] = useState<string>(BUNDLED_IMAGE_PRESETS[0].url);
  const [cOrder, setCOrder] = useState(1);

  // Release Config State
  const [rVersion, setRVersion] = useState(releaseConfig.currentVersion);
  const [rCode, setRCode] = useState(releaseConfig.versionCode);
  const [rUrl, setRUrl] = useState(releaseConfig.apkDownloadUrl);
  const [rSize, setRSize] = useState(releaseConfig.apkSizeLabel || '12.4 MB');
  const [rNotes, setRNotes] = useState(releaseConfig.releaseNotes);
  const [rMode, setRMode] = useState<UpdateMode>(releaseConfig.updateMode);
  const [rForce, setRForce] = useState(releaseConfig.forceUpdate);

  // Monetization Config State
  const [mEnabled, setMEnabled] = useState(monetization.enabled);
  const [mDirectLink, setMDirectLink] = useState(monetization.directLinkUrl);
  const [mWaitSeconds, setMWaitSeconds] = useState(monetization.waitSeconds);
  const [mUnlockHours, setMUnlockHours] = useState(monetization.unlockDurationHours);

  // Prompt List Search & Pagination State
  const [promptSearch, setPromptSearch] = useState('');
  const [promptListLimit, setPromptListLimit] = useState(40);

  // Bulk TXT Importer State
  const [txtSource, setTxtSource] = useState('');
  const [txtMarkVip, setTxtMarkVip] = useState(true);
  const [txtAutoTitle, setTxtAutoTitle] = useState(true);
  const [txtSmartCat, setTxtSmartCat] = useState(true);
  const [importProgress, setImportProgress] = useState<{ done: number; total: number } | null>(null);

  useEffect(() => {
    setRVersion(releaseConfig.currentVersion);
    setRCode(releaseConfig.versionCode);
    setRUrl(releaseConfig.apkDownloadUrl);
    setRSize(releaseConfig.apkSizeLabel || '12.4 MB');
    setRNotes(releaseConfig.releaseNotes);
    setRMode(releaseConfig.updateMode);
    setRForce(releaseConfig.forceUpdate);
  }, [releaseConfig]);

  useEffect(() => {
    setMEnabled(monetization.enabled);
    setMDirectLink(monetization.directLinkUrl);
    setMWaitSeconds(monetization.waitSeconds);
    setMUnlockHours(monetization.unlockDurationHours);
  }, [monetization]);

  const isNativeApp = (() => {
    try {
      return Capacitor.isNativePlatform();
    } catch {
      return false;
    }
  })();
  const isInIframe = typeof window !== 'undefined' && window.self !== window.top;

  const normalizedEmail = user?.email?.toLowerCase() || '';
  const isGoogleAdminEmail = normalizedEmail === ADMIN_EMAIL.toLowerCase();
  const isPasswordAdminEmail = normalizedEmail === PASSWORD_ADMIN_EMAIL.toLowerCase();
  const isAdminEmailMatch = isGoogleAdminEmail || isPasswordAdminEmail;
  const hasPasswordProvider = Boolean(
    user?.providerData?.some((provider) => provider.providerId === 'password')
  );
  const hasGoogleProvider = Boolean(
    user?.providerData?.some((provider) => provider.providerId === 'google.com')
  );
  const isPasswordOnlyAuthorized = isPasswordAdminEmail && hasPasswordProvider && !hasGoogleProvider;
  const isAuthorizedAdmin =
    isPasswordOnlyAuthorized || (Boolean(user?.emailVerified) && isGoogleAdminEmail);

  const notify = (msg: string) => {
    setStatusMsg(msg);
    window.setTimeout(() => setStatusMsg((c) => (c === msg ? null : c)), 3500);
  };

  const copyHostname = async () => {
    try {
      await navigator.clipboard.writeText(window.location.hostname);
      setCopiedDomain(true);
      window.setTimeout(() => setCopiedDomain(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const formatAuthError = (err: unknown): string => {
    const raw = err instanceof Error ? err.message : String(err);
    if (raw.includes('auth/unauthorized-domain')) {
      return `Domain "${window.location.hostname}" is not authorized in Firebase Auth yet. Copy the domain below and add it in Firebase Console → Authentication → Settings → Authorized domains.`;
    }
    if (raw.includes('auth/popup-blocked')) {
      return 'Popup was blocked by your browser. Please allow popups or tap "Open Admin in Full Browser Tab" below.';
    }
    if (raw.includes('auth/popup-closed-by-user')) {
      return 'Sign-in window was closed before completing login. Please try again.';
    }
    if (
      raw.includes('auth/invalid-credential') ||
      raw.includes('auth/wrong-password') ||
      raw.includes('auth/user-not-found')
    ) {
      return 'Invalid email or password. If you previously signed in with Google, sign in with Google once and set a password from inside Admin.';
    }
    if (raw.includes('auth/invalid-email')) {
      return 'Please enter a valid email address.';
    }
    if (raw.includes('auth/too-many-requests')) {
      return 'Too many failed attempts. Please wait a few minutes or reset your password.';
    }
    if (raw.includes('auth/operation-not-allowed')) {
      return 'Email/Password sign-in is not enabled in Firebase Console yet.';
    }
    if (raw.includes('auth/weak-password')) {
      return 'Password must be at least 6 characters long.';
    }
    if (raw.includes('auth/requires-recent-login')) {
      return 'For security, please sign out and sign in again with Google (or use Send Reset Email) before changing your password.';
    }
    if (raw.includes('auth/provider-already-linked')) {
      return 'A password is already linked to this account.';
    }
    if (raw.includes('DB_TIMEOUT')) {
      return 'Browser storage timed out while saving your login session. Please clear site data for this page (or try an Incognito/fresh Chrome tab) and try again.';
    }
    return raw || 'Sign-in failed';
  };

  const isDbTimeoutError = (err: unknown): boolean => {
    const raw = err instanceof Error ? err.message : String(err);
    return raw.includes('DB_TIMEOUT');
  };

  const runWithStorageFallback = async (action: () => Promise<void>) => {
    if (!auth) return;
    try {
      await action();
    } catch (firstErr) {
      if (!isDbTimeoutError(firstErr)) throw firstErr;
      try {
        await setPersistence(auth, browserSessionPersistence);
        await action();
      } catch (secondErr) {
        if (!isDbTimeoutError(secondErr)) throw secondErr;
        await setPersistence(auth, inMemoryPersistence);
        await action();
      }
    }
  };

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setAuthSuccess(null);
    if (!auth) {
      setAuthError('Firebase Auth could not initialize in this browser.');
      return;
    }
    if (isNativeApp) {
      setAuthError(
        'Google Sign-In cannot open inside the Android APK WebView. Please use Email & Password above, or open your Admin Website in Chrome.'
      );
      return;
    }
    setAuthBusy(true);
    try {
      await runWithStorageFallback(async () => {
        await signInWithPopup(auth, googleProvider, browserPopupRedirectResolver);
      });
    } catch (err) {
      setAuthError(formatAuthError(err));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSuccess(null);
    if (!auth) {
      setAuthError('Firebase Auth could not initialize in this browser.');
      return;
    }
    const email = loginEmail.trim().toLowerCase();
    if (!email || !loginPassword) {
      setAuthError('Please enter both your email address and password.');
      return;
    }
    setAuthBusy(true);
    try {
      await runWithStorageFallback(async () => {
        await signInWithEmailAndPassword(auth, email, loginPassword);
      });
      setLoginPassword('');
    } catch (err) {
      setAuthError(formatAuthError(err));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleForgotPassword = async () => {
    setAuthError(null);
    setAuthSuccess(null);
    if (!auth) {
      setAuthError('Firebase Auth could not initialize in this browser.');
      return;
    }
    const email = loginEmail.trim();
    if (!email) {
      setAuthError('Enter your admin email above first, then tap Forgot Password.');
      return;
    }
    setAuthBusy(true);
    try {
      await sendPasswordResetEmail(auth, email);
      setAuthSuccess(`Password reset link sent to ${email}. Check your inbox and spam folder.`);
    } catch (err) {
      setAuthError(formatAuthError(err));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSendVerificationEmail = async () => {
    if (!user) return;
    setAuthError(null);
    setAuthSuccess(null);
    setAuthBusy(true);
    try {
      await sendEmailVerification(user);
      setAuthSuccess(`Verification link sent to ${user.email}. Click it in your inbox, then tap "I've Verified".`);
    } catch (err) {
      setAuthError(formatAuthError(err));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleRefreshVerification = async () => {
    if (!user) return;
    setAuthError(null);
    setAuthSuccess(null);
    setAuthBusy(true);
    try {
      await user.reload();
      await user.getIdToken(true);
      if (user.emailVerified) {
        window.location.reload();
      } else {
        setAuthError('Email is still not verified yet. Open the link from your inbox and try again.');
      }
    } catch (err) {
      setAuthError(formatAuthError(err));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSaveAdminPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !user.email) return;
    setPasswordModalMsg(null);
    if (newPassword.length < 6) {
      setPasswordModalMsg({ type: 'err', text: 'Password must be at least 6 characters long.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordModalMsg({ type: 'err', text: 'Passwords do not match.' });
      return;
    }
    setPasswordBusy(true);
    try {
      if (hasPasswordProvider) {
        await updatePassword(user, newPassword);
        setPasswordModalMsg({
          type: 'ok',
          text: 'Admin password updated! You can now sign in with Email + Password.',
        });
      } else {
        const credential = EmailAuthProvider.credential(user.email, newPassword);
        await linkWithCredential(user, credential);
        setPasswordModalMsg({
          type: 'ok',
          text: 'Password linked to your Google account! You can now sign in with either Google or Email + Password.',
        });
      }
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setPasswordModalMsg({ type: 'err', text: formatAuthError(err) });
    } finally {
      setPasswordBusy(false);
    }
  };

  const handleSendResetFromModal = async () => {
    if (!auth || !user?.email) return;
    setPasswordModalMsg(null);
    setPasswordBusy(true);
    try {
      await sendPasswordResetEmail(auth, user.email);
      setPasswordModalMsg({
        type: 'ok',
        text: `Password reset email sent to ${user.email}.`,
      });
    } catch (err) {
      setPasswordModalMsg({ type: 'err', text: formatAuthError(err) });
    } finally {
      setPasswordBusy(false);
    }
  };

  const resetPromptForm = () => {
    setEditingPromptId(null);
    setPType('image');
    setPTitle('');
    setPText('');
    setPCategory(categories[0]?.name || 'Portrait');
    setPTags('New, Portrait');
    setPImageUrl(BUNDLED_IMAGE_PRESETS[0].url);
    setPVideoUrl('');
    setPHasRef(true);
    setPRefCount(1);
    setPDuration('');
    setPAspectRatio('3:4');
    setPTrending(true);
    setPNew(true);
    setPVip(false);
  };

  const startEditPrompt = (item: PromptItem) => {
    setEditingPromptId(item.id);
    setPType(item.type);
    setPTitle(item.title);
    setPText(item.promptText);
    setPCategory(item.category);
    setPTags(item.tags.join(', '));
    setPImageUrl(item.imageUrl);
    setPVideoUrl(item.videoUrl || '');
    setPHasRef(item.hasReference);
    setPRefCount(item.referenceCount);
    setPDuration(item.duration || '');
    setPAspectRatio(item.aspectRatio);
    setPTrending(item.isTrending);
    setPNew(item.isNew);
    setPVip(Boolean(item.isVip));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSavePrompt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pTitle.trim() || pText.trim().length < 10 || !pImageUrl.trim()) {
      notify('Please enter title, prompt text (min 10 chars), and preview image URL.');
      return;
    }
    setBusy(true);
    try {
      await savePrompt(
        {
          type: pType,
          title: pTitle,
          promptText: pText,
          category: pCategory,
          tags: pTags.split(',').map((t) => t.trim()).filter(Boolean),
          imageUrl: pImageUrl,
          videoUrl: pVideoUrl || undefined,
          hasReference: pHasRef,
          referenceCount: pHasRef ? Math.max(1, pRefCount) : 0,
          duration: pType === 'video' && pDuration ? pDuration : undefined,
          aspectRatio: pAspectRatio,
          savesCount: 0,
          isTrending: pTrending,
          isNew: pNew,
          isVip: pVip,
          authorEmail: user?.email || ADMIN_EMAIL,
        },
        editingPromptId || undefined
      );
      notify(editingPromptId ? 'Prompt updated live!' : 'New prompt published live!');
      resetPromptForm();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save prompt');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cName.trim() || !cThumb.trim()) {
      notify('Enter category name and thumbnail URL.');
      return;
    }
    setBusy(true);
    try {
      await saveCategory({
        name: cName.trim(),
        slug: cName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        thumbnailUrl: cThumb.trim(),
        order: cOrder,
      });
      setCName('');
      notify('Category saved!');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save category');
    } finally {
      setBusy(false);
    }
  };

  const handlePublishRelease = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d+\.\d+\.\d+$/.test(rVersion.trim())) {
      notify('Version must follow x.y.z format (e.g., 1.1.0).');
      return;
    }
    setBusy(true);
    try {
      await saveReleaseConfig({
        currentVersion: rVersion.trim(),
        versionCode: Number(rCode),
        apkDownloadUrl: rUrl.trim(),
        apkSizeLabel: rSize.trim(),
        releaseNotes: rNotes.trim(),
        forceUpdate: rForce,
        updateMode: rMode,
        updatedBy: user?.email || ADMIN_EMAIL,
      });
      notify(`Release v${rVersion.trim()} published! Users will see the update banner.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to publish release');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveMonetization = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedUrl = mDirectLink.trim();
    if (mEnabled && !/^https?:\/\/\S+/i.test(cleanedUrl)) {
      notify('Enter a valid Adsterra Direct Link URL starting with https:// before enabling.');
      return;
    }
    const clampedWait = Math.max(3, Math.min(30, Math.floor(Number(mWaitSeconds) || 6)));
    const clampedHours = Math.max(1, Math.min(720, Math.floor(Number(mUnlockHours) || 24)));

    setBusy(true);
    try {
      await saveMonetizationConfig({
        enabled: mEnabled,
        directLinkUrl: cleanedUrl,
        waitSeconds: clampedWait,
        unlockDurationHours: clampedHours,
        updatedBy: user?.email || ADMIN_EMAIL,
      });
      notify(
        mEnabled
          ? 'VIP Adsterra Direct Link monetization enabled live!'
          : 'VIP Adsterra monetization saved (currently paused).'
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save monetization settings');
    } finally {
      setBusy(false);
    }
  };

  const handleSeedCloud = async () => {
    setBusy(true);
    try {
      await seedStarterCatalog(user?.email || ADMIN_EMAIL);
      notify('Starter prompts, categories, and v1.0.0 release synced to Firebase!');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to seed catalog');
    } finally {
      setBusy(false);
    }
  };

  const parsedTxtPreview = React.useMemo(() => {
    if (!txtSource.trim()) return null;
    return parsePromptsFromTxt(txtSource, {
      markAllVip: txtMarkVip,
      autoTitle: txtAutoTitle,
      smartCategory: txtSmartCat,
      authorEmail: user?.email || ADMIN_EMAIL,
    });
  }, [txtSource, txtMarkVip, txtAutoTitle, txtSmartCat, user?.email]);

  const filteredAdminPrompts = React.useMemo(() => {
    const q = promptSearch.trim().toLowerCase();
    if (!q) return prompts;
    return prompts.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.promptText.toLowerCase().includes(q)
    );
  }, [prompts, promptSearch]);

  const handleTxtFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const content = await file.text();
      setTxtSource(content);
      notify(`Loaded "${file.name}" for preview.`);
    } catch {
      notify('Could not read the selected .txt file.');
    }
  };

  const handleBulkPublishCloud = async () => {
    if (!parsedTxtPreview || parsedTxtPreview.prompts.length === 0) {
      notify('No valid prompts found in the TXT input.');
      return;
    }
    setBusy(true);
    setImportProgress({ done: 0, total: parsedTxtPreview.prompts.length });
    try {
      const result = await bulkImportPromptsToCloud(
        parsedTxtPreview.prompts,
        txtSmartCat ? parsedTxtPreview.categories : [],
        user?.email || ADMIN_EMAIL,
        (done, total) => setImportProgress({ done, total })
      );
      notify(
        `Published ${result.importedPrompts} prompts & ${result.importedCategories} categories live to Firebase!`
      );
      setTxtSource('');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Bulk import failed');
    } finally {
      setBusy(false);
      setImportProgress(null);
    }
  };

  const handleDownloadCatalogJson = () => {
    if (!parsedTxtPreview || parsedTxtPreview.prompts.length === 0) return;
    const blob = new Blob(
      [
        JSON.stringify({
          version: new Date().toISOString().slice(0, 10),
          categories: parsedTxtPreview.categories,
          prompts: parsedTxtPreview.prompts,
        }),
      ],
      { type: 'application/json' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'catalog.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    notify('Downloaded catalog.json bundle!');
  };

  // Unauthenticated Gate
  if (!user) {
    return (
      <div className="min-h-screen bg-[#090412] text-white flex items-center justify-center p-5">
        <div className="max-w-md w-full rounded-3xl bg-[#140B24] border border-white/10 p-7 space-y-5 text-center shadow-2xl">
          <img
            src={APP_ICON_URL}
            alt={APP_NAME}
            className="w-16 h-16 rounded-2xl mx-auto object-cover border border-white/15"
          />
          <div className="space-y-1.5">
            <h1 className="text-2xl font-bold font-display">
              {APP_NAME} <span className="brand-gradient-text">Admin</span>
            </h1>
            <p className="text-xs text-white/65">
              Sign in with Email &amp; Password ({PASSWORD_ADMIN_EMAIL}) or Google ({ADMIN_EMAIL})
              to manage prompts and push app updates.
            </p>
          </div>

          {authError && (
            <div className="rounded-xl bg-rose-500/15 border border-rose-500/35 p-3 text-xs text-rose-200 leading-relaxed text-left">
              {authError}
            </div>
          )}
          {authSuccess && (
            <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/35 p-3 text-xs text-emerald-200 leading-relaxed text-left">
              {authSuccess}
            </div>
          )}

          <form onSubmit={handleEmailSignIn} className="space-y-3 text-left">
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-white/65">Admin Email</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-white/40 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder={PASSWORD_ADMIN_EMAIL}
                  className="w-full rounded-xl bg-[#0D061A] border border-white/10 pl-10 pr-3.5 py-3 text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-[#FF4593]"
                />
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-medium text-white/65">Password</label>
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={handleForgotPassword}
                  className="text-[11px] font-medium text-[#FF9E2C] hover:text-white cursor-pointer disabled:opacity-50"
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-white/40 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type={showLoginPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-xl bg-[#0D061A] border border-white/10 pl-10 pr-11 py-3 text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-[#FF4593]"
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPassword((prev) => !prev)}
                  aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[34px] min-w-[34px] flex items-center justify-center text-white/50 hover:text-white cursor-pointer"
                >
                  {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={authBusy}
              className="w-full min-h-[48px] rounded-2xl brand-gradient text-sm font-semibold text-white flex items-center justify-center gap-2 cursor-pointer shadow-lg disabled:opacity-50"
            >
              <LogIn className="w-4 h-4" />
              {authBusy ? 'Signing in...' : 'Sign in with Email'}
            </button>
          </form>

          <div className="flex items-center gap-3 text-[11px] text-white/40">
            <div className="h-px flex-1 bg-white/10" />
            <span>OR</span>
            <div className="h-px flex-1 bg-white/10" />
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              disabled={authBusy}
              onClick={handleGoogleSignIn}
              className="w-full min-h-[46px] rounded-2xl bg-white/10 hover:bg-white/15 border border-white/10 text-sm font-semibold text-white flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <LogIn className="w-4 h-4 text-[#FF9E2C]" />
              Sign in with Google
            </button>
            {!isNativeApp && isInIframe && (
              <a
                href={`${window.location.origin}/admin`}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[42px] rounded-xl bg-white/5 border border-white/10 text-xs font-medium text-white/80 hover:text-white hover:bg-white/10 flex items-center justify-center"
              >
                Open Admin in Full Browser Tab
              </a>
            )}
          </div>

          <div className="rounded-2xl bg-[#0D061A] border border-white/10 p-3 text-left space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-white/55">Current Host Domain</span>
              <button
                type="button"
                onClick={copyHostname}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#FF9E2C] hover:text-white cursor-pointer"
              >
                {copiedDomain ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copiedDomain ? 'Copied' : 'Copy Domain'}
              </button>
            </div>
            <p className="font-mono text-xs text-white/85 break-all">{window.location.hostname}</p>
            <p className="text-[11px] text-white/45 leading-relaxed">
              Add this domain in Firebase Console → Authentication → Settings → Authorized domains if
              you host this Admin panel on a custom site.
            </p>
          </div>
          {!standaloneMode && (
            <button
              type="button"
              onClick={() => onNavigate('app')}
              className="text-xs text-white/60 hover:text-white cursor-pointer"
            >
              Back to PromptZone App
            </button>
          )}
        </div>
      </div>
    );
  }

  // Right Google Admin Email but Unverified Email Gate
  if (isGoogleAdminEmail && !user.emailVerified) {
    return (
      <div className="min-h-screen bg-[#090412] text-white flex items-center justify-center p-5">
        <div className="max-w-md w-full rounded-3xl bg-[#140B24] border border-amber-400/35 p-7 space-y-5 text-center">
          <div className="w-14 h-14 rounded-2xl bg-amber-400/15 text-amber-300 flex items-center justify-center mx-auto">
            <Mail className="w-7 h-7" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-xl font-bold font-display">Verify Your Admin Email</h2>
            <p className="text-xs text-white/70 leading-relaxed">
              Signed in as <span className="text-white font-medium">{user.email}</span>. For
              security, Firebase requires email verification before accessing Admin controls.
            </p>
          </div>

          {authError && (
            <div className="rounded-xl bg-rose-500/15 border border-rose-500/35 p-3 text-xs text-rose-200 leading-relaxed text-left">
              {authError}
            </div>
          )}
          {authSuccess && (
            <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/35 p-3 text-xs text-emerald-200 leading-relaxed text-left">
              {authSuccess}
            </div>
          )}

          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              disabled={authBusy}
              onClick={handleSendVerificationEmail}
              className="w-full min-h-[46px] rounded-xl brand-gradient text-sm font-semibold text-white cursor-pointer disabled:opacity-50"
            >
              Send Verification Email
            </button>
            <button
              type="button"
              disabled={authBusy}
              onClick={handleRefreshVerification}
              className="w-full min-h-[44px] rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              I&apos;ve Verified — Refresh
            </button>
            <button
              type="button"
              onClick={() => auth && signOut(auth)}
              className="w-full min-h-[42px] rounded-xl bg-white/5 text-xs font-medium text-white/70 hover:text-white hover:bg-white/10 cursor-pointer"
            >
              Sign Out &amp; Use Google Sign-In
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Wrong Account Gate
  if (!isAuthorizedAdmin) {
    return (
      <div className="min-h-screen bg-[#090412] text-white flex items-center justify-center p-5">
        <div className="max-w-md w-full rounded-3xl bg-[#140B24] border border-rose-500/30 p-7 space-y-5 text-center">
          <div className="w-14 h-14 rounded-2xl bg-rose-500/20 text-rose-400 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-7 h-7" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-xl font-bold font-display">Access Denied</h2>
            <p className="text-xs text-white/70">
              {isPasswordAdminEmail && hasGoogleProvider ? (
                <>
                  <span className="text-white font-medium">{user.email}</span> must sign in using{' '}
                  <span className="text-[#FF9E2C] font-medium">Email &amp; Password only</span>{' '}
                  (Google Sign-In is disabled for this account).
                </>
              ) : (
                <>
                  Signed in as <span className="text-white font-medium">{user.email}</span>. Only{' '}
                  <span className="text-[#FF9E2C] font-medium">{PASSWORD_ADMIN_EMAIL}</span>{' '}
                  (Password) or <span className="text-[#FF9E2C] font-medium">{ADMIN_EMAIL}</span>{' '}
                  (Google) has admin permissions.
                </>
              )}
            </p>
          </div>
          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => auth && signOut(auth)}
              className="w-full min-h-[44px] rounded-xl bg-white/10 text-sm font-medium text-white hover:bg-white/15 cursor-pointer"
            >
              Sign Out & Switch Account
            </button>
            {!standaloneMode && (
              <button
                type="button"
                onClick={() => onNavigate('app')}
                className="text-xs text-white/60 hover:text-white cursor-pointer py-2"
              >
                Return to App
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#090412] text-white pb-16">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-[#090412]/90 backdrop-blur-xl border-b border-white/10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {!standaloneMode && (
              <button
                type="button"
                onClick={() => onNavigate('app')}
                className="min-h-[40px] min-w-[40px] rounded-xl bg-[#180E29] border border-white/10 flex items-center justify-center text-white cursor-pointer"
                aria-label="Back to app"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <div>
              <h1 className="text-base sm:text-lg font-bold font-display flex items-center gap-2">
                {APP_NAME} Admin
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
              </h1>
              <p className="text-[11px] text-white/55 truncate max-w-[180px] sm:max-w-none">
                {user.email}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!standaloneMode && (
              <button
                type="button"
                onClick={() => onNavigate('landing')}
                className="hidden sm:inline-flex px-3.5 py-2 rounded-xl bg-white/5 text-xs font-medium text-white/80 hover:text-white cursor-pointer"
              >
                Website
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setPasswordModalMsg(null);
                setNewPassword('');
                setConfirmPassword('');
                setPasswordModalOpen(true);
              }}
              className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-white/90 flex items-center gap-1.5 cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5 text-[#FF9E2C]" />
              <span className="hidden sm:inline">
                {hasPasswordProvider ? 'Password' : 'Set Password'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => auth && signOut(auth)}
              className="px-3.5 py-2 rounded-xl bg-white/10 text-xs font-medium text-white hover:bg-white/15 flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 space-y-6">
        {/* Cloud Seed Notice if Firestore is empty */}
        {isUsingFallbackData && (
          <div className="rounded-2xl bg-[#1D1133] border border-[#FF9E2C]/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <Database className="w-5 h-5 text-[#FF9E2C] shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-white">
                  Your Firebase catalog is empty
                </p>
                <p className="text-xs text-white/70">
                  Push the 5 starter Image/Video prompts, categories, and v1.0.0 release config to
                  cloud Firestore in one click.
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={handleSeedCloud}
              className="px-4 py-2.5 rounded-xl brand-gradient text-xs font-semibold text-white whitespace-nowrap cursor-pointer disabled:opacity-50"
            >
              Seed Starter Catalog
            </button>
          </div>
        )}

        {statusMsg && (
          <div className="rounded-2xl bg-emerald-500/15 border border-emerald-400/35 px-4 py-3 text-xs font-medium text-emerald-200 flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0" />
            {statusMsg}
          </div>
        )}

        {/* Admin Navigation Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {(
            [
              { id: 'prompts', label: 'Prompts Manager', icon: Plus },
              { id: 'import', label: 'Bulk Import (.TXT)', icon: FileUp },
              { id: 'categories', label: 'Categories', icon: FolderPlus },
              { id: 'monetization', label: 'VIP & Adsterra Ads', icon: Crown },
              { id: 'updates', label: 'App Updates & APK', icon: Rocket },
              { id: 'deploy', label: 'APK & InfinityFree Guide', icon: Smartphone },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 whitespace-nowrap cursor-pointer transition-colors ${
                  tab === item.id
                    ? 'brand-gradient text-white'
                    : 'bg-[#180E29] border border-white/10 text-white/75 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </button>
            );
          })}
        </div>

        {/* TAB 1: PROMPTS MANAGER */}
        {tab === 'prompts' && (
          <div className="grid lg:grid-cols-12 gap-6 items-start">
            <form
              onSubmit={handleSavePrompt}
              className="lg:col-span-5 rounded-3xl bg-[#140B24] border border-white/10 p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold font-display">
                  {editingPromptId ? 'Edit Prompt' : 'Add New Prompt'}
                </h2>
                {editingPromptId && (
                  <button
                    type="button"
                    onClick={resetPromptForm}
                    className="text-xs text-white/60 hover:text-white cursor-pointer"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                {(['image', 'video'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => {
                      setPType(t);
                      setPAspectRatio(t === 'video' ? '9:16' : '3:4');
                    }}
                    className={`py-2.5 rounded-xl text-xs font-semibold capitalize cursor-pointer ${
                      pType === t
                        ? 'brand-gradient text-white'
                        : 'bg-white/5 text-white/70 hover:bg-white/10'
                    }`}
                  >
                    {t} Prompt
                  </button>
                ))}
              </div>

              <div className="space-y-1.5">
                <label className="text-xs text-white/70">Title</label>
                <input
                  type="text"
                  required
                  value={pTitle}
                  onChange={(e) => setPTitle(e.target.value)}
                  placeholder="e.g., Sunset Rain Rooftop Portrait"
                  className="w-full rounded-xl bg-[#0D061A] border border-white/10 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#FF4593]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs text-white/70">Full Prompt Text</label>
                <textarea
                  required
                  rows={4}
                  value={pText}
                  onChange={(e) => setPText(e.target.value)}
                  placeholder="Write the exact AI prompt users will copy..."
                  className="w-full rounded-xl bg-[#0D061A] border border-white/10 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#FF4593]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs text-white/70">Category</label>
                  <input
                    type="text"
                    required
                    value={pCategory}
                    onChange={(e) => setPCategory(e.target.value)}
                    list="category-suggestions"
                    className="w-full rounded-xl bg-[#0D061A] border border-white/10 px-3 py-2.5 text-sm text-white focus:outline-none focus:border-[#FF4593]"
                  />
                  <datalist id="category-suggestions">
                    {categories.map((c) => (
                      <option key={c.id} value={c.name} />
                    ))}
                  </datalist>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs text-white/70">Aspect Ratio</label>
                  <select
                    value={pAspectRatio}
                    onChange={(e) => setPAspectRatio(e.target.value as AspectRatio)}
                    className="w-full rounded-xl bg-[#0D061A] border border-white/10 px-3 py-2.5 text-sm text-white focus:outline-none focus:border-[#FF4593]"
                  >
                    <option value="3:4">3:4 Portrait</option>
                    <option value="9:16">9:16 Vertical Reel</option>
                    <option value="1:1">1:1 Square</option>
                    <option value="16:9">16:9 Wide</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs text-white/70">Preview Image URL (or quick preset)</label>
                <input
                  type="text"
                  required
                  value={pImageUrl}
                  onChange={(e) => setPImageUrl(e.target.value)}
                  placeholder="https://... or /src/assets/images/..."
                  className="w-full rounded-xl bg-[#0D061A] border border-white/10 px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#FF4593]"
                />
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-1">
                  {BUNDLED_IMAGE_PRESETS.map((preset) => (
                    <button
                      key={preset.url}
                      type="button"
                      onClick={() => setPImageUrl(preset.url)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] whitespace-nowrap cursor-pointer ${
                        pImageUrl === preset.url
                          ? 'bg-[#FF4593] text-white'
                          : 'bg-white/5 text-white/70 hover:bg-white/10'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              {pType === 'video' && (
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs text-white/70">Duration</label>
                    <input
                      type="text"
                      value={pDuration}
                      onChange={(e) => setPDuration(e.target.value)}
                      placeholder="10 seconds"
                      className="w-full rounded-xl bg-[#0D061A] border border-white/10 px-3 py-2 text-sm text-white focus:outline-none focus:border-[#FF4593]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs text-white/70">Video URL (optional)</label>
                    <input
                      type="text"
                      value={pVideoUrl}
                      onChange={(e) => setPVideoUrl(e.target.value)}
                      placeholder="https://.../clip.mp4"
                      className="w-full rounded-xl bg-[#0D061A] border border-white/10 px-3 py-2 text-xs text-white focus:outline-none focus:border-[#FF4593]"
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs text-white/70">Tags (comma separated)</label>
                <input
                  type="text"
                  value={pTags}
                  onChange={(e) => setPTags(e.target.value)}
                  placeholder="New, Portrait, Moody"
                  className="w-full rounded-xl bg-[#0D061A] border border-white/10 px-3.5 py-2 text-sm text-white focus:outline-none focus:border-[#FF4593]"
                />
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pHasRef}
                    onChange={(e) => setPHasRef(e.target.checked)}
                    className="accent-[#FF4593]"
                  />
                  Requires REF
                </label>
                {pHasRef && (
                  <input
                    type="number"
                    min={1}
                    max={5}
                    value={pRefCount}
                    onChange={(e) => setPRefCount(Number(e.target.value))}
                    className="w-16 rounded-lg bg-[#0D061A] border border-white/10 px-2 py-1 text-xs"
                  />
                )}
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pTrending}
                    onChange={(e) => setPTrending(e.target.checked)}
                    className="accent-[#FF4593]"
                  />
                  Trending
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pNew}
                    onChange={(e) => setPNew(e.target.checked)}
                    className="accent-[#FF4593]"
                  />
                  New
                </label>
                <label className="flex items-center gap-2 cursor-pointer text-amber-300 font-medium">
                  <input
                    type="checkbox"
                    checked={pVip}
                    onChange={(e) => setPVip(e.target.checked)}
                    className="accent-amber-400"
                  />
                  <Crown className="w-3.5 h-3.5 text-amber-400" />
                  VIP (Watch Ad to Unlock)
                </label>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full min-h-[46px] rounded-xl brand-gradient text-sm font-semibold text-white cursor-pointer disabled:opacity-50"
              >
                {busy ? 'Publishing...' : editingPromptId ? 'Update Prompt' : 'Publish Prompt Live'}
              </button>
            </form>

            {/* Prompt List */}
            <div className="lg:col-span-7 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h2 className="text-lg font-bold font-display">
                  Published Prompts ({filteredAdminPrompts.length})
                </h2>
                <div className="flex items-center gap-2 rounded-xl bg-[#140B24] border border-white/10 px-3 py-1.5 w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-white/45 shrink-0" />
                  <input
                    type="text"
                    value={promptSearch}
                    onChange={(e) => {
                      setPromptSearch(e.target.value);
                      setPromptListLimit(40);
                    }}
                    placeholder="Search title, category..."
                    className="w-full bg-transparent text-xs text-white placeholder:text-white/40 focus:outline-none"
                  />
                </div>
              </div>
              <div className="space-y-3">
                {filteredAdminPrompts.slice(0, promptListLimit).map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl bg-[#140B24] border border-white/10 p-3.5 flex items-center gap-3.5"
                  >
                    <SmartImage
                      src={item.imageUrl}
                      alt={item.title}
                      className="w-16 h-20 rounded-xl object-cover shrink-0"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center flex-wrap gap-2 text-[11px] text-white/55">
                        <span className="capitalize font-semibold text-[#FF9E2C]">{item.type}</span>
                        <span>·</span>
                        <span>{item.category}</span>
                        {item.isVip && (
                          <>
                            <span>·</span>
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-semibold">
                              <Crown className="w-3 h-3" />
                              VIP
                            </span>
                          </>
                        )}
                        {item.hasReference && (
                          <>
                            <span>·</span>
                            <span>REF x{item.referenceCount}</span>
                          </>
                        )}
                      </div>
                      <p className="text-sm font-semibold text-white truncate">{item.title}</p>
                      <p className="text-xs text-white/60 line-clamp-1">{item.promptText}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEditPrompt(item)}
                        aria-label="Edit prompt"
                        className="min-h-[38px] min-w-[38px] rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-white/80 cursor-pointer"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await removePrompt(item.id);
                            notify('Prompt deleted');
                          } catch (err) {
                            notify(err instanceof Error ? err.message : 'Failed to delete prompt');
                          }
                        }}
                        aria-label="Delete prompt"
                        className="min-h-[38px] min-w-[38px] rounded-xl bg-rose-500/10 hover:bg-rose-500/20 flex items-center justify-center text-rose-300 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}

                {filteredAdminPrompts.length > promptListLimit && (
                  <button
                    type="button"
                    onClick={() => setPromptListLimit((prev) => prev + 40)}
                    className="w-full py-3 rounded-2xl bg-[#180E29] border border-white/10 text-xs font-semibold text-white/85 hover:text-white hover:bg-white/10 cursor-pointer"
                  >
                    Show More ({filteredAdminPrompts.length - promptListLimit} remaining)
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB: BULK TXT IMPORTER */}
        {tab === 'import' && (
          <div className="grid lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-6 rounded-3xl bg-[#140B24] border border-white/10 p-6 space-y-4">
              <div>
                <h2 className="text-lg font-bold font-display flex items-center gap-2">
                  <FileUp className="w-5 h-5 text-[#FF9E2C]" />
                  Bulk Import from .TXT File
                </h2>
                <p className="text-xs text-white/65 mt-1">
                  Upload any prompt collection <code className="text-[#FF9E2C]">.txt</code> file
                  (with Title, Category, Prompt, Thumbnail URL, and optional Video Link) to import
                  dozens or hundreds of prompts in one click.
                </p>
              </div>

              <label className="block rounded-2xl border-2 border-dashed border-white/15 hover:border-[#FF4593]/60 bg-[#0D061A] p-5 text-center cursor-pointer transition-colors">
                <input
                  type="file"
                  accept=".txt,text/plain"
                  onChange={handleTxtFileUpload}
                  className="hidden"
                />
                <FileUp className="w-7 h-7 text-[#FF9E2C] mx-auto mb-2" />
                <p className="text-sm font-semibold text-white">Choose .TXT File</p>
                <p className="text-[11px] text-white/50 mt-0.5">
                  Or paste raw TXT prompt blocks below
                </p>
              </label>

              <div className="space-y-1.5">
                <label className="text-xs text-white/70">Paste TXT Content (optional)</label>
                <textarea
                  rows={6}
                  value={txtSource}
                  onChange={(e) => setTxtSource(e.target.value)}
                  placeholder={`======================================================================\nTitle: Image 1 (ID: 4114)\nCategory: Image Prompt | Featured\nPrompt: ...\nImage/Video Thumbnail URL: https://...\nVideo Link: নেই`}
                  className="w-full rounded-xl bg-[#0D061A] border border-white/10 px-3.5 py-2.5 text-xs font-mono text-white focus:outline-none focus:border-[#FF4593]"
                />
              </div>

              <div className="space-y-2.5 text-xs">
                <label className="flex items-center gap-2.5 cursor-pointer text-amber-300 font-medium">
                  <input
                    type="checkbox"
                    checked={txtMarkVip}
                    onChange={(e) => setTxtMarkVip(e.target.checked)}
                    className="accent-amber-400"
                  />
                  Mark ALL imported prompts as VIP (Watch Ad to Unlock)
                </label>
                <label className="flex items-center gap-2.5 cursor-pointer text-white/85">
                  <input
                    type="checkbox"
                    checked={txtAutoTitle}
                    onChange={(e) => setTxtAutoTitle(e.target.checked)}
                    className="accent-[#FF4593]"
                  />
                  Auto-generate readable titles when title is generic (Image 1, Video 2...)
                </label>
                <label className="flex items-center gap-2.5 cursor-pointer text-white/85">
                  <input
                    type="checkbox"
                    checked={txtSmartCat}
                    onChange={(e) => setTxtSmartCat(e.target.checked)}
                    className="accent-[#FF4593]"
                  />
                  Auto-organize into smart categories &amp; create missing category circles
                </label>
              </div>
            </div>

            <div className="lg:col-span-6 rounded-3xl bg-[#140B24] border border-white/10 p-6 space-y-4">
              <h3 className="text-base font-bold font-display">Parsed Preview &amp; Publish</h3>

              {!parsedTxtPreview ? (
                <div className="rounded-2xl bg-[#0D061A] border border-white/10 p-8 text-center text-xs text-white/55">
                  Select or paste a <code className="text-[#FF9E2C]">.txt</code> file on the left to
                  preview detected Image/Video prompts, Video Links, and Categories.
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="rounded-2xl bg-[#0D061A] border border-white/10 p-3 text-center">
                      <p className="text-lg font-bold font-mono text-white">
                        {parsedTxtPreview.stats.total}
                      </p>
                      <p className="text-[11px] text-white/55">Total Found</p>
                    </div>
                    <div className="rounded-2xl bg-[#0D061A] border border-white/10 p-3 text-center">
                      <p className="text-lg font-bold font-mono text-[#FF9E2C]">
                        {parsedTxtPreview.stats.imageCount}
                      </p>
                      <p className="text-[11px] text-white/55">Image</p>
                    </div>
                    <div className="rounded-2xl bg-[#0D061A] border border-white/10 p-3 text-center">
                      <p className="text-lg font-bold font-mono text-[#FF4593]">
                        {parsedTxtPreview.stats.videoCount}
                      </p>
                      <p className="text-[11px] text-white/55">Video</p>
                    </div>
                    <div className="rounded-2xl bg-[#0D061A] border border-white/10 p-3 text-center">
                      <p className="text-lg font-bold font-mono text-emerald-400">
                        {parsedTxtPreview.stats.withVideoUrlCount}
                      </p>
                      <p className="text-[11px] text-white/55">MP4 Links</p>
                    </div>
                  </div>

                  {parsedTxtPreview.stats.total > 250 && (
                    <div className="rounded-2xl bg-amber-500/10 border border-amber-400/30 p-3 text-xs text-amber-200 leading-relaxed">
                      Large file detected ({parsedTxtPreview.stats.total} prompts). For best speed
                      &amp; free Firebase quota savings, upload up to 200 new prompts at a time via
                      Cloud or download <code>catalog.json</code> for massive offline APK bundles.
                    </div>
                  )}

                  <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                    {parsedTxtPreview.prompts.slice(0, 6).map((p) => (
                      <div
                        key={p.id}
                        className="rounded-xl bg-[#0D061A] border border-white/10 p-2.5 flex items-center gap-3"
                      >
                        <SmartImage
                          src={p.imageUrl}
                          alt={p.title}
                          className="w-10 h-12 rounded-lg object-cover shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-white truncate">{p.title}</p>
                          <p className="text-[11px] text-white/55 truncate">
                            {p.type.toUpperCase()} · {p.category}
                            {p.videoUrl ? ' · MP4 Ready' : ''}
                            {p.isVip ? ' · VIP' : ''}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>

                  {importProgress && (
                    <div className="rounded-xl bg-[#0D061A] border border-[#FF4593]/40 p-3 text-xs text-white/85 font-mono">
                      Publishing batch: {importProgress.done} / {importProgress.total} prompts...
                    </div>
                  )}

                  <div className="flex flex-wrap gap-3 pt-1">
                    <button
                      type="button"
                      disabled={busy || parsedTxtPreview.prompts.length === 0}
                      onClick={handleBulkPublishCloud}
                      className="flex-1 min-w-[200px] min-h-[46px] px-5 rounded-xl brand-gradient text-sm font-semibold text-white cursor-pointer disabled:opacity-50"
                    >
                      {busy
                        ? 'Publishing to Cloud...'
                        : `Publish ${parsedTxtPreview.prompts.length} Prompts Live`}
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadCatalogJson}
                      className="min-h-[46px] px-4 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white flex items-center gap-2 cursor-pointer"
                    >
                      <Download className="w-4 h-4 text-[#FF9E2C]" />
                      Download JSON
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: CATEGORIES */}
        {tab === 'categories' && (
          <div className="grid md:grid-cols-12 gap-6 items-start">
            <form
              onSubmit={handleSaveCategory}
              className="md:col-span-5 rounded-3xl bg-[#140B24] border border-white/10 p-5 space-y-4"
            >
              <h2 className="text-lg font-bold font-display">Add Category Circle</h2>
              <div className="space-y-1.5">
                <label className="text-xs text-white/70">Category Name</label>
                <input
                  type="text"
                  required
                  value={cName}
                  onChange={(e) => setCName(e.target.value)}
                  placeholder="e.g., Couple"
                  className="w-full rounded-xl bg-[#0D061A] border border-white/10 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#FF4593]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs text-white/70">Thumbnail URL</label>
                <input
                  type="text"
                  required
                  value={cThumb}
                  onChange={(e) => setCThumb(e.target.value)}
                  className="w-full rounded-xl bg-[#0D061A] border border-white/10 px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#FF4593]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs text-white/70">Display Order</label>
                <input
                  type="number"
                  min={0}
                  max={999}
                  value={cOrder}
                  onChange={(e) => setCOrder(Number(e.target.value))}
                  className="w-full rounded-xl bg-[#0D061A] border border-white/10 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#FF4593]"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full min-h-[46px] rounded-xl brand-gradient text-sm font-semibold text-white cursor-pointer"
              >
                Save Category
              </button>
            </form>

            <div className="md:col-span-7 grid sm:grid-cols-2 gap-3">
              {categories.map((cat) => (
                <div
                  key={cat.id}
                  className="rounded-2xl bg-[#140B24] border border-white/10 p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <SmartImage
                      src={cat.thumbnailUrl}
                      alt={cat.name}
                      className="w-12 h-12 rounded-full object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">{cat.name}</p>
                      <p className="text-xs text-white/50 font-mono">Order #{cat.order}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await removeCategory(cat.id);
                        notify('Category deleted');
                      } catch (err) {
                        notify(err instanceof Error ? err.message : 'Failed to delete category');
                      }
                    }}
                    className="min-h-[38px] min-w-[38px] rounded-xl bg-rose-500/10 hover:bg-rose-500/20 flex items-center justify-center text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: VIP & ADSTERRA MONETIZATION */}
        {tab === 'monetization' && (
          <div className="grid lg:grid-cols-12 gap-6 items-start">
            <form
              onSubmit={handleSaveMonetization}
              className="lg:col-span-7 rounded-3xl bg-[#140B24] border border-white/10 p-6 space-y-5"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold font-display flex items-center gap-2">
                    <Crown className="w-5 h-5 text-amber-400" />
                    VIP Prompt Monetization (Adsterra)
                  </h2>
                  <p className="text-xs text-white/65 mt-1">
                    Prompts marked as <strong>VIP</strong> show a{' '}
                    <strong>Watch Ad to Unlock</strong> button before{' '}
                    <strong>Generate Prompt</strong> appears.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={mEnabled}
                  onClick={() => setMEnabled((prev) => !prev)}
                  className={`w-12 h-7 rounded-full p-1 transition-colors cursor-pointer shrink-0 ${
                    mEnabled ? 'brand-gradient' : 'bg-white/15'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full bg-white transition-transform ${
                      mEnabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <div className="rounded-2xl bg-[#0D061A] border border-white/10 p-3.5 flex items-center justify-between text-xs">
                <span className="text-white/70">VIP Ad Gate Status</span>
                <span
                  className={`font-semibold ${
                    mEnabled && mDirectLink.trim() ? 'text-emerald-400' : 'text-amber-300'
                  }`}
                >
                  {mEnabled && mDirectLink.trim()
                    ? 'Active (Live on App & Website)'
                    : mEnabled
                    ? 'Needs Direct Link URL'
                    : 'Paused (All VIP prompts open free)'}
                </span>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs text-white/70">Adsterra Direct Link URL</label>
                <input
                  type="url"
                  value={mDirectLink}
                  onChange={(e) => setMDirectLink(e.target.value)}
                  placeholder="https://www.profitablecpmrate.com/..."
                  className="w-full rounded-xl bg-[#0D061A] border border-white/10 px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#FF4593]"
                />
                <p className="text-[11px] text-white/45">
                  Paste your Direct Link from Adsterra Dashboard. Changes sync live to every APK
                  and website user without releasing a new app update.
                </p>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs text-white/70">
                    Ad Wait Verification (Seconds: 3–30)
                  </label>
                  <input
                    type="number"
                    min={3}
                    max={30}
                    required
                    value={mWaitSeconds}
                    onChange={(e) => setMWaitSeconds(Number(e.target.value))}
                    className="w-full rounded-xl bg-[#0D061A] border border-white/10 px-3.5 py-2.5 text-sm font-mono text-white"
                  />
                  <p className="text-[11px] text-white/45">Recommended: 5–8 seconds</p>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs text-white/70">
                    Unlock Duration (Hours: 1–720)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={720}
                    required
                    value={mUnlockHours}
                    onChange={(e) => setMUnlockHours(Number(e.target.value))}
                    className="w-full rounded-xl bg-[#0D061A] border border-white/10 px-3.5 py-2.5 text-sm font-mono text-white"
                  />
                  <p className="text-[11px] text-white/45">
                    How long 1 ad view unlocks that VIP prompt (e.g. 24 hours)
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="submit"
                  disabled={busy}
                  className="px-6 min-h-[46px] rounded-xl brand-gradient text-sm font-semibold text-white cursor-pointer disabled:opacity-50"
                >
                  {busy ? 'Saving...' : 'Save Monetization Settings'}
                </button>
                {mDirectLink.trim() && /^https?:\/\/\S+/i.test(mDirectLink.trim()) && (
                  <a
                    href={mDirectLink.trim()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 min-h-[46px] rounded-xl bg-white/10 text-xs font-medium text-white hover:bg-white/15 inline-flex items-center gap-2"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-[#FF9E2C]" />
                    Test Direct Link
                  </a>
                )}
              </div>
            </form>

            <div className="lg:col-span-5 rounded-3xl bg-[#140B24] border border-white/10 p-6 space-y-4">
              <h3 className="text-base font-bold font-display">
                Adsterra Direct Link Setup Steps
              </h3>
              <ol className="space-y-3 text-xs text-white/75 leading-relaxed list-decimal list-inside">
                <li>
                  Sign up as a <strong className="text-white">Publisher</strong> on{' '}
                  <code className="text-[#FF9E2C]">adsterra.com</code> (no NID/Passport needed to
                  start earning).
                </li>
                <li>
                  Open <strong className="text-white">Direct Links</strong> → click{' '}
                  <strong className="text-white">Add Direct Link</strong>.
                </li>
                <li>
                  Turn <strong className="text-white">OFF</strong> Adult/Erotic &amp; Software/Malware
                  ad categories so users see clean ads, then copy the generated URL.
                </li>
                <li>
                  Paste the URL on the left, turn the switch <strong className="text-white">ON</strong>,
                  and check <strong className="text-white">VIP (Watch Ad to Unlock)</strong> on any
                  prompt inside <em>Prompts Manager</em>.
                </li>
              </ol>
              <div className="rounded-2xl bg-[#0D061A] border border-white/10 p-3.5 text-[11px] text-white/65 leading-relaxed">
                Currently{' '}
                <strong className="text-amber-300">
                  {prompts.filter((p) => p.isVip).length}
                </strong>{' '}
                of your {prompts.length} prompts are marked as VIP.
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: APP UPDATES & APK */}
        {tab === 'updates' && (
          <div className="grid lg:grid-cols-12 gap-6 items-start">
            <form
              onSubmit={handlePublishRelease}
              className="lg:col-span-7 rounded-3xl bg-[#140B24] border border-white/10 p-6 space-y-4"
            >
              <div>
                <h2 className="text-lg font-bold font-display">Push App Update to All Users</h2>
                <p className="text-xs text-white/65 mt-0.5">
                  Installed apps currently run Version Code{' '}
                  <span className="font-mono text-[#FF9E2C]">{APP_VERSION_CODE}</span> (v
                  {APP_VERSION}). Increasing Version Code above {APP_VERSION_CODE} triggers the top{' '}
                  <strong>Update Now</strong> popup on every user&apos;s phone.
                </p>
              </div>

              <div className="grid sm:grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs text-white/70">Version (x.y.z)</label>
                  <input
                    type="text"
                    required
                    value={rVersion}
                    onChange={(e) => setRVersion(e.target.value)}
                    placeholder="1.1.0"
                    className="w-full rounded-xl bg-[#0D061A] border border-white/10 px-3.5 py-2.5 text-sm font-mono text-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs text-white/70">Version Code</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={rCode}
                    onChange={(e) => setRCode(Number(e.target.value))}
                    className="w-full rounded-xl bg-[#0D061A] border border-white/10 px-3.5 py-2.5 text-sm font-mono text-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs text-white/70">APK Size Label</label>
                  <input
                    type="text"
                    value={rSize}
                    onChange={(e) => setRSize(e.target.value)}
                    placeholder="12.4 MB"
                    className="w-full rounded-xl bg-[#0D061A] border border-white/10 px-3.5 py-2.5 text-sm text-white"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs text-white/70">
                  Direct APK Download URL (InfinityFree /downloads/... or GitHub Release link)
                </label>
                <input
                  type="text"
                  required
                  value={rUrl}
                  onChange={(e) => setRUrl(e.target.value)}
                  placeholder="https://yoursite.epizy.com/downloads/PromptZone-v1.1.0.apk"
                  className="w-full rounded-xl bg-[#0D061A] border border-white/10 px-3.5 py-2.5 text-xs text-white"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs text-white/70">Release Notes (shown in popup)</label>
                <textarea
                  rows={3}
                  required
                  value={rNotes}
                  onChange={(e) => setRNotes(e.target.value)}
                  className="w-full rounded-xl bg-[#0D061A] border border-white/10 px-3.5 py-2.5 text-sm text-white"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs text-white/70">Update Mode</label>
                  <select
                    value={rMode}
                    onChange={(e) => setRMode(e.target.value as UpdateMode)}
                    className="w-full rounded-xl bg-[#0D061A] border border-white/10 px-3 py-2.5 text-sm text-white"
                  >
                    <option value="apk">Direct APK Download & Install</option>
                    <option value="ota">Instant OTA Bundle Reload</option>
                  </select>
                </div>
                <label className="flex items-center gap-2.5 text-xs text-white/80 pt-5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rForce}
                    onChange={(e) => setRForce(e.target.checked)}
                    className="accent-[#FF4593]"
                  />
                  Force Update (hide Dismiss button)
                </label>
              </div>

              <div className="flex flex-wrap gap-3 pt-2">
                <button
                  type="submit"
                  disabled={busy}
                  className="px-6 min-h-[46px] rounded-xl brand-gradient text-sm font-semibold text-white cursor-pointer"
                >
                  Save & Push Update Notice
                </button>
                {!standaloneMode && (
                  <button
                    type="button"
                    onClick={onSimulateUpdateInApp}
                    className="px-5 min-h-[46px] rounded-xl bg-white/10 text-sm font-medium text-white hover:bg-white/15 cursor-pointer"
                  >
                    Test Update Popup Now
                  </button>
                )}
              </div>
            </form>

            <div className="lg:col-span-5 rounded-3xl bg-[#140B24] border border-white/10 p-6 space-y-4">
              <h3 className="text-base font-bold font-display">How Updates Work for Users</h3>
              <ul className="space-y-3 text-xs text-white/75 leading-relaxed">
                <li>
                  <strong className="text-white">1. New Prompts:</strong> Adding or editing prompts
                  here updates every user&apos;s phone and website instantly—no app update required.
                </li>
                <li>
                  <strong className="text-white">2. New App Features (OTA / Hosted):</strong> If
                  your APK loads your hosted InfinityFree URL or uses OTA mode, users tap{' '}
                  <em>Update Now</em> and get the new UI automatically.
                </li>
                <li>
                  <strong className="text-white">3. New APK File:</strong> Upload your new `.apk`
                  into InfinityFree <code className="text-[#FF9E2C]">htdocs/downloads/</code>,
                  increment Version Code here, and every user gets the top <em>Update Now</em>{' '}
                  banner to download & install it.
                </li>
              </ul>
            </div>
          </div>
        )}

        {/* TAB 4: DEPLOY GUIDE */}
        {tab === 'deploy' && (
          <div className="grid md:grid-cols-3 gap-6">
            <div className="rounded-3xl bg-[#140B24] border border-white/10 p-6 space-y-4">
              <h2 className="text-lg font-bold font-display">
                1. Build APK & Sites via GitHub Actions
              </h2>
              <ol className="space-y-2.5 text-xs text-white/75 leading-relaxed list-decimal list-inside">
                <li>
                  Sync changes to GitHub (<code className="text-[#FF9E2C]">main</code> branch).
                </li>
                <li>
                  Open the <strong>Actions</strong> tab in GitHub on your phone browser.
                </li>
                <li>
                  Wait for <code className="text-[#FF9E2C]">build-apk.yml</code> to finish—it builds
                  3 bundles: <strong>PromptZone-Release-APK</strong>,{' '}
                  <strong>InfinityFree-Website-Dist</strong>, and{' '}
                  <strong>PromptZone-Admin-Website</strong>.
                </li>
                <li>
                  Download <strong>PromptZone-Release-APK</strong> (
                  <code className="text-[#FF9E2C]">PromptZone-v1.0.0.apk</code>).
                </li>
              </ol>
            </div>

            <div className="rounded-3xl bg-[#140B24] border border-white/10 p-6 space-y-4">
              <h2 className="text-lg font-bold font-display">
                2. Host Public Website + APK on InfinityFree
              </h2>
              <ol className="space-y-2.5 text-xs text-white/75 leading-relaxed list-decimal list-inside">
                <li>
                  Extract <strong>InfinityFree-Website-Dist</strong> and upload everything into
                  InfinityFree&apos;s <code className="text-[#FF9E2C]">htdocs/</code> folder.
                </li>
                <li>
                  Create <code className="text-[#FF9E2C]">htdocs/downloads/</code> and upload{' '}
                  <code className="text-[#FF9E2C]">PromptZone-v1.0.0.apk</code> inside it.
                </li>
                <li>
                  Users on your InfinityFree website tap <strong>Download APK</strong> to install the
                  Android app.
                </li>
              </ol>
            </div>

            <div className="rounded-3xl bg-[#140B24] border border-white/10 p-6 space-y-4">
              <h2 className="text-lg font-bold font-display">
                3. Host Separate Admin Website
              </h2>
              <ol className="space-y-2.5 text-xs text-white/75 leading-relaxed list-decimal list-inside">
                <li>
                  Extract <strong>PromptZone-Admin-Website</strong> from GitHub Actions.
                </li>
                <li>
                  Upload it to a separate host: e.g. <strong>Netlify Drop</strong>, a second
                  InfinityFree subdomain, or Cloudflare Pages.
                </li>
                <li>
                  Add that Admin Website domain in Firebase Console → Authentication → Settings →
                  Authorized domains, then sign in with <code className="text-[#FF9E2C]">{ADMIN_EMAIL}</code>.
                </li>
              </ol>
            </div>
          </div>
        )}
      </div>

      {/* Admin Password Link / Update Modal */}
      {passwordModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-5">
          <div className="max-w-md w-full rounded-3xl bg-[#140B24] border border-white/10 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#FF9E2C]/15 text-[#FF9E2C] flex items-center justify-center">
                  <KeyRound className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold font-display">
                    {hasPasswordProvider ? 'Change Admin Password' : 'Set Admin Password'}
                  </h3>
                  <p className="text-[11px] text-white/55 truncate max-w-[230px]">{user.email}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPasswordModalOpen(false)}
                aria-label="Close password modal"
                className="min-h-[36px] min-w-[36px] rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-white/70 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-white/65 leading-relaxed">
              {hasPasswordProvider
                ? 'Update the password used for Email + Password login. Google Sign-In continues working too.'
                : 'Link a password to your verified Google admin account so you can log in with either Google or Email + Password.'}
            </p>

            {passwordModalMsg && (
              <div
                className={`rounded-xl p-3 text-xs leading-relaxed border ${
                  passwordModalMsg.type === 'ok'
                    ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
                    : 'bg-rose-500/15 border-rose-500/35 text-rose-200'
                }`}
              >
                {passwordModalMsg.text}
              </div>
            )}

            <form onSubmit={handleSaveAdminPassword} className="space-y-3">
              <div className="space-y-1">
                <label className="text-[11px] text-white/70">New Password (min 6 characters)</label>
                <div className="relative">
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Enter a strong password"
                    className="w-full rounded-xl bg-[#0D061A] border border-white/10 px-3.5 pr-11 py-2.5 text-sm text-white focus:outline-none focus:border-[#FF4593]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((prev) => !prev)}
                    aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[32px] min-w-[32px] flex items-center justify-center text-white/50 hover:text-white cursor-pointer"
                  >
                    {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] text-white/70">Confirm Password</label>
                <input
                  type={showNewPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full rounded-xl bg-[#0D061A] border border-white/10 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#FF4593]"
                />
              </div>

              <div className="flex flex-wrap gap-2.5 pt-1">
                <button
                  type="submit"
                  disabled={passwordBusy}
                  className="flex-1 min-w-[160px] min-h-[44px] rounded-xl brand-gradient text-sm font-semibold text-white cursor-pointer disabled:opacity-50"
                >
                  {passwordBusy
                    ? 'Saving...'
                    : hasPasswordProvider
                    ? 'Update Password'
                    : 'Link Password'}
                </button>
                <button
                  type="button"
                  disabled={passwordBusy}
                  onClick={handleSendResetFromModal}
                  className="min-h-[44px] px-4 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium text-white cursor-pointer disabled:opacity-50"
                >
                  Send Reset Email
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
