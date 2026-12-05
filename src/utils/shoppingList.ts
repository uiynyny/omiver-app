/**
 * Shopping list aggregation, quantity merging, grocery aisle classification,
 * and checklist text export utilities for the Schedule screen.
 */

import {
  formatScaledNumber,
  normalizeFractionText,
  parseQuantityToken,
} from './schedule.ts';

export type GroceryAisle =
  | 'Produce'
  | 'Protein & Seafood'
  | 'Dairy & Eggs'
  | 'Grains & Pantry'
  | 'Other';

export const AISLE_ORDER: readonly GroceryAisle[] = [
  'Produce',
  'Protein & Seafood',
  'Dairy & Eggs',
  'Grains & Pantry',
  'Other',
] as const;

export interface ShoppingListItem {
  id: string;
  item: string;
  amount: string;
  aisle: GroceryAisle;
  meals: string[];
}

export interface ShoppingListGroup {
  aisle: GroceryAisle;
  items: ShoppingListItem[];
}

export interface ShoppingMealInput {
  meal: string;
  completed?: boolean;
  ingredients?: { item: string; amount: string }[];
}

const PLANT_DAIRY_EXCEPTIONS = [
  'almond milk',
  'oat milk',
  'soy milk',
  'coconut milk',
  'almond butter',
  'peanut butter',
  'cashew butter',
  'nut butter',
  'sunflower butter',
];

const AISLE_RULES: { aisle: GroceryAisle; keywords: string[] }[] = [
  {
    aisle: 'Protein & Seafood',
    keywords: [
      'salmon',
      'chicken',
      'turkey',
      'beef',
      'steak',
      'pork',
      'lamb',
      'cod',
      'halibut',
      'tuna',
      'sea bass',
      'shrimp',
      'prawn',
      'fish',
      'tofu',
      'tempeh',
      'falafel',
      'protein powder',
      'whey',
    ],
  },
  {
    aisle: 'Dairy & Eggs',
    keywords: [
      'egg',
      'eggs',
      'yogurt',
      'yoghurt',
      'cheese',
      'feta',
      'parmesan',
      'mozzarella',
      'ricotta',
      'milk',
      'butter',
      'cream',
      'cottage cheese',
      'ghee',
    ],
  },
  {
    aisle: 'Produce',
    keywords: [
      'spinach',
      'kale',
      'arugula',
      'romaine',
      'lettuce',
      'greens',
      'berries',
      'berry',
      'blueberry',
      'blueberries',
      'strawberry',
      'strawberries',
      'raspberry',
      'raspberries',
      'blackberry',
      'blackberries',
      'apple',
      'banana',
      'orange',
      'pineapple',
      'lemon',
      'lime',
      'avocado',
      'tomato',
      'tomatoes',
      'cucumber',
      'broccoli',
      'broccolini',
      'cauliflower',
      'carrot',
      'carrots',
      'celery',
      'mushroom',
      'mushrooms',
      'asparagus',
      'sweet potato',
      'potato',
      'potatoes',
      'zucchini',
      'squash',
      'bell pepper',
      'pepper',
      'snap pea',
      'snap peas',
      'green bean',
      'green beans',
      'parsley',
      'basil',
      'cilantro',
      'garlic',
      'onion',
      'ginger',
      'beet',
      'beetroot',
      'cabbage',
      'eggplant',
      'brussels sprout',
      'brussels sprouts',
    ],
  },
  {
    aisle: 'Grains & Pantry',
    keywords: [
      'oat',
      'oats',
      'oatmeal',
      'quinoa',
      'rice',
      'farro',
      'bread',
      'sourdough',
      'toast',
      'wrap',
      'tortilla',
      'tortillas',
      'pita',
      'flour',
      'lentil',
      'lentils',
      'bean',
      'beans',
      'chickpea',
      'chickpeas',
      'chia',
      'flax',
      'flaxseed',
      'hemp',
      'walnut',
      'walnuts',
      'almond',
      'almonds',
      'pistachio',
      'pistachios',
      'pumpkin seed',
      'pumpkin seeds',
      'nut',
      'nuts',
      'hummus',
      'tahini',
      'broth',
      'olive oil',
      'sesame oil',
      'dark chocolate',
      'pasta',
      'noodle',
      'noodles',
      'honey',
      'cinnamon',
    ],
  },
];

