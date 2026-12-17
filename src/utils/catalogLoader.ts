import type { CategoryItem, PromptItem } from '../types/prompt';

export interface BundledCatalogData {
  version: string;
  categories: CategoryItem[];
  prompts: PromptItem[];
}

export async function fetchBundledCatalog(): Promise<BundledCatalogData | null> {
  try {
    const res = await fetch('/data/catalog.json', { cache: 'force-cache' });
    if (!res.ok) return null;
    const data = (await res.json()) as Partial<BundledCatalogData>;
    if (!Array.isArray(data.prompts)) return null;
    return {
      version: String(data.version ?? '1'),
      categories: Array.isArray(data.categories) ? data.categories : [],
      prompts: data.prompts,
    };
  } catch {
    return null;
  }
}

export function mergePrompts(
  cloudPrompts: PromptItem[] | null,
  bundledPrompts: PromptItem[],
  fallbackPrompts: PromptItem[]
): PromptItem[] {
  const base = bundledPrompts.length > 0 ? bundledPrompts : fallbackPrompts;
  if (!cloudPrompts || cloudPrompts.length === 0) {
    return base;
  }
  const map = new Map<string, PromptItem>();
  // Cloud prompts appear first and override any bundled prompt with the same id
  for (const item of cloudPrompts) {
    map.set(item.id, item);
  }
  for (const item of base) {
    if (!map.has(item.id)) {
      map.set(item.id, item);
    }
  }
  return Array.from(map.values());
}

export function mergeCategories(
  cloudCategories: CategoryItem[] | null,
  bundledCategories: CategoryItem[],
  fallbackCategories: CategoryItem[]
): CategoryItem[] {
  const base = bundledCategories.length > 0 ? bundledCategories : fallbackCategories;
  if (!cloudCategories || cloudCategories.length === 0) {
    return base;
  }
  const map = new Map<string, CategoryItem>();
  for (const cat of cloudCategories) {
    map.set(cat.name.toLowerCase(), cat);
  }
  for (const cat of base) {
    const key = cat.name.toLowerCase();
    if (!map.has(key)) {
      map.set(key, cat);
    }
  }
  return Array.from(map.values()).sort((a, b) => a.order - b.order);
}
