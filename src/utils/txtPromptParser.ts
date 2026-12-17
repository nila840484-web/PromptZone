import { ADMIN_EMAIL, BUNDLED_IMAGE_PRESETS } from '../constants/appConfig';
import type { AspectRatio, CategoryItem, PromptItem, PromptType } from '../types/prompt';

export interface ParsedTxtCatalog {
  prompts: PromptItem[];
  categories: CategoryItem[];
  stats: {
    total: number;
    imageCount: number;
    videoCount: number;
    withVideoUrlCount: number;
    skippedCount: number;
  };
}

export interface ParseTxtOptions {
  markAllVip?: boolean;
  autoTitle?: boolean;
  smartCategory?: boolean;
  authorEmail?: string;
}

const SMART_CATEGORY_RULES: Array<{
  name: string;
  slug: string;
  order: number;
  pattern: RegExp;
}> = [
  {
    name: '3D & Cartoon',
    slug: '3d-cartoon',
    order: 2,
    pattern: /\b(3d|pixar|cartoon|animated|anime|chibi|claymation|disney|toon|caricature)\b/i,
  },
  {
    name: 'Couple',
    slug: 'couple',
    order: 3,
    pattern: /\b(couple|girlfriend|boyfriend|bride|groom|wedding|romantic|holding hands|nikah|pre-wedding|husband|wife)\b/i,
  },
  {
    name: 'Islamic & Eid',
    slug: 'islamic-eid',
    order: 4,
    pattern: /\b(kabba|kaaba|mosque|masjid|eid|ramadan|ramzan|hijab|islamic|prayer|namaz|quran|makkah|madina|ummah)\b/i,
  },
  {
    name: 'Winter',
    slug: 'winter',
    order: 5,
    pattern: /\b(snow|winter|snowflakes|snowfall|beanie|frost|blizzard|snowball|scarf|puffer jacket)\b/i,
  },
  {
    name: 'Festival & 2027',
    slug: 'festival-2027',
    order: 6,
    pattern: /\b(holi|diwali|new year|2027|2026|fireworks|festival|celebration|rangoli|durga|puja)\b/i,
  },
  {
    name: 'Ethnic & Saree',
    slug: 'ethnic-saree',
    order: 7,
    pattern: /\b(saree|sari|lehenga|jhumka|mehndi|bangles|dupatta|shalwar|kameez|kurta|ethnic|sherwani)\b/i,
  },
  {
    name: 'Bike & Car',
    slug: 'bike-car',
    order: 8,
    pattern: /\b(motorcycle|royal enfield|bike|ktm|sports coupe|helicopter|thar|jeep|bmw|mercedes|audi|bullet|supercar|car|lamborghini)\b/i,
  },
  {
    name: 'Product',
    slug: 'product',
    order: 9,
    pattern: /\b(product|perfume|bottle|commercial ad|sneaker ad|cosmetic|skincare|watch ad|ecommerce)\b/i,
  },
  {
    name: 'Nature & Travel',
    slug: 'nature-travel',
    order: 10,
    pattern: /\b(mountain|sunset|river|forest|beach|ocean|lake|meadow|ghat|varanasi|spiti|uttarakhand|valley|waterfall|boat)\b/i,
  },
  {
    name: 'Street & Fashion',
    slug: 'street-fashion',
    order: 11,
    pattern: /\b(hoodie|street|sneakers|sunglasses|leather jacket|denim|cargo|studio|fashion|editorial|streetwear)\b/i,
  },
  {
    name: 'Cinematic',
    slug: 'cinematic',
    order: 12,
    pattern: /\b(cinematic|film|dramatic|noir|golden hour|moody|bokeh|85mm|dslr|retro|vintage)\b/i,
  },
  {
    name: 'Portrait',
    slug: 'portrait',
    order: 13,
    pattern: /\b(portrait|selfie|face|close-up|headshot|dp|profile)\b/i,
  },
];

const GENERIC_TITLE_RE = /^(Image|Video)\s+\d+(?:\s*\(ID:\s*(\d+)\))?$/i;

function extractPromptId(rawTitle: string, index: number): string {
  const idMatch = rawTitle.match(/ID:\s*(\d+)/i);
  if (idMatch) return idMatch[1];
  const numMatch = rawTitle.match(/\b(\d+)\b/);
  if (numMatch) return numMatch[1];
  return `${Date.now()}-${index}`;
}

