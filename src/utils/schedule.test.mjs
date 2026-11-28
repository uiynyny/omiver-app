import assert from 'node:assert/strict';
import {
  WEEKDAYS,
  WEEKDAY_SHORT,
  getLocalIsoWeekKey,
  getTodayWeekday,
  scaleIngredientAmount,
  buildFallbackRecipeUrl,
  sumDayNutrition,
} from './schedule.ts';

assert.equal(WEEKDAYS.length, 7);
assert.equal(WEEKDAY_SHORT.Monday, 'M');
assert.equal(WEEKDAY_SHORT.Sunday, 'S');

assert.equal(getLocalIsoWeekKey(new Date(2026, 10, 27)), '2026-W48');
assert.equal(getLocalIsoWeekKey(new Date(2026, 0, 1)), '2026-W01');
assert.equal(getTodayWeekday(new Date(2026, 10, 27)), 'Friday');
assert.equal(getTodayWeekday(new Date(2026, 10, 29)), 'Sunday');

// Review Focus: Serving scaler edge inputs
assert.equal(scaleIngredientAmount('1/2 cup', 1, 2), '1 cup');
assert.equal(scaleIngredientAmount('1 1/2 tbsp', 1, 2), '3 tbsp');
assert.equal(scaleIngredientAmount('2-3 cloves', 1, 2), '4-6 cloves');
assert.equal(scaleIngredientAmount('200g', 2, 1), '100g');
assert.equal(scaleIngredientAmount('1.5 cups', 1, 2), '3 cups');
assert.equal(scaleIngredientAmount('to taste', 1, 3), 'to taste');
assert.equal(scaleIngredientAmount('1/4 tsp', 1, 2), '1/2 tsp');
assert.equal(scaleIngredientAmount('3 large', 1, 1), '3 large');

const url = buildFallbackRecipeUrl('Herb Roasted Salmon & Broccolini');
assert.ok(url.startsWith('https://www.google.com/search?q='));
assert.ok(url.includes('Salmon'));

const meals = [
  { estimated_calories: 500, macros: { protein_g: 35, carb_g: 45, fat_g: 18 }, completed: true },
  { estimated_calories: 650, macros: { protein_g: 45, carb_g: 60, fat_g: 20 }, completed: false },
];
assert.deepEqual(sumDayNutrition(meals, false), { calories: 1150, protein_g: 80, carb_g: 105, fat_g: 38 });
assert.deepEqual(sumDayNutrition(meals, true), { calories: 500, protein_g: 35, carb_g: 45, fat_g: 18 });

console.log('ALL SCHEDULE UTIL TESTS PASSED');

// Review fix tests: attached unicode fractions, 1/8 fractions, and safe external URL guard
import { isSafeHttpUrl } from './schedule.ts';
assert.equal(scaleIngredientAmount('1½ cups', 1, 2), '3 cups');
assert.equal(scaleIngredientAmount('1/4 tsp', 2, 1), '1/8 tsp');
assert.equal(isSafeHttpUrl('https://example.com/recipe'), true);
assert.equal(isSafeHttpUrl('http://example.com/recipe'), true);
assert.equal(isSafeHttpUrl('javascript:alert(1)'), false);
assert.equal(isSafeHttpUrl('example.com/no-scheme'), false);
assert.equal(isSafeHttpUrl(''), false);
console.log('ALL REVIEW FIX UTIL TESTS PASSED');
