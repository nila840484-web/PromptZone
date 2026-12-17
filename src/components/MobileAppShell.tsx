import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowUpDown,
  Bookmark,
  CheckCircle2,
  ChevronRight,
  Clapperboard,
  Crown,
  Globe,
  HelpCircle,
  Image as ImageIcon,
  Info,
  LayoutGrid,
  Menu,
  Play,
  RefreshCw,
  Search,
  Share2,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { APP_ICON_URL, APP_NAME, APP_VERSION, APP_VERSION_CODE } from '../constants/appConfig';
import type {
  AppReleaseConfig,
  AppRoute,
  CategoryItem,
  MobileTab,
  MonetizationConfig,
  PromptItem,
} from '../types/prompt';
import { PromptDetailModal } from './PromptDetailModal';
import { SmartImage } from './SmartImage';

interface MobileAppShellProps {
  prompts: PromptItem[];
  categories: CategoryItem[];
  releaseConfig: AppReleaseConfig;
  monetization: MonetizationConfig;
  savedIds: string[];
  isNativeApp: boolean;
  onToggleSave: (promptId: string) => void;
  onClearSaved: () => void;
  onNavigate: (route: AppRoute) => void;
  onTriggerUpdateCheck: () => void;
}

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function getResponsiveColumns(): number {
  if (typeof window === 'undefined') return 2;
  if (window.innerWidth >= 1024) return 4;
  if (window.innerWidth >= 768) return 3;
  return 2;
}

