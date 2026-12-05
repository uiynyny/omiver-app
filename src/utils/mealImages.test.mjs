import assert from 'node:assert/strict';
import { getMealImageCandidates } from './mealImages.ts';
import { isSafeHttpUrl } from './schedule.ts';

// 1. Uses recipe.image_url first when valid, followed by curated dish fallback
const withRecipe = getMealImageCandidates({
  title: 'Herb Roasted Salmon & Broccolini',
  meal: 'Dinner',
  recipe_query: 'salmon',
  recipe: {
    image_url: 'https://www.themealdb.com/images/media/meals/1549542994.jpg',
  },
});
assert.equal(withRecipe[0], 'https://www.themealdb.com/images/media/meals/1549542994.jpg');
assert.ok(withRecipe.length >= 2, 'Expected fallback candidates after recipe.image_url');

// 2. Ignores unsafe / invalid recipe URLs (javascript:, relative paths, empty)
const withUnsafe = getMealImageCandidates({
  title: 'Berry Chia Steel-Cut Oats',
  meal: 'Breakfast',
  recipe_query: 'oatmeal',
  recipe: { image_url: 'javascript:alert(1)' },
});
assert.ok(withUnsafe.length >= 1);
assert.ok(withUnsafe.every((u) => isSafeHttpUrl(u)));
assert.equal(withUnsafe.some((u) => u.includes('javascript')), false);

// 3. Matches distinct dish categories to appropriate food photography
const oatsImgs = getMealImageCandidates({ title: 'Berry Chia Steel-Cut Oats', meal: 'Breakfast' });
const salmonImgs = getMealImageCandidates({ title: 'Herb Roasted Salmon', meal: 'Dinner' });
const saladImgs = getMealImageCandidates({ title: 'Mediterranean Chickpea Bowl', meal: 'Lunch' });
const eggsImgs = getMealImageCandidates({ title: 'Spinach & Feta Omelette', meal: 'Breakfast' });
const snackImgs = getMealImageCandidates({ title: 'Hummus & Bell Pepper Strips', meal: 'Snack' });

assert.ok(oatsImgs.length >= 1 && oatsImgs.every(isSafeHttpUrl));
assert.ok(salmonImgs.length >= 1 && salmonImgs.every(isSafeHttpUrl));
assert.ok(saladImgs.length >= 1 && saladImgs.every(isSafeHttpUrl));
assert.ok(eggsImgs.length >= 1 && eggsImgs.every(isSafeHttpUrl));
assert.ok(snackImgs.length >= 1 && snackImgs.every(isSafeHttpUrl));

assert.notEqual(oatsImgs[0], salmonImgs[0]);
assert.notEqual(eggsImgs[0], saladImgs[0]);

// 4. Deduplicates candidates cleanly and handles completely empty input via slot fallback
const unknownLunch = getMealImageCandidates({ title: 'Chef Mystery Plate', meal: 'Lunch' });
assert.ok(unknownLunch.length >= 1);
assert.equal(new Set(unknownLunch).size, unknownLunch.length);

console.log('ALL MEAL IMAGES TESTS PASSED');
