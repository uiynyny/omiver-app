/**
 * Curated dish-matched photography resolver for weekly schedule meal cards,
 * RecipeSheet hero headers, and the provider Client Food Diary.
 *
 * Every fallback URL below is a live-verified HTTPS image so meals without an
 * upstream TheMealDB match still render a vivid, relevant dish photo.
 */

import { isSafeHttpUrl } from './schedule.ts';

export interface MealImageInput {
  title?: string;
  suggestion?: string;
  meal?: string;
  recipe_query?: string;
  recipe?: {
    image_url?: string;
  } | null;
}

const PHOTOS = {
  salmonBaked: 'https://www.themealdb.com/images/media/meals/1548772327.jpg',
  salmonSalad: 'https://www.themealdb.com/images/media/meals/1549542994.jpg',
  tunaNicoise: 'https://www.themealdb.com/images/media/meals/yypwwq1511304979.jpg',
  shrimp: 'https://www.themealdb.com/images/media/meals/1529445434.jpg',
  chickenQuinoa: 'https://www.themealdb.com/images/media/meals/k29viq1585565980.jpg',
  chicken: 'https://www.themealdb.com/images/media/meals/wyxwsp1486979827.jpg',
  beefBroccoli: 'https://www.themealdb.com/images/media/meals/m0p0j81765568742.jpg',
  oatmealBreakfast: 'https://images.unsplash.com/photo-1568086256437-e745ec321426?auto=format&fit=crop&w=640&q=80',
  omelette: 'https://www.themealdb.com/images/media/meals/yvpuuy1511797244.jpg',
  shakshuka: 'https://www.themealdb.com/images/media/meals/g373701551450225.jpg',
  pancakes: 'https://www.themealdb.com/images/media/meals/rwuyqx1511383174.jpg',
  oatmealPancakes: 'https://www.themealdb.com/images/media/meals/c400ok1764439058.jpg',
  berryYogurt: 'https://www.themealdb.com/images/media/meals/rpvptu1511641092.jpg',
  lentilSoup: 'https://www.themealdb.com/images/media/meals/uwxqwy1483389553.jpg',
  tahiniLentils: 'https://www.themealdb.com/images/media/meals/vpxyqt1511464175.jpg',
  tofuGreens: 'https://www.themealdb.com/images/media/meals/minfsc1763766806.jpg',
  falafel: 'https://www.themealdb.com/images/media/meals/u5e9qq1763795441.jpg',
  quinoaPeppers: 'https://www.themealdb.com/images/media/meals/b66myb1683207208.jpg',
  chickpeaSoup: 'https://www.themealdb.com/images/media/meals/x2fw9e1560460636.jpg',
  hummus: 'https://www.themealdb.com/images/media/meals/gpon5u1763801180.jpg',
  chocolateAvocado: 'https://www.themealdb.com/images/media/meals/uttuxy1511382180.jpg',
  fruitPastry: 'https://www.themealdb.com/images/media/meals/1543774956.jpg',
} as const;

const DISH_PHOTO_RULES: { keywords: string[]; url: string }[] = [
  { keywords: ['shakshuka', 'poached egg', 'huevos'], url: PHOTOS.shakshuka },
  { keywords: ['omelette', 'omelet', 'scramble', 'scrambled eggs'], url: PHOTOS.omelette },
  { keywords: ['pancake', 'buckwheat'], url: PHOTOS.pancakes },
  { keywords: ['oat', 'oatmeal', 'porridge', 'chia pudding', 'overnight'], url: PHOTOS.oatmealBreakfast },
  { keywords: ['smoothie', 'yogurt', 'yoghurt', 'parfait', 'cottage cheese', 'berry', 'berries'], url: PHOTOS.berryYogurt },
  { keywords: ['avocado toast', 'sourdough', 'toast'], url: PHOTOS.oatmealPancakes },
  { keywords: ['salmon', 'sea bass', 'cod', 'halibut', 'fish'], url: PHOTOS.salmonBaked },
  { keywords: ['tuna', 'nicoise'], url: PHOTOS.tunaNicoise },
  { keywords: ['shrimp', 'prawn', 'seafood'], url: PHOTOS.shrimp },
  { keywords: ['chicken', 'turkey'], url: PHOTOS.chickenQuinoa },
  { keywords: ['beef', 'steak', 'flank', 'sirloin'], url: PHOTOS.beefBroccoli },
  { keywords: ['chili', 'soup', 'ratatouille', 'stew', 'dahl', 'lentil'], url: PHOTOS.lentilSoup },
  { keywords: ['tofu', 'tempeh', 'stir-fry'], url: PHOTOS.tofuGreens },
  { keywords: ['falafel', 'taco', 'tacos', 'wrap'], url: PHOTOS.falafel },
  { keywords: ['hummus'], url: PHOTOS.hummus },
  { keywords: ['chickpea', 'chickpeas'], url: PHOTOS.chickpeaSoup },
  { keywords: ['quinoa', 'farro', 'grain bowl', 'tabbouleh', 'black bean'], url: PHOTOS.quinoaPeppers },
  { keywords: ['salad', 'greens', 'kale'], url: PHOTOS.salmonSalad },
  { keywords: ['dark chocolate', 'chocolate', 'avocado'], url: PHOTOS.chocolateAvocado },
  { keywords: ['apple', 'pistachio', 'walnut', 'almond', 'nut', 'orange', 'snack'], url: PHOTOS.fruitPastry },
];

const SLOT_PHOTO_DEFAULTS: Record<string, string> = {
  breakfast: PHOTOS.oatmealBreakfast,
  lunch: PHOTOS.chickenQuinoa,
  dinner: PHOTOS.salmonBaked,
  snack: PHOTOS.berryYogurt,
};

/**
 * Returns an ordered, deduplicated list of safe HTTPS photo candidates for a meal:
 *   1. Live upstream TheMealDB `recipe.image_url` (when present and HTTPS/HTTP)
 *   2. Keyword-matched dish photo
 *   3. Meal-slot fallback photo
 */
export const getMealImageCandidates = (meal: MealImageInput): string[] => {
  const candidates: string[] = [];
  const pushIfUnique = (url?: string | null) => {
    const trimmed = (url || '').trim();
    if (trimmed && isSafeHttpUrl(trimmed) && !candidates.includes(trimmed)) {
      candidates.push(trimmed);
    }
  };

  pushIfUnique(meal.recipe?.image_url);

  const haystack = `${meal.title || ''} ${meal.recipe_query || ''} ${meal.suggestion || ''}`.toLowerCase();
  for (const rule of DISH_PHOTO_RULES) {
    if (rule.keywords.some((kw) => haystack.includes(kw))) {
      pushIfUnique(rule.url);
      break;
    }
  }

  const slotKey = (meal.meal || '').trim().toLowerCase();
  pushIfUnique(SLOT_PHOTO_DEFAULTS[slotKey] || PHOTOS.chickenQuinoa);

  return candidates;
};
