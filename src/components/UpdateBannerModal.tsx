import React, { useEffect, useState } from 'react';
import { ArrowDownToLine, CheckCircle2, RefreshCw, Sparkles, X } from 'lucide-react';
import { APP_VERSION } from '../constants/appConfig';
import type { AppReleaseConfig } from '../types/prompt';

interface UpdateBannerModalProps {
  release: AppReleaseConfig;
  isVisible: boolean;
  onDismiss: () => void;
}

export const UpdateBannerModal: React.FC<UpdateBannerModalProps> = ({
  release,
  isVisible,
  onDismiss,
}) => {
  const [installing, setInstalling] = useState(false);
  const [progress, setProgress] = useState(0);
  const [completed, setCompleted] = useState(false);

  useEffect(() => {
    if (!installing) return;
    setProgress(8);
    const timer = window.setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          window.clearInterval(timer);
          setCompleted(true);
          if (release.updateMode === 'ota') {
            window.setTimeout(() => {
              window.location.reload();
            }, 900);
          } else {
            const link = document.createElement('a');
            link.href = release.apkDownloadUrl;
            link.download = `PromptZone-v${release.currentVersion}.apk`;
            if (release.apkDownloadUrl.startsWith('http')) {
              link.target = '_blank';
            }
            link.rel = 'noopener noreferrer';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
          }
          return 100;
        }
        return Math.min(100, prev + 14);
      });
    }, 120);

    return () => window.clearInterval(timer);
  }, [installing, release]);

  if (!isVisible) return null;

  return (
    <>
      {/* Top Floating Popup Banner */}
      <div className="fixed top-safe left-3 right-3 z-50 mx-auto max-w-lg animate-in fade-in slide-in-from-top-3 duration-200">
        <div className="rounded-2xl bg-[#1D1133]/95 backdrop-blur-xl border border-[#FF4593]/35 shadow-2xl shadow-black/60 p-3.5">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl brand-gradient flex items-center justify-center shrink-0 text-white shadow-md">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-white font-display truncate">
                  New Version v{release.currentVersion} Available
                </p>
                {!release.forceUpdate && !installing && (
                  <button
                    type="button"
                    onClick={onDismiss}
                    aria-label="Dismiss update notice"
                    className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg text-white/60 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
              <p className="text-xs text-white/70 mt-0.5 line-clamp-2">{release.releaseNotes}</p>
              <div className="flex items-center gap-3 mt-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setCompleted(false);
                    setInstalling(true);
                  }}
                  className="px-4 py-2 rounded-xl brand-gradient text-xs font-semibold text-white shadow-md hover:opacity-95 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5"
                >
                  <ArrowDownToLine className="w-3.5 h-3.5" />
                  Update Now
                </button>
                <span className="text-[11px] text-white/50 font-mono tabular-nums">
                  v{APP_VERSION} → v{release.currentVersion}
                  {release.apkSizeLabel ? ` · ${release.apkSizeLabel}` : ''}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Download / Install Progress Overlay */}
      {installing && (
        <div className="fixed inset-0 z-[60] bg-black/75 backdrop-blur-md flex items-center justify-center p-5">
          <div className="w-full max-w-sm rounded-3xl bg-[#180E29] border border-white/10 p-6 text-center space-y-4 shadow-2xl">
            <div className="w-14 h-14 rounded-2xl brand-gradient flex items-center justify-center mx-auto text-white">
              {completed ? (
                <CheckCircle2 className="w-7 h-7" />
              ) : (
                <RefreshCw className="w-7 h-7 animate-spin" />
              )}
            </div>
            <div className="space-y-1">
              <h3 className="text-lg font-bold font-display text-white">
                {completed
                  ? release.updateMode === 'ota'
                    ? 'Update Applied!'
                    : 'Update Package Ready'
                  : `Updating to v${release.currentVersion}...`}
              </h3>
              <p className="text-xs text-white/70 leading-relaxed">
                {completed
                  ? release.updateMode === 'ota'
                    ? 'Reloading PromptZone with your new features now.'
                    : 'Your updated PromptZone APK has started downloading. Tap Install on your device notification to finish.'
                  : 'Fetching the latest release bundle and verifying integrity.'}
              </p>
            </div>
            <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full brand-gradient transition-all duration-150"
                style={{ width: `${progress}%` }}
              />
            </div>
            <div className="text-xs font-mono tabular-nums text-white/60">{progress}%</div>
            {completed && release.updateMode === 'apk' && (
              <div className="flex flex-col gap-2 pt-1">
                <a
                  href={release.apkDownloadUrl}
                  download={`PromptZone-v${release.currentVersion}.apk`}
                  className="w-full py-2.5 rounded-xl brand-gradient text-xs font-semibold text-white text-center"
                >
                  Download Again ({release.apkSizeLabel || 'APK'})
                </a>
                {!release.forceUpdate && (
                  <button
                    type="button"
                    onClick={() => {
                      setInstalling(false);
                      onDismiss();
                    }}
                    className="w-full py-2.5 rounded-xl bg-white/10 text-xs font-medium text-white/80 hover:bg-white/15 cursor-pointer"
                  >
                    Close
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
