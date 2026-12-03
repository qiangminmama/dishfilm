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
  [/bread|toast|bakery|dough|面包|吐司/i, '🍞'],
  [/pho|noodle|ramen|pasta|spaghetti|udon|意面|拉面|面/i, '🍜'],
  [/pizza|披萨/i, '🍕'],
  [/burger|sandwich|fries|汉堡|薯条/i, '🍔'],
  [/taco|burrito|quesadilla|塔可|卷饼/i, '🌮'],
  [/sushi|maki|nigiri|寿司/i, '🍣'],
  [/rice|biryani|paella|risotto|米饭|炒饭|饭/i, '🍚'],
  [/salad|greens|veggie|vegetable|沙拉|蔬菜|素食/i, '🥗'],
  [/soup|stew|broth|chowder|汤|炖/i, '🍲'],
  [/fish|salmon|tuna|cod|seafood|shrimp|prawn|鱼|虾|海鲜/i, '🐟'],
  [/cake|dessert|sweet|chocolate|蛋糕|甜/i, '🍰'],
  [/pudding|custard|布丁|焦糖/i, '🍮'],
  [/egg|omelette|frittata|鸡蛋|煎蛋|蛋/i, '🍳'],
  [/chicken|wing|thigh|鸡/i, '🍗'],
  [/beef|steak|lamb|pork|brisket|牛|羊|猪|肉/i, '🥩'],
  [/coffee|latte|espresso|咖啡/i, '☕'],
  [/dumpling|gyoza|bao|饺子|包子/i, '🥟'],
  [/tofu|tempeh|豆腐/i, '🍢'],
  [/curry|咖喱/i, '🍛'],
  [/fruit|berry|mango|apple|水果|莓/i, '🍓'],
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
