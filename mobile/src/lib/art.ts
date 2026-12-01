import { gradients } from './theme';
import { locale, t } from './i18n';

/** Stable substring hash so a dish always gets the same artwork. */
function hash(seed: string): number {
  let value = 0;
  for (let i = 0; i < seed.length; i += 1) {
    value = (value * 31 + seed.charCodeAt(i)) | 0;
  }
  return Math.abs(value);
}

const COVERS = [
  ['#FF9A62', '#C64321'],
  ['#F3C27A', '#A4642A'],
  ['#A9B78B', '#4F6138'],
  ['#F0A6A0', '#9B3F46'],
  ['#8FC7C7', '#2F5F63'],
  ['#C6B0E6', '#5B3F7A'],
  ['#F5D6A0', '#8A5A2B'],
  ['#9FB3C8', '#3B4E63'],
] as const;

export type Cover = { colors: readonly [string, string]; emoji: string };

export function coverFor(seed: string): Cover {
  const index = hash(seed || 'dish') % COVERS.length;
  return { colors: COVERS[index], emoji: dishEmoji(seed) };
}

const EMOJI: [RegExp, string][] = [
  [/pho|noodle|ramen|pasta|spaghetti|udon/i, '🍜'],
  [/pizza/i, '🍕'],
  [/burger|sandwich|fries/i, '🍔'],
  [/taco|burrito|quesadilla/i, '🌮'],
  [/sushi|maki|nigiri/i, '🍣'],
  [/rice|biryani|paella|risotto/i, '🍚'],
  [/salad|greens|veggie|vegetable/i, '🥗'],
  [/soup|stew|broth|chowder/i, '🍲'],
  [/chicken|wing|thigh/i, '🍗'],
  [/beef|steak|lamb|pork|brisket/i, '🥩'],
  [/fish|salmon|tuna|cod|seafood|shrimp|prawn/i, '🐟'],
  [/egg|omelette|frittata/i, '🍳'],
  [/bread|toast|bakery|dough/i, '🍞'],
  [/cake|dessert|sweet|chocolate/i, '🍰'],
  [/coffee|latte|espresso/i, '☕'],
  [/dumpling|gyoza|bao/i, '🥟'],
  [/tofu|tempeh/i, '🍢'],
  [/curry/i, '🍛'],
  [/fruit|berry|mango|apple/i, '🍓'],
];

export function dishEmoji(name: string): string {
  for (const [pattern, emoji] of EMOJI) {
    if (pattern.test(name)) return emoji;
  }
  return '🍽️';
}

const CATEGORY_EMOJI: Record<string, string> = {
  dairy: '🥛',
  meat: '🥩',
  poultry: '🍗',
  seafood: '🐟',
  vegetable: '🥬',
  vegetables: '🥬',
  fruit: '🍎',
  grain: '🌾',
  grains: '🌾',
  bakery: '🥖',
  egg: '🥚',
  eggs: '🥚',
  condiment: '🫙',
  sauce: '🫙',
  herb: '🌿',
  spice: '🌶️',
  drink: '🥤',
  leftover: '🍱',
};

export function categoryEmoji(category: string): string {
  return CATEGORY_EMOJI[category.trim().toLowerCase()] ?? '🧺';
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'DF';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function shortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const now = Date.now();
  const diff = now - date.getTime();
  const day = 86_400_000;
  if (diff < 60_000) return t('Just now');
  if (diff < 3_600_000) return t('{n} min ago', { n: Math.max(1, Math.round(diff / 60_000)) });
  if (diff < day && date.getDate() === new Date().getDate()) return t('Today');
  if (diff < 2 * day) return t('Yesterday');
  if (diff < 7 * day) return t('{n} days ago', { n: Math.floor(diff / day) });
  return date.toLocaleDateString(locale(), { month: 'short', day: 'numeric' });
}

export function statusMeta(status: string): { label: string; tone: 'neutral' | 'good' | 'warn' | 'bad' | 'accent' } {
  switch (status) {
    case 'succeeded':
      return { label: t('Ready'), tone: 'good' };
    case 'running':
      return { label: t('Rendering'), tone: 'accent' };
    case 'queued':
      return { label: t('Queued'), tone: 'warn' };
    case 'failed':
      return { label: t('Failed'), tone: 'bad' };
    case 'cancelled':
      return { label: t('Cancelled'), tone: 'neutral' };
    default:
      return { label: status, tone: 'neutral' };
  }
}

export const heroImage = require('../../assets/hero-dish.jpg');
export const artworkGradient = gradients.ember;
