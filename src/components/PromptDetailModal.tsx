import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Browser } from '@capacitor/browser';
import { Capacitor } from '@capacitor/core';
import {
  Bookmark,
  Check,
  ChevronLeft,
  Clock,
  Copy,
  Crown,
  ExternalLink,
  Play,
  Share2,
  Sparkles,
  WifiOff,
  X,
} from 'lucide-react';
import { APP_ICON_URL, APP_NAME } from '../constants/appConfig';
import type { MonetizationConfig, PromptItem } from '../types/prompt';
import { SmartImage } from './SmartImage';

interface PromptDetailModalProps {
  prompt: PromptItem | null;
  monetization: MonetizationConfig;
  monetizationResolved: boolean;
  isOnline: boolean;
  isSaved: boolean;
  onClose: () => void;
  onToggleSave: (promptId: string) => void;
  onNotify: (msg: string) => void;
}

const VIP_UNLOCK_STORAGE_KEY = 'pz_vip_unlocks';

function readVipUnlocks(): Record<string, number> {
  try {
    const raw = localStorage.getItem(VIP_UNLOCK_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const now = Date.now();
    const cleaned: Record<string, number> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === 'number' && value > now) {
        cleaned[key] = value;
      }
    }
    return cleaned;
  } catch {
    return {};
  }
}

function isPromptVipUnlocked(promptId: string): boolean {
  const unlocks = readVipUnlocks();
  return Boolean(unlocks[promptId] && unlocks[promptId] > Date.now());
}

function storePromptVipUnlock(promptId: string, durationHours: number): void {
  try {
    const unlocks = readVipUnlocks();
    const safeHours = Math.max(1, Math.min(720, Math.floor(durationHours || 24)));
    unlocks[promptId] = Date.now() + safeHours * 60 * 60 * 1000;
    localStorage.setItem(VIP_UNLOCK_STORAGE_KEY, JSON.stringify(unlocks));
  } catch {
    // Ignore storage quota errors
  }
}

function openExternalUrlSync(url: string): void {
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.target = '_blank';
  anchor.rel = 'noopener noreferrer';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}

