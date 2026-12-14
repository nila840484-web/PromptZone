import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Sparkles } from 'lucide-react';
import { APP_NAME, APP_TAGLINE, APP_VERSION, LAUNCH_EMBLEM_URL } from '../constants/appConfig';

interface CinematicSplashProps {
  visible: boolean;
  onFinish: () => void;
}

const STATUS_MESSAGES = [
  'Initializing studio engine...',
  'Syncing curated AI prompts...',
  'Preparing high-res previews...',
  'Ready to create',
];

export const CinematicSplash: React.FC<CinematicSplashProps> = ({ visible, onFinish }) => {
  const [percent, setPercent] = useState(1);

  useEffect(() => {
    if (!visible) return;
    setPercent(1);
    const start = performance.now();
    const durationMs = 2100;
    let rafId = 0;
    let doneTimer: number | null = null;

    const tick = (now: number) => {
      const elapsed = now - start;
      const linear = Math.min(1, elapsed / durationMs);
      // Smooth easeOutCubic curve from 1 to 100
      const eased = 1 - Math.pow(1 - linear, 2.2);
      const nextValue = Math.max(1, Math.min(100, Math.round(1 + eased * 99)));
      setPercent(nextValue);

      if (linear < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        doneTimer = window.setTimeout(() => {
          onFinish();
        }, 220);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      if (doneTimer) window.clearTimeout(doneTimer);
    };
  }, [visible, onFinish]);

  const statusText =
    percent < 32
      ? STATUS_MESSAGES[0]
      : percent < 68
      ? STATUS_MESSAGES[1]
      : percent < 96
      ? STATUS_MESSAGES[2]
      : STATUS_MESSAGES[3];

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="promptzone-cinematic-splash"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.03 }}
          transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-[70] bg-[#090412] text-white flex flex-col items-center justify-between px-6 pt-safe pb-safe overflow-hidden select-none"
        >
          {/* Ambient Cinematic Light Field */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            <motion.div
              animate={{
                scale: [1, 1.15, 1],
                opacity: [0.32, 0.5, 0.32],
              }}
              transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute left-1/2 top-[42%] -translate-x-1/2 -translate-y-1/2 w-[340px] h-[340px] rounded-full blur-[95px]"
              style={{
                background:
                  'radial-gradient(circle, rgba(255,69,147,0.45) 0%, rgba(255,158,44,0.28) 45%, rgba(9,4,18,0) 75%)',
              }}
            />
            <motion.div
              animate={{
                scale: [1.1, 0.95, 1.1],
                opacity: [0.2, 0.36, 0.2],
              }}
              transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute left-1/2 top-[38%] -translate-x-1/2 -translate-y-1/2 w-[440px] h-[440px] rounded-full blur-[120px] bg-fuchsia-700/25"
            />
          </div>

          {/* Top Version Pill */}
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.1 }}
            className="relative z-10 pt-3 flex items-center gap-2 text-[11px] font-mono tracking-wider text-white/55"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#FF9E2C]" />
            <span>PROMPTZONE STUDIO · v{APP_VERSION}</span>
          </motion.div>

          {/* Center Iconic Motion Emblem + Typography */}
          <div className="relative z-10 flex flex-col items-center text-center max-w-xs">
            <div className="relative w-52 h-52 sm:w-60 sm:h-60 flex items-center justify-center">
              {/* Outer Rotating Gradient Halo Ring */}
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 14, repeat: Infinity, ease: 'linear' }}
                className="absolute inset-3 rounded-full border border-[#FF4593]/25"
                style={{
                  boxShadow:
                    '0 0 40px rgba(255, 69, 147, 0.18), inset 0 0 24px rgba(255, 158, 44, 0.12)',
                }}
              />
              <motion.div
                animate={{ rotate: -360 }}
                transition={{ duration: 20, repeat: Infinity, ease: 'linear' }}
                className="absolute inset-0 rounded-full border border-dashed border-white/10"
              />

              {/* Iconic Artwork with Seamless Radial Vignette */}
              <motion.div
                initial={{ opacity: 0, scale: 0.78, y: 14 }}
                animate={{
                  opacity: 1,
                  scale: [1, 1.03, 1],
                  y: [0, -5, 0],
                }}
                transition={{
                  opacity: { duration: 0.65, ease: [0.22, 1, 0.36, 1] },
                  scale: { duration: 3.2, repeat: Infinity, ease: 'easeInOut' },
                  y: { duration: 3.2, repeat: Infinity, ease: 'easeInOut' },
                }}
                className="relative w-44 h-44 sm:w-52 sm:h-52 rounded-full overflow-hidden"
                style={{
                  WebkitMaskImage:
                    'radial-gradient(circle, rgba(0,0,0,1) 54%, rgba(0,0,0,0.6) 72%, rgba(0,0,0,0) 96%)',
                  maskImage:
                    'radial-gradient(circle, rgba(0,0,0,1) 54%, rgba(0,0,0,0.6) 72%, rgba(0,0,0,0) 96%)',
                }}
              >
                <img
                  src={LAUNCH_EMBLEM_URL}
                  alt={APP_NAME}
                  className="w-full h-full object-cover scale-105"
                />
              </motion.div>
            </div>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="space-y-1.5 mt-2"
            >
              <h1 className="text-4xl font-extrabold font-display tracking-tight text-white">
                Prompt<span className="brand-gradient-text">Zone</span>
              </h1>
              <p className="text-xs sm:text-sm text-white/65 font-medium tracking-wide">
                {APP_TAGLINE}
              </p>
            </motion.div>
          </div>

          {/* Bottom 1 → 100 Cinematic Countdown Bar */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.25 }}
            className="relative z-10 w-full max-w-xs pb-6 space-y-3"
          >
            <div className="flex items-end justify-between">
              <span className="text-xs text-white/60 font-medium">{statusText}</span>
              <span className="text-xl font-bold font-mono tabular-nums brand-gradient-text leading-none">
                {percent}%
              </span>
            </div>

            <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden p-[1px]">
              <div
                className="h-full rounded-full brand-gradient transition-[width] duration-75 ease-out shadow-[0_0_14px_rgba(255,69,147,0.65)]"
                style={{ width: `${percent}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-[10px] font-mono text-white/35">
              <span>01</span>
              <button
                type="button"
                onClick={onFinish}
                className="text-white/45 hover:text-white transition-colors cursor-pointer py-0.5 px-2"
              >
                Skip →
              </button>
              <span>100</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