const hasKeywordMatch = (normalizedItem: string, keyword: string): boolean => {
  const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`\\b${escaped}\\b`, 'i').test(normalizedItem);
};

/** Classifies an ingredient into a grocery aisle using plant-based exceptions and whole-word matching. */
export const categorizeGroceryItem = (itemName: string): GroceryAisle => {
  const normalized = (itemName || '').toLowerCase().trim();
  if (!normalized) return 'Other';

  if (PLANT_DAIRY_EXCEPTIONS.some((phrase) => hasKeywordMatch(normalized, phrase))) {
    return 'Grains & Pantry';
  }

  for (const rule of AISLE_RULES) {
    if (rule.keywords.some((kw) => hasKeywordMatch(normalized, kw))) {
      return rule.aisle;
    }
  }
  return 'Other';
};

const UNIT_ALIASES: Record<string, string> = {
  cup: 'cup',
  cups: 'cup',
  tbsp: 'tbsp',
  tbsps: 'tbsp',
  tablespoon: 'tbsp',
  tablespoons: 'tbsp',
  tsp: 'tsp',
  tsps: 'tsp',
  teaspoon: 'tsp',
  teaspoons: 'tsp',
  oz: 'oz',
  ounce: 'oz',
  ounces: 'oz',
  lb: 'lb',
  lbs: 'lb',
  pound: 'lb',
  pounds: 'lb',
  g: 'g',
  gram: 'g',
  grams: 'g',
  ml: 'ml',
  milliliter: 'ml',
  milliliters: 'ml',
  slice: 'slice',
  slices: 'slice',
  scoop: 'scoop',
  scoops: 'scoop',
  clove: 'clove',
  cloves: 'clove',
  piece: 'piece',
  pieces: 'piece',
  square: 'square',
  squares: 'square',
  bunch: 'bunch',
  bunches: 'bunch',
  can: 'can',
  cans: 'can',
  medium: 'medium',
  large: 'large',
  small: 'small',
};

const PLURALIZABLE_UNITS: Record<string, string> = {
  cup: 'cups',
  slice: 'slices',
  scoop: 'scoops',
  clove: 'cloves',
  piece: 'pieces',
  square: 'squares',
  bunch: 'bunches',
  can: 'cans',
};

const formatMergedUnit = (qty: number, canonicalUnit: string): string => {
  const formattedQty = formatScaledNumber(qty);
  if (!canonicalUnit) return formattedQty;
  const displayUnit =
    qty > 1 && PLURALIZABLE_UNITS[canonicalUnit]
      ? PLURALIZABLE_UNITS[canonicalUnit]
      : canonicalUnit;
  return `${formattedQty} ${displayUnit}`;
};

/** Sums matching numeric quantities across equivalent units and cleanly joins mixed descriptors. */
export const mergeAmounts = (amounts: string[]): string => {
  const unitTotals = new Map<string, number>();
  const rawFallbacks: string[] = [];
  const seenFallbacks = new Set<string>();

  for (const raw of amounts) {
    const trimmed = (raw || '').trim();
    if (!trimmed) continue;

    const normalized = normalizeFractionText(trimmed);
    const match = normalized.match(/^(\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:\.\d+)?)\s*(.*)$/);
    if (match) {
      const qty = parseQuantityToken(match[1]);
      if (qty !== null) {
        const rest = match[2].trim();
        const restLower = rest.toLowerCase();
        const canonical = UNIT_ALIASES[restLower];
        const unitKey = canonical !== undefined ? canonical : restLower;
        unitTotals.set(unitKey, (unitTotals.get(unitKey) ?? 0) + qty);
        continue;
      }
    }

    const fallbackKey = trimmed.toLowerCase().replace(/\s+/g, ' ');
    if (!seenFallbacks.has(fallbackKey)) {
      seenFallbacks.add(fallbackKey);
      rawFallbacks.push(trimmed);
    }
  }

  const parts: string[] = [];
  for (const [unit, total] of unitTotals.entries()) {
    parts.push(formatMergedUnit(total, unit));
  }
  parts.push(...rawFallbacks);

  return parts.join(' + ');
};