function isNativePlatformSafe(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export const PromptDetailModal: React.FC<PromptDetailModalProps> = ({
  prompt,
  monetization,
  monetizationResolved,
  isOnline,
  isSaved,
  onClose,
  onToggleSave,
  onNotify,
}) => {
  const [stage, setStage] = useState<'idle' | 'generating' | 'ready'>('idle');
  const [progress, setProgress] = useState(0);
  const [copied, setCopied] = useState(false);
  const [isVipUnlocked, setIsVipUnlocked] = useState(false);
  const [adVerifying, setAdVerifying] = useState(false);
  const [adWarning, setAdWarning] = useState<string | null>(null);
  const [adElapsedSec, setAdElapsedSec] = useState(0);

  const timerRef = useRef<number | null>(null);
  const adOpenedAtRef = useRef<number | null>(null);
  const adLeftScreenRef = useRef<boolean>(false);
  const adPromptIdRef = useRef<string | null>(null);
  const adUiTickRef = useRef<number | null>(null);
  const browserListenerRef = useRef<{ remove: () => Promise<void> } | null>(null);

  const cleanupAdListeners = useCallback(() => {
    if (adUiTickRef.current) {
      window.clearInterval(adUiTickRef.current);
      adUiTickRef.current = null;
    }
    if (browserListenerRef.current) {
      const handle = browserListenerRef.current;
      browserListenerRef.current = null;
      handle.remove().catch(() => {
        // Ignore cleanup errors
      });
    }
    adOpenedAtRef.current = null;
    adLeftScreenRef.current = false;
    adPromptIdRef.current = null;
  }, []);

  const waitTotalSeconds = Math.max(3, Math.min(30, Math.floor(monetization.waitSeconds || 6)));
  const unlockHours = Math.max(1, Math.min(720, Math.floor(monetization.unlockDurationHours || 24)));

  const evaluateAdReturn = useCallback(
    (source: 'browserFinished' | 'visibility') => {
      const startedAt = adOpenedAtRef.current;
      const targetPromptId = adPromptIdRef.current;
      if (!startedAt || !targetPromptId) return;

      // Ignore immediate stray visibility events before the user actually left the page
      if (source === 'visibility' && !adLeftScreenRef.current) {
        return;
      }

      const elapsedMs = Date.now() - startedAt;
      const elapsedSec = Math.floor(elapsedMs / 1000);

      cleanupAdListeners();
      setAdVerifying(false);
      setAdElapsedSec(0);

      if (elapsedSec >= waitTotalSeconds) {
        storePromptVipUnlock(targetPromptId, unlockHours);
        if (prompt && prompt.id === targetPromptId) {
          setIsVipUnlocked(true);
        }
        setAdWarning(null);
        onNotify(`VIP prompt unlocked for ${unlockHours}h! Tap Generate Prompt.`);
      } else {
        const msg = `Ad closed too early (${Math.max(0, elapsedSec)}s / ${waitTotalSeconds}s). Stay on the ad page for at least ${waitTotalSeconds} seconds to unlock.`;
        setAdWarning(msg);
        onNotify(`Stay on the ad for ${waitTotalSeconds}s to unlock`);
      }
    },
    [cleanupAdListeners, onNotify, prompt, unlockHours, waitTotalSeconds]
  );

  // Track user returning from ad via visibilitychange (works for both web tabs and Android fallback)
  useEffect(() => {
    if (!adVerifying) return;
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        adLeftScreenRef.current = true;
      } else if (document.visibilityState === 'visible' && adLeftScreenRef.current) {
        evaluateAdReturn('visibility');
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [adVerifying, evaluateAdReturn]);

  useEffect(() => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    cleanupAdListeners();
    setStage('idle');
    setProgress(0);
    setCopied(false);
    setAdVerifying(false);
    setAdWarning(null);
    setAdElapsedSec(0);
    setIsVipUnlocked(prompt ? isPromptVipUnlocked(prompt.id) : false);
    return () => {
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      cleanupAdListeners();
    };
  }, [prompt?.id, cleanupAdListeners]);

  if (!prompt) return null;

  const directLinkUrl = monetization.directLinkUrl.trim();
  const isVipPrompt = Boolean(prompt.isVip);
  const explicitlyDisabled =
    monetizationResolved && isOnline && (!monetization.enabled || !directLinkUrl);

  // Fail-closed: VIP prompts stay locked offline or while monetization status is loading
  const vipGateActive = isVipPrompt && !explicitlyDisabled;
  const offlineBlocked = vipGateActive && !isVipUnlocked && !isOnline;
  const configPending = vipGateActive && !isVipUnlocked && isOnline && !monetizationResolved;
  const needsWatchAd = vipGateActive && !isVipUnlocked;

  const openAdInApp = async () => {
    if (!directLinkUrl) return;
    if (isNativePlatformSafe()) {
      try {
        if (browserListenerRef.current) {
          await browserListenerRef.current.remove().catch(() => {});
          browserListenerRef.current = null;
        }
        browserListenerRef.current = await Browser.addListener('browserFinished', () => {
          evaluateAdReturn('browserFinished');
        });
        await Browser.open({
          url: directLinkUrl,
          toolbarColor: '#090412',
          presentationStyle: 'fullscreen',
        });
        return;
      } catch {
        // Fallback to standard external link if Custom Tab fails on older devices
      }
    }
    openExternalUrlSync(directLinkUrl);
  };

  const handleWatchAdToUnlock = async () => {
    if (!isOnline) {
      setAdWarning('No internet connection. Connect to mobile data or Wi-Fi to watch the ad and unlock this VIP prompt.');
      onNotify('Internet required to unlock VIP prompt');
      return;
    }
    if (!directLinkUrl) {
      setAdWarning('Ad link is still loading. Please wait a moment and try again.');
      return;
    }

    cleanupAdListeners();
    setAdWarning(null);
    adOpenedAtRef.current = Date.now();
    adLeftScreenRef.current = false;
    adPromptIdRef.current = prompt.id;
    setAdVerifying(true);
    setAdElapsedSec(0);

    adUiTickRef.current = window.setInterval(() => {
      if (!adOpenedAtRef.current) return;
      setAdElapsedSec(Math.floor((Date.now() - adOpenedAtRef.current) / 1000));
    }, 1000);

    await openAdInApp();
  };

  const handleCancelAdAttempt = () => {
    cleanupAdListeners();
    setAdVerifying(false);
    setAdElapsedSec(0);
    setAdWarning('Ad cancelled. Watch the sponsored ad to unlock Generate Prompt.');
  };

  const startGenerate = () => {
    if (needsWatchAd) return;
    if (timerRef.current) window.clearInterval(timerRef.current);
    setStage('generating');
    setProgress(12);
    timerRef.current = window.setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          if (timerRef.current) window.clearInterval(timerRef.current);
          setStage('ready');
          return 100;
        }
        return Math.min(100, prev + 16);
      });
    }, 95);
  };

  const cancelGenerate = () => {
    if (timerRef.current) window.clearInterval(timerRef.current);
    setStage('idle');
    setProgress(0);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(prompt.promptText);
      setCopied(true);
      onNotify('Prompt copied to clipboard');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      onNotify('Could not access clipboard');
    }
  };

  const handleTryExternal = async (url: string, label: string) => {
    try {
      await navigator.clipboard.writeText(prompt.promptText);
      onNotify(`Prompt copied! Opening ${label}...`);
    } catch {
      onNotify(`Opening ${label}...`);
    }
    openExternalUrlSync(url);
  };

  const handleShare = async () => {
    const shareText = `${prompt.title}\n\nPrompt:\n${prompt.promptText}\n\nShared via ${APP_NAME}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${prompt.title} — ${APP_NAME}`,
          text: shareText,
        });
        return;
      } catch {
        // Fallback to copy
      }
    }
    try {
      await navigator.clipboard.writeText(shareText);
      onNotify('Prompt link & text copied for sharing');
    } catch {
      onNotify('Share unavailable on this device');
    }
  };

  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (progress / 100) * circumference;

  return (
    <div className="fixed inset-0 z-50 bg-[#090412] overflow-y-auto">
      <div className="max-w-2xl mx-auto min-h-screen flex flex-col px-4 pt-safe pb-safe">
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-4 pb-4">
          <button
            type="button"
            onClick={onClose}
            aria-label="Back to feed"
            className="min-h-[44px] min-w-[44px] rounded-2xl bg-[#180E29] border border-white/10 flex items-center justify-center text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-2.5">
            <img
              src={APP_ICON_URL}
              alt={APP_NAME}
              className="w-8 h-8 rounded-xl object-cover"
            />
            <span className="text-lg font-bold font-display tracking-tight text-white">
              Prompt<span className="brand-gradient-text">Zone</span>
            </span>
          </div>

          <button
            type="button"
            onClick={() => onToggleSave(prompt.id)}
            aria-label={isSaved ? 'Remove bookmark' : 'Bookmark prompt'}
            className={`min-h-[44px] min-w-[44px] rounded-2xl border flex items-center justify-center transition-colors cursor-pointer ${
              isSaved
                ? 'bg-[#FF4593]/20 border-[#FF4593]/60 text-[#FF9E2C]'
                : 'bg-[#180E29] border-white/10 text-white/80 hover:bg-white/10'
            }`}
          >
            <Bookmark className={`w-5 h-5 ${isSaved ? 'fill-current' : ''}`} />
          </button>
        </div>

        {/* Main Card Container */}
        <div className="rounded-3xl bg-[#140B24] border border-white/12 p-4 sm:p-6 space-y-5 shadow-2xl">
          {/* Preview Media */}
          <div className="relative rounded-2xl overflow-hidden bg-[#0B0516] max-h-[440px] flex items-center justify-center">
            {prompt.type === 'video' && prompt.videoUrl ? (
              <video
                src={prompt.videoUrl}
                poster={prompt.imageUrl}
                controls
                controlsList="nodownload"
                preload="metadata"
                playsInline
                onContextMenu={(e) => e.preventDefault()}
                className="w-full max-h-[440px] object-contain"
              />
            ) : (
              <SmartImage
                src={prompt.imageUrl}
                alt={prompt.title}
                className="w-full max-h-[440px] object-contain mx-auto"
              />
            )}

            {prompt.type === 'video' && !prompt.videoUrl && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/25 pointer-events-none">
                <div className="w-14 h-14 rounded-full bg-black/70 border border-white/25 flex items-center justify-center text-white">
                  <Play className="w-6 h-6 fill-current ml-0.5" />
                </div>
              </div>
            )}
          </div>

          {/* Title & Clean Unboxed Metadata */}
          <div className="space-y-1.5">
            <h2 className="text-xl font-bold font-display text-white leading-snug">
              {prompt.title}
            </h2>
            <div className="flex flex-wrap items-center gap-2 text-xs text-white/60">
              <span className="font-medium text-white/85 capitalize">{prompt.type} Prompt</span>
              {vipGateActive && (
                <>
                  <span aria-hidden="true">·</span>
                  <span
                    className={`inline-flex items-center gap-1 font-semibold ${
                      isVipUnlocked ? 'text-emerald-400' : 'text-amber-300'
                    }`}
                  >
                    <Crown className="w-3.5 h-3.5" />
                    {isVipUnlocked ? 'VIP Unlocked' : 'VIP'}
                  </span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span>{prompt.category}</span>
              {prompt.hasReference && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#FF9E2C] font-medium">
                    REF{prompt.referenceCount > 1 ? ` x${prompt.referenceCount}` : ''}
                  </span>
                </>
              )}
              {prompt.duration && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{prompt.duration}</span>
                </>
              )}
              {prompt.tags.slice(0, 3).map((tag) => (
                <React.Fragment key={tag}>
                  <span aria-hidden="true">·</span>
                  <span>{tag}</span>
                </React.Fragment>
              ))}
            </div>
          </div>

          {/* Stage 1: VIP Watch Ad Gate OR Generate Prompt CTA */}
          {stage === 'idle' && (
            <div className="space-y-3">
              {needsWatchAd ? (
                <div className="rounded-2xl bg-[#1C1030] border border-amber-400/35 p-4 space-y-3.5">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-400/15 text-amber-300 flex items-center justify-center shrink-0">
                      {offlineBlocked ? <WifiOff className="w-5 h-5" /> : <Crown className="w-5 h-5" />}
                    </div>
                    <div className="space-y-0.5">
                      <p className="text-sm font-semibold text-white">
                        {offlineBlocked ? 'Internet Required for VIP Prompt' : 'VIP Prompt Locked'}
                      </p>
                      <p className="text-xs text-white/65 leading-relaxed">
                        {offlineBlocked ? (
                          'Turn on Wi-Fi or mobile data to watch one short sponsored ad and unlock this VIP prompt.'
                        ) : configPending ? (
                          'Checking VIP ad settings... Please stay connected to the internet.'
                        ) : (
                          <>
                            Stay on the sponsored ad for at least{' '}
                            <strong className="text-white">{waitTotalSeconds}s</strong> inside the
                            app browser, then press Back to unlock{' '}
                            <strong className="text-white">Generate Prompt</strong> for{' '}
                            {unlockHours}h.
                          </>
                        )}
                      </p>
                    </div>
                  </div>

                  {adWarning && (
                    <div className="rounded-xl bg-rose-500/15 border border-rose-500/35 px-3 py-2 text-xs text-rose-200 leading-relaxed">
                      {adWarning}
                    </div>
                  )}

                  {offlineBlocked ? (
                    <button
                      type="button"
                      disabled
                      className="w-full min-h-[48px] rounded-2xl bg-white/10 border border-white/10 text-white/55 font-semibold text-sm flex items-center justify-center gap-2 cursor-not-allowed"
                    >
                      <WifiOff className="w-4 h-4" />
                      Offline — Connect to Unlock
                    </button>
                  ) : !adVerifying ? (
                    <button
                      type="button"
                      disabled={configPending || !directLinkUrl}
                      onClick={handleWatchAdToUnlock}
                      className="w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-amber-400 via-[#FF9E2C] to-[#FF4593] text-[#140B24] font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20 hover:opacity-95 active:scale-[0.99] transition-all cursor-pointer disabled:opacity-50"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      {configPending ? 'Loading Ad...' : 'Watch Ad to Unlock'}
                    </button>
                  ) : (
                    <div className="space-y-2.5">
                      <div className="w-full min-h-[48px] rounded-2xl bg-[#271742] border border-amber-400/35 text-amber-200 font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 px-3 text-center">
                        <Clock className="w-4 h-4 shrink-0" />
                        {adElapsedSec >= waitTotalSeconds
                          ? 'Ad complete! Press Back from the ad screen to unlock.'
                          : `Waiting for ad view... (${adElapsedSec}s / ${waitTotalSeconds}s min)`}
                      </div>
                      <div className="flex items-center justify-center gap-4">
                        <button
                          type="button"
                          onClick={openAdInApp}
                          className="py-1.5 text-xs text-white/70 hover:text-white flex items-center gap-1.5 cursor-pointer"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          Re-open ad
                        </button>
                        <button
                          type="button"
                          onClick={handleCancelAdAttempt}
                          className="py-1.5 text-xs text-rose-300 hover:text-rose-200 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={startGenerate}
                  className="w-full min-h-[48px] rounded-2xl brand-gradient text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-lg shadow-[#FF4593]/20 hover:opacity-95 active:scale-[0.99] transition-all cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  Generate Prompt
                </button>
              )}

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => onToggleSave(prompt.id)}
                  className="min-h-[44px] rounded-2xl bg-[#1E1233] border border-white/10 text-sm font-medium text-white hover:bg-white/10 transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Bookmark className={`w-4 h-4 text-[#FF9E2C] ${isSaved ? 'fill-current' : ''}`} />
                  {isSaved ? 'Saved' : 'Save'}
                </button>
                <button
                  type="button"
                  onClick={handleShare}
                  className="min-h-[44px] rounded-2xl bg-[#1E1233] border border-white/10 text-sm font-medium text-white hover:bg-white/10 transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Share2 className="w-4 h-4 text-white/80" />
                  Share
                </button>
              </div>
            </div>
          )}

          {/* Stage 2: Generating Progress Circle */}
          {stage === 'generating' && (
            <div className="space-y-3">
              <div className="rounded-2xl bg-[#1B0F30] border border-white/10 py-8 px-4 flex flex-col items-center justify-center gap-3">
                <div className="relative w-24 h-24 flex items-center justify-center">
                  <svg className="w-24 h-24 -rotate-90" viewBox="0 0 96 96">
                    <circle
                      cx="48"
                      cy="48"
                      r={radius}
                      fill="none"
                      stroke="rgba(255,255,255,0.1)"
                      strokeWidth="6"
                    />
                    <circle
                      cx="48"
                      cy="48"
                      r={radius}
                      fill="none"
                      stroke="url(#promptProgressGrad)"
                      strokeWidth="6"
                      strokeLinecap="round"
                      strokeDasharray={circumference}
                      strokeDashoffset={strokeDashoffset}
                      className="transition-all duration-100"
                    />
                    <defs>
                      <linearGradient id="promptProgressGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="#FF9E2C" />
                        <stop offset="100%" stopColor="#FF4593" />
                      </linearGradient>
                    </defs>
                  </svg>
                  <span className="absolute text-base font-bold font-mono tabular-nums text-white">
                    {progress}%
                  </span>
                </div>
                <p className="text-sm text-white/70">Preparing your prompt...</p>
              </div>
              <button
                type="button"
                onClick={cancelGenerate}
                className="w-full min-h-[44px] rounded-2xl bg-[#24133D] border border-white/10 text-sm font-medium text-white/85 hover:bg-white/10 flex items-center justify-center gap-2 cursor-pointer"
              >
                <X className="w-4 h-4 text-rose-400" />
                Cancel
              </button>
            </div>
          )}

          {/* Stage 3: Generated Prompt Result */}
          {stage === 'ready' && (
            <div className="space-y-3.5 animate-in fade-in duration-200">
              <div className="rounded-2xl bg-[#1A0F2E] border border-[#FF4593]/35 p-4 space-y-2">
                <p className="text-xs font-semibold text-[#FF9E2C]">Your Generated Prompt</p>
                <p className="text-sm text-white/90 leading-relaxed whitespace-pre-wrap select-all">
                  {prompt.promptText}
                </p>
              </div>

              <button
                type="button"
                onClick={handleCopy}
                className="w-full min-h-[48px] rounded-2xl brand-gradient text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-lg shadow-[#FF4593]/20 hover:opacity-95 active:scale-[0.99] transition-all cursor-pointer"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copied ? 'Copied Prompt' : 'Copy Prompt'}
              </button>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => handleTryExternal('https://gemini.google.com/app', 'Gemini')}
                  className="min-h-[44px] rounded-2xl bg-[#1E1233] border border-white/10 text-sm font-medium text-white hover:bg-white/10 transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4 text-sky-400" />
                  Try Gemini
                </button>
                <button
                  type="button"
                  onClick={() => handleTryExternal('https://labs.google/fx/tools/flow', 'Flow')}
                  className="min-h-[44px] rounded-2xl bg-[#1E1233] border border-white/10 text-sm font-medium text-white hover:bg-white/10 transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <ExternalLink className="w-4 h-4 text-emerald-400" />
                  Try Flow
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => onToggleSave(prompt.id)}
                  className="min-h-[44px] rounded-2xl bg-[#1E1233] border border-white/10 text-sm font-medium text-white hover:bg-white/10 transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Bookmark className={`w-4 h-4 text-[#FF9E2C] ${isSaved ? 'fill-current' : ''}`} />
                  {isSaved ? 'Saved' : 'Save'}
                </button>
                <button
                  type="button"
                  onClick={handleShare}
                  className="min-h-[44px] rounded-2xl bg-[#1E1233] border border-white/10 text-sm font-medium text-white hover:bg-white/10 transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Share2 className="w-4 h-4 text-white/80" />
                  Share
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
