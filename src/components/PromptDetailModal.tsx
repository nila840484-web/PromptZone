import React, { useEffect, useRef, useState } from 'react';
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
  X,
} from 'lucide-react';
import { APP_ICON_URL, APP_NAME } from '../constants/appConfig';
import type { MonetizationConfig, PromptItem } from '../types/prompt';
import { SmartImage } from './SmartImage';

interface PromptDetailModalProps {
  prompt: PromptItem | null;
  monetization: MonetizationConfig;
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

export const PromptDetailModal: React.FC<PromptDetailModalProps> = ({
  prompt,
  monetization,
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
  const [adSecondsLeft, setAdSecondsLeft] = useState(0);
  const timerRef = useRef<number | null>(null);
  const adTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (adTimerRef.current) {
      window.clearInterval(adTimerRef.current);
      adTimerRef.current = null;
    }
    setStage('idle');
    setProgress(0);
    setCopied(false);
    setAdVerifying(false);
    setAdSecondsLeft(0);
    setIsVipUnlocked(prompt ? isPromptVipUnlocked(prompt.id) : false);
    return () => {
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      if (adTimerRef.current) {
        window.clearInterval(adTimerRef.current);
        adTimerRef.current = null;
      }
    };
  }, [prompt?.id]);

  if (!prompt) return null;

  const directLinkUrl = monetization.directLinkUrl.trim();
  const vipGateActive = Boolean(prompt.isVip && monetization.enabled && directLinkUrl);
  const needsWatchAd = vipGateActive && !isVipUnlocked;
  const waitTotalSeconds = Math.max(3, Math.min(30, Math.floor(monetization.waitSeconds || 6)));
  const unlockHours = Math.max(1, Math.min(720, Math.floor(monetization.unlockDurationHours || 24)));

  const handleWatchAdToUnlock = () => {
    if (!directLinkUrl) return;
    openExternalUrlSync(directLinkUrl);

    if (adTimerRef.current) {
      window.clearInterval(adTimerRef.current);
      adTimerRef.current = null;
    }

    setAdVerifying(true);
    setAdSecondsLeft(waitTotalSeconds);

    adTimerRef.current = window.setInterval(() => {
      setAdSecondsLeft((prev) => {
        if (prev <= 1) {
          if (adTimerRef.current) {
            window.clearInterval(adTimerRef.current);
            adTimerRef.current = null;
          }
          storePromptVipUnlock(prompt.id, unlockHours);
          setAdVerifying(false);
          setIsVipUnlocked(true);
          onNotify(`VIP prompt unlocked for ${unlockHours}h! Tap Generate Prompt.`);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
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
    <div className="fixed inset-0 z-50 bg-[#090412]/95 backdrop-blur-xl overflow-y-auto">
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
                <div className="w-14 h-14 rounded-full bg-black/55 backdrop-blur-md border border-white/25 flex items-center justify-center text-white">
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
                      <Crown className="w-5 h-5" />
                    </div>
                    <div className="space-y-0.5">
                      <p className="text-sm font-semibold text-white">VIP Prompt Locked</p>
                      <p className="text-xs text-white/65 leading-relaxed">
                        Watch one quick sponsored ad ({waitTotalSeconds}s) to unlock{' '}
                        <strong className="text-white">Generate Prompt</strong> for {unlockHours}h.
                      </p>
                    </div>
                  </div>

                  {!adVerifying ? (
                    <button
                      type="button"
                      onClick={handleWatchAdToUnlock}
                      className="w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-amber-400 via-[#FF9E2C] to-[#FF4593] text-[#140B24] font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20 hover:opacity-95 active:scale-[0.99] transition-all cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      Watch Ad to Unlock
                    </button>
                  ) : (
                    <div className="space-y-2.5">
                      <div className="w-full min-h-[48px] rounded-2xl bg-[#271742] border border-amber-400/35 text-amber-200 font-semibold text-sm flex items-center justify-center gap-2">
                        <Clock className="w-4 h-4 animate-pulse" />
                        Verifying ad view... {adSecondsLeft}s
                      </div>
                      <button
                        type="button"
                        onClick={() => openExternalUrlSync(directLinkUrl)}
                        className="w-full py-1.5 text-xs text-white/60 hover:text-white flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Ad didn&apos;t open? Tap to re-open
                      </button>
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