export function generateSmartTitle(promptText: string, type: PromptType, rawTitle: string): string {
  const trimmedTitle = rawTitle.trim();
  const idMatch = trimmedTitle.match(/\(ID:\s*(\d+)\)/i);
  const idSuffix = idMatch ? ` #${idMatch[1]}` : '';

  if (trimmedTitle && !GENERIC_TITLE_RE.test(trimmedTitle)) {
    return trimmedTitle.slice(0, 120);
  }

  let cleaned = promptText
    .replace(/\r\n/g, ' ')
    .replace(/\n+/g, ' ')
    .replace(/^(?:Exact Image Generation Prompt:|PROMPT:|SETTINGS:[^.]*\.|REFERENCE IMAGE LOCK:[^.]*\.|Duration:\s*\d+\s*seconds?\.?|Horizontal\s+\d+:\d+\s+\w+|Vertical\s+\d+:\d+|STRICTLY\s+\d+:\d+[^,.]*[,.]?)/gi, '')
    .replace(/^(?:(?:Use|Keep|Preserve|Maintain|Replace)\s+(?:ONLY\s+)?(?:my|the|your|this|uploaded|first|second|exact|@video\d+|@ref\d+)[^.]*\.\s*)+/gi, '')
    .replace(/^(?:Create|Generate|Make|Edit|Design)\s+(?:an?\s+)?(?:ultra-realistic|photorealistic|cinematic|high-quality|4k|8k|hd|dslr|vertical|strictly\s+\d+:\d+|\d+:\d+)?\s*/gi, '')
    .replace(/\b(?:ultra-realistic|photorealistic|high-quality|4k|8k|hd|dslr\s+quality(?:\s+prompt)?|vertical\s+9:16|3:4|4:5|9:16|16:9)\b/gi, '')
    .replace(/^[^a-zA-Z0-9]+/, '')
    .replace(/[^\w\s&'-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (cleaned.length < 8) {
    cleaned = promptText.replace(/[^\w\s&'-]+/g, ' ').replace(/\s+/g, ' ').trim();
  }

  const words = cleaned
    .split(' ')
    .filter(
      (w) =>
        w.length > 0 &&
        !/^(a|an|the|of|with|in|on|at|to|for|and|is|are|by|i|am|my|me|this|that|same|using|uploaded|photo|image|reference|portrait)$/i.test(w)
    )
    .slice(0, 6);

  if (words.length >= 2) {
    const label = words
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join(' ');
    return `${label}${idSuffix}`.slice(0, 120);
  }

  return `${type === 'video' ? 'Video Prompt' : 'Image Prompt'}${idSuffix || ` #${trimmedTitle}`}`.slice(0, 120);
}

export function classifySmartCategory(
  promptText: string,
  rawCategoryLine: string,
  type: PromptType
): string {
  const combined = `${rawCategoryLine} ${promptText.slice(0, 1200)}`;
  for (const rule of SMART_CATEGORY_RULES) {
    if (rule.pattern.test(combined)) {
      return rule.name;
    }
  }
  return type === 'video' ? 'Cinematic' : 'Portrait';
}

function detectAspectRatio(promptText: string, type: PromptType): AspectRatio {
  if (/\b16:9\b|horizontal|widescreen|landscape/i.test(promptText.slice(0, 500))) return '16:9';
  if (/\b1:1\b|square/i.test(promptText.slice(0, 500))) return '1:1';
  if (/\b9:16\b|vertical\s*9:16/i.test(promptText.slice(0, 500))) return '9:16';
  return type === 'video' ? '9:16' : '3:4';
}

function detectReferenceInfo(promptText: string): { hasReference: boolean; referenceCount: number } {
  const lower = promptText.toLowerCase();
  if (
    /second reference|second uploaded|@ref2|two uploaded|two reference|first uploaded.*second uploaded/.test(
      lower
    )
  ) {
    return { hasReference: true, referenceCount: 2 };
  }
  if (
    /uploaded photo|uploaded image|reference photo|reference image|selfie|my face|exact face|exact facial|@ref1|@video1/.test(
      lower
    )
  ) {
    return { hasReference: true, referenceCount: 1 };
  }
  return { hasReference: false, referenceCount: 0 };
}

function detectDuration(promptText: string, type: PromptType): string | undefined {
  if (type !== 'video') return undefined;
  const match = promptText.match(/\b(\d{1,2})\s*(?:seconds?|sec|s)\b/i);
  if (match) return `${match[1]} seconds`;
  return undefined;
}

function extractTags(rawCategoryLine: string, smartCategory: string, type: PromptType): string[] {
  const afterPipe = rawCategoryLine.includes('|')
    ? rawCategoryLine.split('|').slice(1).join(',')
    : rawCategoryLine;
  const rawTokens = afterPipe
    .split(',')
    .map((t) => t.trim())
    .filter((t) => t && !/^(others|featured|video)$/i.test(t));

  const merged = [smartCategory, ...rawTokens];
  if (type === 'video' && !merged.includes('Video')) {
    merged.push('Video');
  }
  const seen = new Set<string>();
  const out: string[] = [];
  for (const tag of merged) {
    const clean = tag.slice(0, 32);
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(clean);
    }
    if (out.length >= 6) break;
  }
  return out;
}

function isValidHttpUrl(value: string): boolean {
  return /^https?:\/\/\S+/i.test(value.trim());
}

export function parsePromptsFromTxt(
  rawText: string,
  options: ParseTxtOptions = {}
): ParsedTxtCatalog {
  const {
    markAllVip = true,
    autoTitle = true,
    smartCategory = true,
    authorEmail = ADMIN_EMAIL,
  } = options;

  const normalized = rawText.replace(/\r\n/g, '\n');
  const rawBlocks = normalized.split(/\n={15,}\n/);

  const prompts: PromptItem[] = [];
  const seenIds = new Set<string>();
  const categorySampleThumb = new Map<string, string>();
  let imageCount = 0;
  let videoCount = 0;
  let withVideoUrlCount = 0;
  let skippedCount = 0;

  // Fallback parser if file doesn't use ==== dividers
  const candidateBlocks =
    rawBlocks.length > 1
      ? rawBlocks
      : normalized
          .split(/\n{2,}(?=Title:|Prompt:)/i)
          .filter((chunk) => chunk.trim().length > 10);

  candidateBlocks.forEach((block, idx) => {
    const trimmed = block.trim();
    if (!trimmed) return;

    const titleMatch = trimmed.match(/^Title:\s*(.+)$/m);
    const catMatch = trimmed.match(/^Category:\s*(.+)$/m);
    const promptMatch =
      trimmed.match(
        /(?:^|\n)Prompt:\s*([\s\S]*?)(?=\n(?:Image\/Video Thumbnail URL|Thumbnail URL|Image URL|Video Link|Video URL):)/i
      ) || trimmed.match(/(?:^|\n)Prompt:\s*([\s\S]+)$/i);
    const thumbMatch = trimmed.match(
      /^(?:Image\/Video Thumbnail URL|Thumbnail URL|Image URL):\s*(.+)$/m
    );
    const videoMatch = trimmed.match(/^(?:Video Link|Video URL):\s*(.+)$/m);

    const promptText = promptMatch ? promptMatch[1].trim() : '';
    if (promptText.length < 10) {
      skippedCount++;
      return;
    }

    const rawTitle = titleMatch ? titleMatch[1].trim() : `Prompt ${idx + 1}`;
    const rawCat = catMatch ? catMatch[1].trim() : '';
    const thumbUrl = thumbMatch ? thumbMatch[1].trim() : '';
    const rawVideoUrl = videoMatch ? videoMatch[1].trim() : '';

    const hasVideoLink = isValidHttpUrl(rawVideoUrl);
    const type: PromptType =
      hasVideoLink || /^Video Prompt/i.test(rawCat) || /\bvideo\b/i.test(rawTitle)
        ? 'video'
        : 'image';

    const imageUrl = isValidHttpUrl(thumbUrl)
      ? thumbUrl.slice(0, 1000)
      : BUNDLED_IMAGE_PRESETS[type === 'video' ? 3 : 0].url;

    const computedCategory = smartCategory
      ? classifySmartCategory(promptText, rawCat, type)
      : (rawCat.split('|').pop()?.split(',')[0]?.trim() || (type === 'video' ? 'Cinematic' : 'Portrait')).slice(0, 60);

    const finalTitle = autoTitle
      ? generateSmartTitle(promptText, type, rawTitle)
      : rawTitle.slice(0, 120);

    const numericId = extractPromptId(rawTitle, idx + 1);
    let docId = `${type === 'video' ? 'vid' : 'img'}-${numericId}`
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '-')
      .slice(0, 100);
    if (seenIds.has(docId)) {
      docId = `${docId}-${idx}`;
    }
    seenIds.add(docId);

    const refInfo = detectReferenceInfo(promptText);
    const tags = extractTags(rawCat, computedCategory, type);
    const isTrending = /\b(?:trending|featured)\b/i.test(rawCat);
    const isNew = /\bnew\b/i.test(rawCat);

    if (type === 'video') {
      videoCount++;
      if (hasVideoLink) withVideoUrlCount++;
    } else {
      imageCount++;
    }

    if (!categorySampleThumb.has(computedCategory) && isValidHttpUrl(imageUrl)) {
      categorySampleThumb.set(computedCategory, imageUrl);
    }

    prompts.push({
      id: docId,
      type,
      title: finalTitle,
      promptText,
      category: computedCategory,
      tags,
      imageUrl,
      videoUrl: hasVideoLink ? rawVideoUrl.slice(0, 1000) : undefined,
      hasReference: refInfo.hasReference,
      referenceCount: refInfo.referenceCount,
      duration: detectDuration(promptText, type),
      aspectRatio: detectAspectRatio(promptText, type),
      savesCount: Math.max(40, Math.min(999, 950 - (idx % 420))),
      isTrending,
      isNew,
      isVip: Boolean(markAllVip),
      authorEmail,
    });
  });

  // Build CategoryItems sorted by SMART_CATEGORY_RULES order
  const categories: CategoryItem[] = [
    {
      id: 'cat-trending',
      name: 'Trending',
      slug: 'trending',
      thumbnailUrl:
        prompts.find((p) => p.isTrending)?.imageUrl || BUNDLED_IMAGE_PRESETS[1].url,
      order: 1,
    },
  ];

  for (const rule of SMART_CATEGORY_RULES) {
    const thumb = categorySampleThumb.get(rule.name);
    if (thumb) {
      categories.push({
        id: `cat-${rule.slug}`,
        name: rule.name,
        slug: rule.slug,
        thumbnailUrl: thumb,
        order: rule.order,
      });
    }
  }

  return {
    prompts,
    categories,
    stats: {
      total: prompts.length,
      imageCount,
      videoCount,
      withVideoUrlCount,
      skippedCount,
    },
  };
}