export const MobileAppShell: React.FC<MobileAppShellProps> = ({
  prompts,
  categories,
  releaseConfig,
  monetization,
  savedIds,
  isNativeApp,
  onToggleSave,
  onClearSaved,
  onNavigate,
  onTriggerUpdateCheck,
}) => {
  const [activeTab, setActiveTab] = useState<MobileTab>('image');
  const [searchQuery, setSearchQuery] = useState('');
  const [savedSearchQuery, setSavedSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [onlyWithRef, setOnlyWithRef] = useState(false);
  const [sortBy, setSortBy] = useState<'latest' | 'popular'>('latest');
  const [savedFilter, setSavedFilter] = useState<'all' | 'image' | 'video'>('all');
  const [selectedPrompt, setSelectedPrompt] = useState<PromptItem | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [updateAlertsEnabled, setUpdateAlertsEnabled] = useState(() => {
    try {
      return localStorage.getItem('pz_update_alerts') !== 'false';
    } catch {
      return true;
    }
  });
  const [infoModal, setInfoModal] = useState<'about' | 'privacy' | 'help' | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [columnCount, setColumnCount] = useState<number>(() => getResponsiveColumns());
  const [visibleCount, setVisibleCount] = useState<number>(36);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onResize = () => setColumnCount(getResponsiveColumns());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    setVisibleCount(36);
  }, [activeTab, selectedCategory, onlyWithRef, searchQuery, sortBy, savedFilter, savedSearchQuery]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 2600);
  };

  const imagePrompts = useMemo(() => prompts.filter((p) => p.type === 'image'), [prompts]);
  const videoPrompts = useMemo(() => prompts.filter((p) => p.type === 'video'), [prompts]);

  const activeTypePrompts = activeTab === 'video' ? videoPrompts : imagePrompts;

  const filteredPrompts = useMemo(() => {
    let list = [...activeTypePrompts];
    if (selectedCategory === 'with-ref' || onlyWithRef) {
      list = list.filter((p) => p.hasReference);
    } else if (selectedCategory === 'trending') {
      list = list.filter((p) => p.isTrending);
    } else if (selectedCategory !== 'all') {
      list = list.filter(
        (p) => p.category.toLowerCase() === selectedCategory.toLowerCase()
      );
    }

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.promptText.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.tags.some((t) => t.toLowerCase().includes(q))
      );
    }

    if (sortBy === 'popular') {
      list.sort((a, b) => b.savesCount - a.savesCount);
    }
    return list;
  }, [activeTypePrompts, selectedCategory, onlyWithRef, searchQuery, sortBy]);

  const savedPromptsList = useMemo(() => {
    let list = prompts.filter((p) => savedIds.includes(p.id));
    if (savedFilter !== 'all') {
      list = list.filter((p) => p.type === savedFilter);
    }
    const q = savedSearchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.promptText.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q)
      );
    }
    return list;
  }, [prompts, savedIds, savedFilter, savedSearchQuery]);

  const activeFeedList = activeTab === 'saved' ? savedPromptsList : filteredPrompts;
  const hasMorePrompts = activeFeedList.length > visibleCount;

  useEffect(() => {
    if (!hasMorePrompts) return;
    const target = loadMoreRef.current;
    if (!target || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisibleCount((prev) => prev + 36);
        }
      },
      { rootMargin: '400px 0px' }
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [hasMorePrompts, visibleCount, activeTab]);

  const activeFeedList = activeTab === 'saved' ? savedPromptsList : filteredPrompts;
  const hasMorePrompts = activeFeedList.length > visibleCount;

  useEffect(() => {
    if (!hasMorePrompts) return;
    const target = loadMoreRef.current;
    if (!target || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisibleCount((prev) => prev + 36);
        }
      },
      { rootMargin: '400px 0px' }
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [hasMorePrompts, visibleCount, activeTab]);

  const hasRemoteUpdate = releaseConfig.versionCode > APP_VERSION_CODE;

  const handleShareApp = async () => {
    const url = window.location.origin;
    const text = `Download ${APP_NAME} — Curated AI Image & Video Prompts Library! ${url}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: APP_NAME, text, url });
        return;
      } catch {
        // Fallback
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      showToast('App website link copied to share');
    } catch {
      showToast('Share unavailable');
    }
  };

  const handleClearCache = () => {
    onClearSaved();
    setSearchQuery('');
    setSavedSearchQuery('');
    setSelectedCategory('all');
    showToast('Saved cache cleared');
  };

  const renderFeedHeader = (mode: 'image' | 'video') => (
    <header className="space-y-3.5">
      <div>
        <p className="text-[11px] font-medium text-white/55">{getTimeGreeting()}</p>
        <h1 className="text-2xl sm:text-3xl font-bold font-display tracking-tight text-white">
          {mode === 'image' ? 'Find your next ' : 'Explore video '}
          <span className="brand-gradient-text">prompt</span>
        </h1>
      </div>

      {/* Search Bar */}
      <div className="flex items-center gap-2 rounded-2xl bg-[#180E29] border border-white/10 px-3 py-1.5 focus-within:border-[#FF4593]/60 transition-colors">
        <Sparkles className="w-4 h-4 text-[#FF9E2C] shrink-0" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={
            mode === 'image'
              ? 'Search prompts... portrait, snow, golden hour'
              : 'Search video prompts... 3D story, car, motion'
          }
          className="w-full bg-transparent text-sm text-white placeholder:text-white/40 focus:outline-none py-1.5 min-w-0"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            aria-label="Clear search"
            className="min-h-[36px] min-w-[36px] flex items-center justify-center text-white/50 hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        )}
        <button
          type="button"
          onClick={() => setOnlyWithRef((v) => !v)}
          title="Filter prompts requiring reference photo/video"
          className={`min-h-[36px] px-2.5 sm:px-3 rounded-xl text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
            onlyWithRef
              ? 'brand-gradient text-white'
              : 'bg-white/5 text-white/75 hover:bg-white/10'
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span className="sm:hidden">Ref</span>
          <span className="hidden sm:inline">Ref Only</span>
        </button>
      </div>

      {/* Circular Story-Style Category Scroller */}
      <div className="flex items-start gap-3.5 overflow-x-auto no-scrollbar pb-1">
        <button
          type="button"
          onClick={() => {
            setSelectedCategory('all');
            setOnlyWithRef(false);
          }}
          className="flex flex-col items-center gap-1.5 shrink-0 cursor-pointer group"
        >
          <div
            className={`w-14 h-14 sm:w-16 sm:h-16 rounded-full p-[2px] transition-transform group-active:scale-95 ${
              selectedCategory === 'all' && !onlyWithRef
                ? 'brand-gradient shadow-md shadow-[#FF4593]/25'
                : 'bg-white/15'
            }`}
          >
            <div className="w-full h-full rounded-full bg-[#180E29] flex items-center justify-center">
              <LayoutGrid className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
            </div>
          </div>
          <span className="text-[11px] sm:text-xs font-medium text-white">All</span>
          <span className="text-[10px] sm:text-[11px] text-white/45 font-mono tabular-nums -mt-1">
            {activeTypePrompts.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setSelectedCategory('with-ref');
            setOnlyWithRef(false);
          }}
          className="flex flex-col items-center gap-1.5 shrink-0 cursor-pointer group"
        >
          <div
            className={`w-14 h-14 sm:w-16 sm:h-16 rounded-full p-[2px] transition-transform group-active:scale-95 ${
              selectedCategory === 'with-ref'
                ? 'brand-gradient shadow-md shadow-[#FF4593]/25'
                : 'bg-white/15'
            }`}
          >
            <div className="w-full h-full rounded-full overflow-hidden bg-[#180E29]">
              <SmartImage
                src={APP_ICON_URL}
                alt="With reference"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
          <span className="text-[11px] sm:text-xs font-medium text-white/85 whitespace-nowrap">With Ref</span>
          <span className="text-[10px] sm:text-[11px] text-white/45 font-mono tabular-nums -mt-1">
            {activeTypePrompts.filter((p) => p.hasReference).length}
          </span>
        </button>

        {categories.map((cat) => {
          const count =
            cat.slug === 'trending'
              ? activeTypePrompts.filter((p) => p.isTrending).length
              : activeTypePrompts.filter(
                  (p) => p.category.toLowerCase() === cat.name.toLowerCase()
                ).length;
          if (count === 0) return null;
          const active = selectedCategory.toLowerCase() === cat.name.toLowerCase();
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                setSelectedCategory(cat.name);
                setOnlyWithRef(false);
              }}
              className="flex flex-col items-center gap-1.5 shrink-0 cursor-pointer group"
            >
              <div
                className={`w-14 h-14 sm:w-16 sm:h-16 rounded-full p-[2px] transition-transform group-active:scale-95 ${
                  active ? 'brand-gradient shadow-md shadow-[#FF4593]/25' : 'bg-white/15'
                }`}
              >
                <div className="w-full h-full rounded-full overflow-hidden bg-[#180E29]">
                  <SmartImage
                    src={cat.thumbnailUrl}
                    alt={cat.name}
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
              <span className="text-[11px] sm:text-xs font-medium text-white/85 whitespace-nowrap max-w-[68px] truncate">
                {cat.name}
              </span>
              <span className="text-[10px] sm:text-[11px] text-white/45 font-mono tabular-nums -mt-1">
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Count & Sort Row */}
      <div className="flex items-center justify-between text-xs text-white/60 pt-1">
        <span className="font-mono tabular-nums">
          {filteredPrompts.length} {filteredPrompts.length === 1 ? 'prompt' : 'prompts'}
        </span>
        <button
          type="button"
          onClick={() => setSortBy((s) => (s === 'latest' ? 'popular' : 'latest'))}
          className="flex items-center gap-1.5 text-white/85 hover:text-white font-medium py-1.5 px-2.5 rounded-xl bg-white/5 hover:bg-white/10 transition-colors cursor-pointer"
        >
          <ArrowUpDown className="w-3.5 h-3.5 text-[#FF4593]" />
          {sortBy === 'latest' ? 'Latest' : 'Most Saved'}
        </button>
      </div>
    </header>
  );

  const renderMasonryGrid = (items: PromptItem[]) => {
    if (items.length === 0) {
      return (
        <div className="rounded-3xl bg-[#180E29] border border-white/10 p-10 text-center space-y-3 my-6">
          <Search className="w-8 h-8 text-[#FF4593] mx-auto" />
          <h3 className="text-base font-semibold font-display text-white">No prompts found</h3>
          <p className="text-xs text-white/60 max-w-xs mx-auto">
            Try another keyword or reset the active category filter.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setSelectedCategory('all');
              setOnlyWithRef(false);
            }}
            className="px-4 py-2 rounded-xl brand-gradient text-xs font-semibold text-white cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      );
    }

    const visibleItems = items.slice(0, visibleCount);
    const columns: PromptItem[][] = Array.from({ length: columnCount }, () => []);
    visibleItems.forEach((item, index) => {
      columns[index % columnCount].push(item);
    });

    return (
      <div className="space-y-5">
        <div className="flex gap-3 sm:gap-4 items-start">
          {columns.map((colItems, colIdx) => (
            <div key={colIdx} className="flex-1 min-w-0 flex flex-col gap-3 sm:gap-4">
              {colItems.map((item) => {
                const saved = savedIds.includes(item.id);
                const showVipBadge = Boolean(
                  item.isVip && monetization.enabled && monetization.directLinkUrl.trim()
                );
                return (
                  <article
                    key={item.id}
                    onClick={() => setSelectedPrompt(item)}
                    className="rounded-2xl overflow-hidden bg-[#180E29] border border-white/10 hover:border-[#FF4593]/45 active:scale-[0.985] transition-all cursor-pointer group shadow-lg"
                  >
                    <div className="relative overflow-hidden bg-[#0E071B]">
                      <SmartImage
                        src={item.imageUrl}
                        alt={item.title}
                        className={`w-full object-cover transition-transform duration-300 group-hover:scale-[1.03] ${
                          item.aspectRatio === '9:16'
                            ? 'aspect-[9/14]'
                            : item.aspectRatio === '1:1'
                            ? 'aspect-square'
                            : 'aspect-[3/4]'
                        }`}
                      />

                      {/* Top Overlay Controls */}
                      <div className="absolute top-2 left-2 right-2 flex items-center justify-between gap-2 pointer-events-none">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {item.type === 'video' && (
                            <span className="px-2 py-0.5 rounded-md bg-black/65 backdrop-blur-md text-[10px] font-semibold text-white flex items-center gap-1">
                              <Clapperboard className="w-3 h-3 text-[#FF4593]" />
                              VIDEO
                            </span>
                          )}
                          {showVipBadge && (
                            <span className="px-2 py-0.5 rounded-md bg-amber-400/95 backdrop-blur-md text-[10px] font-bold text-[#140B24] flex items-center gap-1 shadow-sm">
                              <Crown className="w-3 h-3" />
                              VIP
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleSave(item.id);
                            showToast(saved ? 'Removed from Saved' : 'Saved to your library');
                          }}
                          aria-label={saved ? 'Unsave prompt' : 'Save prompt'}
                          className={`pointer-events-auto min-h-[34px] min-w-[34px] rounded-xl backdrop-blur-md flex items-center justify-center transition-colors cursor-pointer ${
                            saved
                              ? 'bg-[#FF4593] text-white'
                              : 'bg-black/55 text-white/90 hover:bg-black/75'
                          }`}
                        >
                          <Bookmark className={`w-4 h-4 ${saved ? 'fill-current' : ''}`} />
                        </button>
                      </div>

                      {/* Video Play Center Icon */}
                      {item.type === 'video' && (
                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                          <div className="w-10 h-10 rounded-full bg-black/50 backdrop-blur-sm border border-white/25 flex items-center justify-center text-white">
                            <Play className="w-4 h-4 fill-current ml-0.5" />
                          </div>
                        </div>
                      )}

                      {/* Bottom Gradient Scrim on Image */}
                      <div className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/80 via-black/25 to-transparent pointer-events-none" />
                    </div>

                    {/* Clean Card Footer */}
                    <div className="p-2.5 sm:p-3 space-y-1">
                      <h3 className="text-xs sm:text-sm font-semibold text-white line-clamp-2 leading-snug">
                        {item.title}
                      </h3>
                      <div className="flex items-center gap-1.5 text-[10px] sm:text-[11px] text-white/55 truncate">
                        <span className="truncate">{item.category}</span>
                        {item.duration && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="shrink-0">{item.duration}</span>
                          </>
                        )}
                        {item.hasReference && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#FF9E2C] font-medium shrink-0">
                              REF{item.referenceCount > 1 ? ` x${item.referenceCount}` : ''}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ))}
        </div>

        {items.length > visibleCount && (
          <div ref={loadMoreRef} className="pt-2 pb-4 flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={() => setVisibleCount((prev) => prev + 36)}
              className="px-6 py-3 rounded-2xl bg-[#180E29] border border-white/15 hover:border-[#FF4593]/50 text-xs font-semibold text-white cursor-pointer transition-colors"
            >
              Load More ({items.length - visibleCount} remaining)
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#090412] text-white pb-28">
      {/* Unified Sticky Safe-Area Top App Bar */}
      <div className="sticky top-0 z-30 bg-[#090412]/90 backdrop-blur-xl border-b border-white/[0.06] pt-safe">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={APP_ICON_URL}
              alt={APP_NAME}
              className="w-8 h-8 rounded-xl object-cover border border-white/15 shrink-0"
            />
            <span className="text-base sm:text-lg font-bold font-display tracking-tight text-white truncate">
              Prompt<span className="brand-gradient-text">Zone</span>
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {(activeTab === 'image' || activeTab === 'video') && (
              <button
                type="button"
                onClick={() => showToast(`Synced ${activeTypePrompts.length} ${activeTab} prompts`)}
                aria-label="Refresh feed"
                className="min-h-[40px] min-w-[40px] rounded-xl bg-[#180E29] border border-white/10 flex items-center justify-center text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open menu"
              className="min-h-[40px] min-w-[40px] rounded-xl bg-[#180E29] border border-white/10 flex items-center justify-center text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-3.5 sm:px-4 pt-4 space-y-4">
        {/* IMAGE & VIDEO FEEDS */}
        {(activeTab === 'image' || activeTab === 'video') && (
          <>
            {renderFeedHeader(activeTab)}
            {renderMasonryGrid(filteredPrompts)}
          </>
        )}

        {/* SAVED TAB */}
        {activeTab === 'saved' && (
          <div className="space-y-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold font-display">
                Saved <span className="brand-gradient-text">Prompts</span>
              </h1>
              <p className="text-xs text-white/60 mt-1">
                Your personal offline-ready library of bookmarked prompts.
              </p>
            </div>

            <div className="rounded-2xl bg-[#180E29] border border-white/10 p-4 flex items-center gap-4">
              <div className="w-11 h-11 rounded-2xl bg-[#FF9E2C]/15 text-[#FF9E2C] flex items-center justify-center shrink-0">
                <Bookmark className="w-5 h-5 fill-current" />
              </div>
              <div>
                <p className="text-xl font-bold font-display tabular-nums">{savedIds.length}</p>
                <p className="text-xs text-white/60">Saved Prompts in your library</p>
              </div>
            </div>

            {/* Filter Tabs */}
            <div className="flex items-center gap-2">
              {(
                [
                  { id: 'all', label: `All ${savedIds.length}` },
                  {
                    id: 'image',
                    label: `Images ${prompts.filter((p) => savedIds.includes(p.id) && p.type === 'image').length}`,
                  },
                  {
                    id: 'video',
                    label: `Videos ${prompts.filter((p) => savedIds.includes(p.id) && p.type === 'video').length}`,
                  },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSavedFilter(tab.id)}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    savedFilter === tab.id
                      ? 'brand-gradient text-white'
                      : 'bg-[#180E29] border border-white/10 text-white/75 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Search Saved */}
            <div className="flex items-center gap-2 rounded-2xl bg-[#180E29] border border-white/10 px-3.5 py-2">
              <Search className="w-4 h-4 text-white/45 shrink-0" />
              <input
                type="text"
                value={savedSearchQuery}
                onChange={(e) => setSavedSearchQuery(e.target.value)}
                placeholder="Search saved..."
                className="w-full bg-transparent text-sm text-white placeholder:text-white/40 focus:outline-none py-1.5"
              />
            </div>

            {savedPromptsList.length === 0 ? (
              <div className="rounded-3xl bg-[#180E29] border border-white/10 p-10 text-center space-y-3">
                <Bookmark className="w-8 h-8 text-[#FF9E2C] mx-auto" />
                <h3 className="text-base font-semibold font-display">No saved prompts yet</h3>
                <p className="text-xs text-white/60">
                  Tap the bookmark icon on any image or video prompt to save it here.
                </p>
              </div>
            ) : (
              renderMasonryGrid(savedPromptsList)
            )}
          </div>
        )}

        {/* MORE TAB */}
        {activeTab === 'more' && (
          <div className="space-y-5 max-w-2xl mx-auto">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold font-display">
                Your <span className="brand-gradient-text">space</span>
              </h1>
              <p className="text-xs text-white/60 mt-0.5">Tools, updates, and preferences</p>
            </div>

            {/* Brand Summary Banner */}
            <div className="rounded-3xl brand-gradient p-5 space-y-4 shadow-xl shadow-[#FF4593]/20">
              <div className="flex items-center gap-3.5">
                <img
                  src={APP_ICON_URL}
                  alt={APP_NAME}
                  className="w-14 h-14 rounded-2xl object-cover border border-white/25 shadow-md"
                />
                <div>
                  <h2 className="text-xl font-bold font-display text-white">{APP_NAME}</h2>
                  <p className="text-xs text-white/85">
                    Your prompt companion · v{APP_VERSION}
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-2xl bg-black/20 backdrop-blur-sm p-3 text-center">
                  <p className="text-lg font-bold font-display tabular-nums text-white">
                    {savedIds.length}
                  </p>
                  <p className="text-[11px] text-white/80">Saved</p>
                </div>
                <div className="rounded-2xl bg-black/20 backdrop-blur-sm p-3 text-center">
                  <p className="text-lg font-bold font-display tabular-nums text-white">
                    {prompts.length}
                  </p>
                  <p className="text-[11px] text-white/80">Prompts</p>
                </div>
                <div className="rounded-2xl bg-black/20 backdrop-blur-sm p-3 text-center">
                  <p className="text-lg font-bold font-display tabular-nums text-white">
                    v{releaseConfig.currentVersion}
                  </p>
                  <p className="text-[11px] text-white/80">Latest</p>
                </div>
              </div>
            </div>

            {/* Quick Actions */}
            <section className="space-y-3">
              <h2 className="text-sm font-semibold font-display text-white">Quick actions</h2>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    if (hasRemoteUpdate) {
                      onTriggerUpdateCheck();
                    } else {
                      showToast(`You are on the latest version (v${APP_VERSION})`);
                    }
                  }}
                  className="rounded-2xl bg-[#180E29] border border-white/10 p-4 text-left space-y-2.5 hover:border-[#FF4593]/40 transition-colors cursor-pointer"
                >
                  <div className="w-10 h-10 rounded-xl brand-gradient flex items-center justify-center text-white">
                    <ArrowDownToLine className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-white">Check Updates</p>
                    <p className="text-xs text-white/55">
                      {hasRemoteUpdate
                        ? `v${releaseConfig.currentVersion} ready!`
                        : `v${APP_VERSION} up to date`}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={handleShareApp}
                  className="rounded-2xl bg-[#180E29] border border-white/10 p-4 text-left space-y-2.5 hover:border-[#FF4593]/40 transition-colors cursor-pointer"
                >
                  <div className="w-10 h-10 rounded-xl bg-fuchsia-600/30 text-fuchsia-300 flex items-center justify-center">
                    <Share2 className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-white">Share app</p>
                    <p className="text-xs text-white/55">Tell a friend</p>
                  </div>
                </button>

                {!isNativeApp ? (
                  <button
                    type="button"
                    onClick={() => onNavigate('landing')}
                    className="rounded-2xl bg-[#180E29] border border-white/10 p-4 text-left space-y-2.5 hover:border-[#FF4593]/40 transition-colors cursor-pointer"
                  >
                    <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-300 flex items-center justify-center">
                      <Globe className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-white">APK Website</p>
                      <p className="text-xs text-white/55">Download page</p>
                    </div>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setActiveTab('saved')}
                    className="rounded-2xl bg-[#180E29] border border-white/10 p-4 text-left space-y-2.5 hover:border-[#FF4593]/40 transition-colors cursor-pointer"
                  >
                    <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-300 flex items-center justify-center">
                      <Bookmark className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-white">Saved Prompts</p>
                      <p className="text-xs text-white/55">{savedIds.length} bookmarked</p>
                    </div>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setInfoModal('help')}
                  className="rounded-2xl bg-[#180E29] border border-white/10 p-4 text-left space-y-2.5 hover:border-[#FF4593]/40 transition-colors cursor-pointer"
                >
                  <div className="w-10 h-10 rounded-xl bg-orange-500/20 text-orange-300 flex items-center justify-center">
                    <HelpCircle className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-white">Help</p>
                    <p className="text-xs text-white/55">How to use prompts</p>
                  </div>
                </button>
              </div>
            </section>

            {/* Preferences */}
            <section className="space-y-3">
              <h2 className="text-sm font-semibold font-display text-white">Preferences</h2>
              <div className="rounded-2xl bg-[#180E29] border border-white/10 divide-y divide-white/10">
                <div className="p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-fuchsia-600/25 text-fuchsia-300 flex items-center justify-center">
                      <CheckCircle2 className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-white">Auto update alerts</p>
                      <p className="text-xs text-white/50">Notify when new APK features drop</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={updateAlertsEnabled}
                    onClick={() => {
                      const next = !updateAlertsEnabled;
                      setUpdateAlertsEnabled(next);
                      try {
                        localStorage.setItem('pz_update_alerts', String(next));
                      } catch {
                        // Ignore storage errors
                      }
                      showToast(next ? 'Update alerts enabled' : 'Update alerts paused');
                    }}
                    className={`w-12 h-7 rounded-full p-1 transition-colors cursor-pointer ${
                      updateAlertsEnabled ? 'brand-gradient' : 'bg-white/15'
                    }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-full bg-white transition-transform ${
                        updateAlertsEnabled ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleClearCache}
                  className="w-full p-4 flex items-center justify-between gap-3 hover:bg-white/5 transition-colors cursor-pointer text-left"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-300 flex items-center justify-center">
                      <Trash2 className="w-4 h-4" />
                    </div>
                    <span className="text-sm font-medium text-white">Clear saved cache</span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-white/40" />
                </button>
              </div>
            </section>

            {/* About & Admin Access */}
            <section className="space-y-3">
              <h2 className="text-sm font-semibold font-display text-white">About</h2>
              <div className="rounded-2xl bg-[#180E29] border border-white/10 divide-y divide-white/10">
                <button
                  type="button"
                  onClick={() => setInfoModal('privacy')}
                  className="w-full p-4 flex items-center justify-between gap-3 hover:bg-white/5 cursor-pointer text-left"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-rose-500/20 text-rose-300 flex items-center justify-center">
                      <Shield className="w-4 h-4" />
                    </div>
                    <span className="text-sm font-medium text-white">Privacy Policy</span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-white/40" />
                </button>
              </div>
            </section>
          </div>
        )}
      </div>

      {/* Fixed Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-40 bg-[#120822]/95 backdrop-blur-xl border-t border-white/10 pb-safe"
      >
        <div className="max-w-xl mx-auto grid grid-cols-4 h-16 items-center px-2">
          {(
            [
              { id: 'image', label: 'Image', icon: ImageIcon },
              { id: 'video', label: 'Video', icon: Clapperboard },
              { id: 'saved', label: 'Saved', icon: Bookmark },
              { id: 'more', label: 'More', icon: LayoutGrid },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  if (item.id === 'image' || item.id === 'video') {
                    setSelectedCategory('all');
                    setOnlyWithRef(false);
                  }
                }}
                className="flex flex-col items-center justify-center gap-1 min-h-[48px] cursor-pointer"
              >
                <div
                  className={`px-4 py-1.5 rounded-full transition-all ${
                    active ? 'brand-gradient text-white shadow-md' : 'text-white/55 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <span
                  className={`text-[11px] font-medium ${
                    active ? 'text-[#FF9E2C]' : 'text-white/55'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Slide-out Menu Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div
            onClick={() => setDrawerOpen(false)}
            className="flex-1 bg-black/65 backdrop-blur-sm"
          />
          <aside className="w-80 max-w-[85vw] bg-[#120822] border-l border-white/10 px-5 pt-safe pb-safe flex flex-col justify-between overflow-y-auto">
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <span className="text-xl font-bold font-display text-white">Menu</span>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close menu"
                  className="min-h-[40px] min-w-[40px] rounded-xl bg-white/5 flex items-center justify-center text-white/80 hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-2">
                <p className="text-[11px] font-semibold text-white/45 tracking-wider">LIBRARY</p>
                <div className="rounded-2xl bg-[#180E29] border border-white/10 divide-y divide-white/10">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('image');
                      setDrawerOpen(false);
                    }}
                    className="w-full p-3.5 flex items-center gap-3 text-sm font-medium text-white hover:bg-white/5 cursor-pointer"
                  >
                    <ImageIcon className="w-4 h-4 text-[#FF9E2C]" />
                    Image Prompts
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('video');
                      setDrawerOpen(false);
                    }}
                    className="w-full p-3.5 flex items-center gap-3 text-sm font-medium text-white hover:bg-white/5 cursor-pointer"
                  >
                    <Clapperboard className="w-4 h-4 text-[#FF4593]" />
                    Video Prompts
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('saved');
                      setDrawerOpen(false);
                    }}
                    className="w-full p-3.5 flex items-center gap-3 text-sm font-medium text-white hover:bg-white/5 cursor-pointer"
                  >
                    <Bookmark className="w-4 h-4 text-amber-400" />
                    Saved Prompts
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-[11px] font-semibold text-white/45 tracking-wider">SUPPORT & INFO</p>
                <div className="rounded-2xl bg-[#180E29] border border-white/10 divide-y divide-white/10">
                  <button
                    type="button"
                    onClick={() => {
                      setDrawerOpen(false);
                      if (hasRemoteUpdate) onTriggerUpdateCheck();
                      else showToast(`PromptZone v${APP_VERSION} is up to date`);
                    }}
                    className="w-full p-3.5 flex items-center justify-between text-sm font-medium text-white hover:bg-white/5 cursor-pointer"
                  >
                    <span className="flex items-center gap-3">
                      <ArrowDownToLine className="w-4 h-4 text-emerald-400" />
                      Check for Updates
                    </span>
                    <ChevronRight className="w-4 h-4 text-white/40" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDrawerOpen(false);
                      handleShareApp();
                    }}
                    className="w-full p-3.5 flex items-center justify-between text-sm font-medium text-white hover:bg-white/5 cursor-pointer"
                  >
                    <span className="flex items-center gap-3">
                      <Share2 className="w-4 h-4 text-fuchsia-400" />
                      Share {APP_NAME}
                    </span>
                    <ChevronRight className="w-4 h-4 text-white/40" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDrawerOpen(false);
                      setInfoModal('about');
                    }}
                    className="w-full p-3.5 flex items-center justify-between text-sm font-medium text-white hover:bg-white/5 cursor-pointer"
                  >
                    <span className="flex items-center gap-3">
                      <Info className="w-4 h-4 text-sky-400" />
                      About
                    </span>
                    <ChevronRight className="w-4 h-4 text-white/40" />
                  </button>
                </div>
              </div>
            </div>

            <p className="text-center text-xs text-white/40 pt-6">
              {APP_NAME} · v{APP_VERSION}
            </p>
          </aside>
        </div>
      )}

      {/* Info Modal */}
      {infoModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-5">
          <div className="max-w-md w-full rounded-3xl bg-[#180E29] border border-white/10 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold font-display capitalize">
                {infoModal === 'privacy'
                  ? 'Privacy Policy'
                  : infoModal === 'help'
                  ? 'How to Use PromptZone'
                  : `About ${APP_NAME}`}
              </h3>
              <button
                type="button"
                onClick={() => setInfoModal(null)}
                className="min-h-[36px] min-w-[36px] rounded-xl bg-white/5 flex items-center justify-center text-white/70 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm text-white/75 leading-relaxed">
              {infoModal === 'privacy' &&
                `${APP_NAME} does not require an account to browse, save, or copy prompts. Saved bookmarks are stored locally on your device. Only the authorized administrator signs in via Google to publish new prompts and release updates.`}
              {infoModal === 'help' &&
                'Browse Image or Video prompts, tap any card, click Generate Prompt, and tap Copy Prompt. Use Try Gemini or Try Flow to paste the prompt directly into your AI tool. Prompts marked REF work best when you upload a selfie or reference video.'}
              {infoModal === 'about' &&
                `${APP_NAME} v${APP_VERSION} is a curated AI image and video prompt companion built for creators, editors, and reel makers.`}
            </p>
            <button
              type="button"
              onClick={() => setInfoModal(null)}
              className="w-full py-2.5 rounded-xl brand-gradient text-xs font-semibold text-white cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}

      {/* Prompt Detail Modal */}
      <PromptDetailModal
        prompt={selectedPrompt}
        monetization={monetization}
        isSaved={selectedPrompt ? savedIds.includes(selectedPrompt.id) : false}
        onClose={() => setSelectedPrompt(null)}
        onToggleSave={(id) => {
          const already = savedIds.includes(id);
          onToggleSave(id);
          showToast(already ? 'Removed from Saved' : 'Saved to your library');
        }}
        onNotify={showToast}
      />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-20 left-4 right-4 z-50 mx-auto max-w-md pointer-events-none">
          <div className="rounded-2xl bg-[#24133D]/95 backdrop-blur-md border border-white/15 px-4 py-3 text-xs font-medium text-white shadow-2xl text-center">
            {toast}
          </div>
        </div>
      )}
    </div>
  );
};
