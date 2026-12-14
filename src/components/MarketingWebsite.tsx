import React, { useState } from 'react';
import {
  ArrowDownToLine,
  ArrowRight,
  Bookmark,
  Check,
  Clapperboard,
  Copy,
  Image as ImageIcon,
  Layers,
  RefreshCw,
  Share2,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { APP_ICON_URL, APP_NAME } from '../constants/appConfig';
import type { AppReleaseConfig, AppRoute, PromptItem } from '../types/prompt';
import { SmartImage } from './SmartImage';

interface MarketingWebsiteProps {
  prompts: PromptItem[];
  releaseConfig: AppReleaseConfig;
  onNavigate: (route: AppRoute) => void;
}

export const MarketingWebsite: React.FC<MarketingWebsiteProps> = ({
  prompts,
  releaseConfig,
  onNavigate,
}) => {
  const [copiedShare, setCopiedShare] = useState(false);
  const [downloadFeedback, setDownloadFeedback] = useState(false);

  const previewPrompts = prompts.slice(0, 4);
  const imageCount = prompts.filter((p) => p.type === 'image').length;
  const videoCount = prompts.filter((p) => p.type === 'video').length;

  const handleDownloadApk = () => {
    setDownloadFeedback(true);
    const link = document.createElement('a');
    link.href = releaseConfig.apkDownloadUrl;
    link.download = `PromptZone-v${releaseConfig.currentVersion}.apk`;
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => setDownloadFeedback(false), 4000);
  };

  const handleShareSite = async () => {
    const url = window.location.origin;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${APP_NAME} — Download Android APK`,
          text: 'Get viral AI image & video prompts in one tap. Download PromptZone APK now!',
          url,
        });
        return;
      } catch {
        // Fallback
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopiedShare(true);
      window.setTimeout(() => setCopiedShare(false), 2000);
    } catch {
      // Ignore
    }
  };

  return (
    <div className="min-h-screen bg-[#090412] text-white">
      {/* 3-Zone Top Bar */}
      <header className="sticky top-0 z-40 bg-[#090412]/85 backdrop-blur-xl border-b border-white/10">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="text-xl font-bold font-display tracking-tight text-white whitespace-nowrap shrink-0"
          >
            Prompt<span className="brand-gradient-text">Zone</span>
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-white/75">
            <a
              href="#prompts"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Prompts
            </a>
            <a
              href="#features"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Features
            </a>
            <a
              href="#updates"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Updates
            </a>
            <button
              type="button"
              onClick={() => onNavigate('app')}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open App
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleDownloadApk}
              className="px-4 py-2 rounded-xl brand-gradient text-xs sm:text-sm font-semibold text-white hover:opacity-95 transition-opacity whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5"
            >
              <ArrowDownToLine className="w-4 h-4" />
              Download APK
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        {/* Hero Split */}
        <section className="max-w-7xl mx-auto px-5 sm:px-8 pt-12 pb-16 lg:pt-20 lg:pb-24">
          <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            {/* Left Proposition */}
            <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
              <div className="flex items-center gap-3 text-xs text-white/65">
                <img
                  src={APP_ICON_URL}
                  alt={APP_NAME}
                  className="w-9 h-9 rounded-xl object-cover border border-white/15"
                />
                <span>Android APK</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums text-[#FF9E2C]">
                  v{releaseConfig.currentVersion}
                </span>
                {releaseConfig.apkSizeLabel && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{releaseConfig.apkSizeLabel}</span>
                  </>
                )}
              </div>

              <h1
                className="font-display font-bold tracking-tight text-white leading-[1.08] max-w-2xl"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.75rem)', textWrap: 'balance' }}
              >
                Viral AI image and video prompts, ready in{' '}
                <span className="brand-gradient-text">one tap</span>
              </h1>

              <p className="text-base sm:text-lg text-white/70 max-w-xl leading-relaxed">
                Browse curated portrait, cinematic, and 3D reel prompts with reference indicators
                and duration tags. Copy any prompt straight into Gemini or Flow—and receive live
                in-app updates whenever new prompts or features ship.
              </p>

              <div className="flex flex-wrap items-center gap-3.5 pt-2">
                <button
                  type="button"
                  onClick={handleDownloadApk}
                  className="min-h-[48px] px-6 py-3 rounded-2xl brand-gradient text-sm font-semibold text-white shadow-xl shadow-[#FF4593]/25 hover:opacity-95 active:scale-[0.99] transition-all flex items-center gap-2 cursor-pointer"
                >
                  <ArrowDownToLine className="w-4 h-4" />
                  Download Android APK (v{releaseConfig.currentVersion})
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('app')}
                  className="min-h-[48px] px-5 py-3 rounded-2xl bg-[#180E29] border border-white/15 text-sm font-semibold text-white hover:bg-white/10 transition-colors flex items-center gap-2 cursor-pointer"
                >
                  Preview Web App
                  <ArrowRight className="w-4 h-4 text-[#FF9E2C]" />
                </button>

                <button
                  type="button"
                  onClick={handleShareSite}
                  aria-label="Share download page"
                  className="min-h-[48px] px-4 py-3 rounded-2xl bg-[#180E29] border border-white/10 text-sm font-medium text-white/80 hover:text-white hover:bg-white/10 transition-colors flex items-center gap-2 cursor-pointer"
                >
                  {copiedShare ? (
                    <Check className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <Share2 className="w-4 h-4" />
                  )}
                  {copiedShare ? 'Link Copied' : 'Share'}
                </button>
              </div>

              {downloadFeedback && (
                <div className="rounded-2xl bg-[#180E29] border border-[#FF4593]/40 p-4 text-xs text-white/85 max-w-xl leading-relaxed">
                  Downloading <span className="font-semibold">PromptZone-v{releaseConfig.currentVersion}.apk</span>.
                  Open the file after download and tap <strong>Install</strong>. If Android Play
                  Protect shows a notice for this new release, tap{' '}
                  <strong>More details → Install anyway</strong>.
                </div>
              )}

              {/* Concrete Live Catalog Metrics */}
              <div className="grid grid-cols-3 gap-4 pt-4 border-t border-white/10 max-w-lg">
                <div>
                  <p className="text-2xl font-bold font-display tabular-nums text-white">
                    {imageCount}+
                  </p>
                  <p className="text-xs text-white/55">Image Prompts</p>
                </div>
                <div>
                  <p className="text-2xl font-bold font-display tabular-nums text-white">
                    {videoCount}+
                  </p>
                  <p className="text-xs text-white/55">Video Reels</p>
                </div>
                <div>
                  <p className="text-2xl font-bold font-display tabular-nums text-[#FF9E2C]">
                    v{releaseConfig.currentVersion}
                  </p>
                  <p className="text-xs text-white/55">Live Release</p>
                </div>
              </div>
            </div>

            {/* Right Interactive Phone Showcase */}
            <div className="lg:col-span-5 flex items-center justify-center">
              <div className="w-full max-w-[340px] rounded-[2.5rem] bg-[#140B24] border border-white/15 p-3.5 shadow-2xl shadow-[#FF4593]/10 space-y-3">
                <div className="flex items-center justify-between px-2 pt-1">
                  <div className="flex items-center gap-2">
                    <img
                      src={APP_ICON_URL}
                      alt={APP_NAME}
                      className="w-6 h-6 rounded-lg object-cover"
                    />
                    <span className="text-sm font-bold font-display">
                      Prompt<span className="brand-gradient-text">Zone</span>
                    </span>
                  </div>
                  <span className="text-[11px] font-mono text-white/55">
                    v{releaseConfig.currentVersion}
                  </span>
                </div>

                {/* Live Update Preview Strip inside Phone */}
                <div className="rounded-xl bg-[#22133B] border border-[#FF4593]/35 px-3 py-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <RefreshCw className="w-3.5 h-3.5 text-[#FF9E2C] shrink-0" />
                    <span className="text-[11px] text-white/85 truncate">
                      Live sync & instant update alerts
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('app')}
                    className="text-[11px] font-semibold text-[#FF9E2C] whitespace-nowrap cursor-pointer"
                  >
                    Open
                  </button>
                </div>

                {/* Mini 2-column Masonry Preview */}
                <div className="grid grid-cols-2 gap-2.5">
                  {previewPrompts.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onNavigate('app')}
                      className="text-left rounded-xl overflow-hidden bg-[#1B1030] border border-white/10 hover:border-[#FF4593]/50 transition-colors cursor-pointer group"
                    >
                      <div className="relative aspect-[3/4] overflow-hidden">
                        <SmartImage
                          src={item.imageUrl}
                          alt={item.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                        <div className="absolute inset-x-0 bottom-0 p-2 bg-gradient-to-t from-black/85 via-black/40 to-transparent">
                          <p className="text-[11px] font-medium text-white line-clamp-2 leading-tight">
                            {item.title}
                          </p>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => onNavigate('app')}
                  className="w-full py-2.5 rounded-xl brand-gradient text-xs font-semibold text-white cursor-pointer"
                >
                  Explore All Prompts Live
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Live Prompts Showcase */}
        <section id="prompts" className="max-w-7xl mx-auto px-5 sm:px-8 py-16 border-t border-white/10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#FF9E2C]">01. Live Catalog</p>
              <h2 className="text-2xl sm:text-3xl font-bold font-display">
                Fresh Image & Video Prompts
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('app')}
              className="text-sm font-semibold text-[#FF9E2C] hover:text-white transition-colors flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
            >
              Open Full Library
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {previewPrompts.map((item) => (
              <div
                key={item.id}
                onClick={() => onNavigate('app')}
                className="rounded-2xl overflow-hidden bg-[#140B24] border border-white/10 hover:border-[#FF4593]/45 transition-all cursor-pointer group"
              >
                <div className="relative aspect-[3/4] overflow-hidden bg-[#0B0516]">
                  <SmartImage
                    src={item.imageUrl}
                    alt={item.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-black/90 via-black/45 to-transparent">
                    <div className="flex items-center gap-1.5 text-[11px] text-white/75 mb-1">
                      <span className="capitalize">{item.type}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.category}</span>
                      {item.hasReference && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#FF9E2C]">REF</span>
                        </>
                      )}
                    </div>
                    <h3 className="text-sm font-semibold text-white line-clamp-2">{item.title}</h3>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Bento Features */}
        <section id="features" className="max-w-7xl mx-auto px-5 sm:px-8 py-16 border-t border-white/10">
          <div className="space-y-2 mb-10 max-w-xl">
            <p className="text-xs font-semibold text-[#FF4593]">02. Built for Creators</p>
            <h2 className="text-2xl sm:text-3xl font-bold font-display">
              Everything needed to find, copy, and launch prompts fast
            </h2>
          </div>

          <div className="grid md:grid-cols-3 gap-5">
            <div className="md:col-span-2 rounded-3xl bg-[#140B24] border border-white/10 p-7 flex flex-col justify-between space-y-6">
              <div className="w-11 h-11 rounded-2xl brand-gradient flex items-center justify-center text-white">
                <Layers className="w-5 h-5" />
              </div>
              <div className="space-y-2">
                <h3 className="text-xl font-bold font-display">
                  Dual Image & Video Prompt Feeds with Reference Tagging
                </h3>
                <p className="text-sm text-white/70 leading-relaxed max-w-2xl">
                  Switch cleanly between portrait/editorial image prompts and vertical 9:16 video
                  reel prompts. See duration labels and REF indicators upfront so you know when to
                  attach a selfie or motion clip.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs text-white/60 pt-2">
                <span className="flex items-center gap-1.5">
                  <ImageIcon className="w-4 h-4 text-[#FF9E2C]" /> Image Masonry
                </span>
                <span className="flex items-center gap-1.5">
                  <Clapperboard className="w-4 h-4 text-[#FF4593]" /> Video Reels
                </span>
                <span className="flex items-center gap-1.5">
                  <Bookmark className="w-4 h-4 text-amber-400" /> Offline Saved Library
                </span>
              </div>
            </div>

            <div className="rounded-3xl bg-[#140B24] border border-white/10 p-7 flex flex-col justify-between space-y-6">
              <div className="w-11 h-11 rounded-2xl bg-white/10 flex items-center justify-center text-[#FF9E2C]">
                <Copy className="w-5 h-5" />
              </div>
              <div className="space-y-2">
                <h3 className="text-xl font-bold font-display">One-Tap Copy & Launch</h3>
                <p className="text-sm text-white/70 leading-relaxed">
                  Copy full structured prompts in one tap or launch directly into Gemini and Flow
                  with your prompt ready to paste.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* How Outside-Play-Store Updates Work */}
        <section id="updates" className="max-w-7xl mx-auto px-5 sm:px-8 py-16 border-t border-white/10">
          <div className="rounded-3xl bg-[#140B24] border border-white/10 p-7 sm:p-10 grid lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-4">
              <p className="text-xs font-semibold text-[#FF9E2C]">03. Direct APK & Instant Updates</p>
              <h2 className="text-2xl sm:text-3xl font-bold font-display">
                Always stay on the latest version—no Play Store required
              </h2>
              <p className="text-sm text-white/70 leading-relaxed">
                New prompts appear automatically in your feed the moment they are published. When a
                new app feature or APK release rolls out, PromptZone alerts you with a one-tap
                Update Now popup right inside the app.
              </p>
              <div className="grid sm:grid-cols-3 gap-4 pt-2">
                <div className="space-y-1">
                  <Smartphone className="w-5 h-5 text-[#FF9E2C]" />
                  <p className="text-sm font-semibold">1. Download APK</p>
                  <p className="text-xs text-white/60">Grab the verified APK directly here.</p>
                </div>
                <div className="space-y-1">
                  <ShieldCheck className="w-5 h-5 text-[#FF4593]" />
                  <p className="text-sm font-semibold">2. Install Easily</p>
                  <p className="text-xs text-white/60">Allow browser install once and open.</p>
                </div>
                <div className="space-y-1">
                  <Sparkles className="w-5 h-5 text-fuchsia-400" />
                  <p className="text-sm font-semibold">3. Auto Update Notice</p>
                  <p className="text-xs text-white/60">Tap Update Now inside the app anytime.</p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 rounded-2xl bg-[#1C1133] border border-white/10 p-6 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-white">Latest Release</span>
                <span className="text-xs font-mono text-[#FF9E2C]">
                  v{releaseConfig.currentVersion}
                </span>
              </div>
              <p className="text-xs text-white/70 leading-relaxed">{releaseConfig.releaseNotes}</p>
              <button
                type="button"
                onClick={handleDownloadApk}
                className="w-full min-h-[46px] rounded-xl brand-gradient text-sm font-semibold text-white flex items-center justify-center gap-2 cursor-pointer"
              >
                <ArrowDownToLine className="w-4 h-4" />
                Download PromptZone APK
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-white/10 py-8 px-5 sm:px-8">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-white/55">
          <div className="flex items-center gap-2">
            <span className="font-display font-bold text-white text-sm">
              Prompt<span className="brand-gradient-text">Zone</span>
            </span>
            <span aria-hidden="true">·</span>
            <span>Curated AI Prompt Library</span>
          </div>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => onNavigate('app')}
              className="hover:text-white cursor-pointer"
            >
              Web App
            </button>
            <button
              type="button"
              onClick={handleDownloadApk}
              className="hover:text-white cursor-pointer"
            >
              Download APK
            </button>
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className="hover:text-white cursor-pointer"
            >
              Admin
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
