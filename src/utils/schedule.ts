/**
 * Weekly schedule utilities: local ISO week calculation, weekday mapping,
 * recipe ingredient scaling, external search link fallback, and macro totals.
 */

export const WEEKDAYS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
] as const;

export type WeekdayName = (typeof WEEKDAYS)[number];

export const WEEKDAY_SHORT: Record<WeekdayName, string> = {
  Monday: 'M',
  Tuesday: 'T',
  Wednesday: 'W',
  Thursday: 'T',
  Friday: 'F',
  Saturday: 'S',
  Sunday: 'S',
};

/** Local ISO-8601 week key, e.g. "2026-W48", based on the device's local date. */
export const getLocalIsoWeekKey = (date: Date = new Date()): string => {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7; // Mon=1 .. Sun=7
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
};

/** Today's weekday name ("Monday" .. "Sunday") in local time. */
export const getTodayWeekday = (date: Date = new Date()): WeekdayName => {
  const jsDay = date.getDay(); // 0=Sun, 1=Mon..6=Sat
  const idx = jsDay === 0 ? 6 : jsDay - 1;
  return WEEKDAYS[idx];
};

const UNICODE_FRACTIONS: Record<string, string> = {
  '¼': '1/4',
  '½': '1/2',
  '¾': '3/4',
  '⅓': '1/3',
  '⅔': '2/3',
  '⅛': '1/8',
};

export const normalizeFractionText = (raw: string): string => {
  let normalized = raw.trim().replace(/(\d)([¼½¾⅓⅔⅛])/g, '$1 $2');
  for (const [sym, ascii] of Object.entries(UNICODE_FRACTIONS)) {
    if (normalized.includes(sym)) {
      normalized = normalized.replaceAll(sym, ascii);
    }
  }
  return normalized;
};

export const parseQuantityToken = (token: string): number | null => {
  const trimmed = token.trim();
  const mixed = trimmed.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (mixed) {
    const denom = Number(mixed[3]);
    if (!denom) return null;
    return Number(mixed[1]) + Number(mixed[2]) / denom;
  }
  const frac = trimmed.match(/^(\d+)\/(\d+)$/);
  if (frac) {
    const denom = Number(frac[2]);
    if (!denom) return null;
    return Number(frac[1]) / denom;
  }
  const num = Number(trimmed);
  return Number.isFinite(num) && trimmed.length > 0 ? num : null;
};

export const formatScaledNumber = (value: number): string => {
  if (!Number.isFinite(value) || value <= 0) return '0';
  const rounded = Math.round(value * 100) / 100;
  const whole = Math.floor(rounded);
  const frac = rounded - whole;

  const niceFractions: [number, string][] = [
    [0, ''],
    [0.125, '1/8'],
    [0.25, '1/4'],
    [1 / 3, '1/3'],
    [0.375, '3/8'],
    [0.5, '1/2'],
    [0.625, '5/8'],
    [2 / 3, '2/3'],
    [0.75, '3/4'],
    [0.875, '7/8'],
  ];
  for (const [target, label] of niceFractions) {
    if (Math.abs(frac - target) < 0.025) {
      if (!label) return String(whole);
      return whole > 0 ? `${whole} ${label}` : label;
    }
  }
  return Number.isInteger(rounded) ? String(rounded) : String(Math.round(rounded * 10) / 10);
};

/**
 * Scales a leading quantity in an ingredient amount string (e.g. "1/2 cup",
 * "1 1/2 tbsp", "2-3 cloves", "200g"). Leaves non-numeric strings ("to taste")
 * untouched without producing NaN.
 */
export const scaleIngredientAmount = (
  amount: string,
  baseServings: number,
  targetServings: number,
): string => {
  if (!amount || !baseServings || !targetServings || baseServings === targetServings) {
    return amount;
  }
  const factor = targetServings / baseServings;
  if (!Number.isFinite(factor) || factor <= 0) return amount;

  const normalized = normalizeFractionText(amount);

  // Range: e.g. "2-3 cloves" or "1/2 - 1 cup"
  const rangeMatch = normalized.match(
    /^(\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:\.\d+)?)\s*([-–])\s*(\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:\.\d+)?)(.*)$/,
  );
  if (rangeMatch) {
    const low = parseQuantityToken(rangeMatch[1]);
    const high = parseQuantityToken(rangeMatch[3]);
    if (low !== null && high !== null) {
      return `${formatScaledNumber(low * factor)}${rangeMatch[2]}${formatScaledNumber(high * factor)}${rangeMatch[4]}`;
    }
  }

  // Single leading number / fraction / mixed fraction: e.g. "1 1/2 tbsp", "200g", "1/2 cup"
  const singleMatch = normalized.match(/^(\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:\.\d+)?)(.*)$/);
  if (singleMatch) {
    const qty = parseQuantityToken(singleMatch[1]);
    if (qty !== null) {
      return `${formatScaledNumber(qty * factor)}${singleMatch[2]}`;
    }
  }

  return amount;
};

/** True only for explicit http:// or https:// external links (guards against relative or javascript: hrefs). */
export const isSafeHttpUrl = (url?: string | null): boolean => {
  if (!url) return false;
  return /^https?:\/\/.+/i.test(url.trim());
};

/** Safe Google recipe search fallback when no direct TheMealDB source_url exists. */
export const buildFallbackRecipeUrl = (title: string): string => {
  const query = `${(title || '').trim()} healthy recipe`.trim();
  return `https://www.google.com/search?q=${encodeURIComponent(query)}`;
};

export interface NutritionMealLike {
  estimated_calories?: number;
  macros?: {
    protein_g?: number;
    carb_g?: number;
    fat_g?: number;
  };
  completed?: boolean;
}

export interface DayNutritionTotals {
  calories: number;
  protein_g: number;
  carb_g: number;
  fat_g: number;
}

export const sumDayNutrition = (
  meals: NutritionMealLike[],
  completedOnly = false,
): DayNutritionTotals => {
  return meals.reduce<DayNutritionTotals>(
    (acc, meal) => {
      if (completedOnly && !meal.completed) return acc;
      acc.calories += Number(meal.estimated_calories || 0);
      acc.protein_g += Number(meal.macros?.protein_g || 0);
      acc.carb_g += Number(meal.macros?.carb_g || 0);
      acc.fat_g += Number(meal.macros?.fat_g || 0);
      return acc;
    },
    { calories: 0, protein_g: 0, carb_g: 0, fat_g: 0 },
  );
};