const normalizeIngredientKey = (itemName: string): string => {
  const clean = itemName.trim().toLowerCase().replace(/\s+/g, ' ');
  if (clean.length > 4 && clean.endsWith('ies')) {
    return `${clean.slice(0, -3)}y`;
  }
  if (clean.length > 4 && /(oes|shes|ches)$/.test(clean)) {
    return clean.slice(0, -2);
  }
  if (clean.length > 3 && clean.endsWith('s') && !clean.endsWith('ss') && !clean.endsWith('us')) {
    return clean.slice(0, -1);
  }
  return clean;
};

const formatDisplayItem = (rawName: string): string => {
  const collapsed = rawName.trim().replace(/\s+/g, ' ');
  return collapsed ? collapsed.charAt(0).toUpperCase() + collapsed.slice(1) : '';
};

const toSlugId = (key: string): string =>
  key.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'item';

/**
 * Aggregates ingredients across scheduled meals into aisle-grouped items,
 * merging quantities and tracking which meal slots use each ingredient.
 */
export const buildShoppingList = (
  meals: ShoppingMealInput[],
  options: { excludeCompleted?: boolean } = {},
): ShoppingListGroup[] => {
  const excludeCompleted = Boolean(options.excludeCompleted);
  const byKey = new Map<
    string,
    {
      id: string;
      item: string;
      amounts: string[];
      aisle: GroceryAisle;
      meals: string[];
    }
  >();

  for (const meal of meals) {
    if (excludeCompleted && meal.completed) continue;
    const mealLabel = (meal.meal || '').trim();
    for (const ing of meal.ingredients ?? []) {
      const rawName = (ing?.item || '').trim();
      if (!rawName) continue;
      const key = normalizeIngredientKey(rawName);
      const existing = byKey.get(key);
      const amt = (ing?.amount || '').trim();

      if (existing) {
        if (amt) existing.amounts.push(amt);
        if (mealLabel && !existing.meals.includes(mealLabel)) {
          existing.meals.push(mealLabel);
        }
      } else {
        byKey.set(key, {
          id: toSlugId(key),
          item: formatDisplayItem(rawName),
          amounts: amt ? [amt] : [],
          aisle: categorizeGroceryItem(rawName),
          meals: mealLabel ? [mealLabel] : [],
        });
      }
    }
  }

  const grouped = new Map<GroceryAisle, ShoppingListItem[]>();
  for (const entry of byKey.values()) {
    const item: ShoppingListItem = {
      id: entry.id,
      item: entry.item,
      amount: mergeAmounts(entry.amounts),
      aisle: entry.aisle,
      meals: entry.meals,
    };
    const bucket = grouped.get(entry.aisle) ?? [];
    bucket.push(item);
    grouped.set(entry.aisle, bucket);
  }

  const result: ShoppingListGroup[] = [];
  for (const aisle of AISLE_ORDER) {
    const items = grouped.get(aisle);
    if (!items || items.length === 0) continue;
    items.sort((a, b) => a.item.localeCompare(b.item));
    result.push({ aisle, items });
  }
  return result;
};

/** Formats an aisle-grouped shopping list into a plain-text checklist for copy or sharing. */
export const formatShoppingListText = (
  title: string,
  groups: ShoppingListGroup[],
  checkedIds: Record<string, boolean> = {},
): string => {
  const lines: string[] = [title, ''];
  for (const group of groups) {
    lines.push(group.aisle);
    for (const item of group.items) {
      const box = checkedIds[item.id] ? '[x]' : '[ ]';
      const qtyPart = item.amount ? ` — ${item.amount}` : '';
      lines.push(`- ${box} ${item.item}${qtyPart}`);
    }
    lines.push('');
  }
  return lines.join('\n').trim();
};
