import assert from 'node:assert/strict';
import {
  AISLE_ORDER,
  categorizeGroceryItem,
  mergeAmounts,
  buildShoppingList,
  formatShoppingListText,
} from './shoppingList.ts';

// 1. Aisle ordering and categorization (including plant-based milks / nut butters)
assert.deepEqual(AISLE_ORDER, [
  'Produce',
  'Protein & Seafood',
  'Dairy & Eggs',
  'Grains & Pantry',
  'Other',
]);

assert.equal(categorizeGroceryItem('Baby spinach'), 'Produce');
assert.equal(categorizeGroceryItem('Blueberries'), 'Produce');
assert.equal(categorizeGroceryItem('Salmon fillet'), 'Protein & Seafood');
assert.equal(categorizeGroceryItem('Chicken breast'), 'Protein & Seafood');
assert.equal(categorizeGroceryItem('Greek yogurt'), 'Dairy & Eggs');
assert.equal(categorizeGroceryItem('Eggs'), 'Dairy & Eggs');
assert.equal(categorizeGroceryItem('Almond milk'), 'Grains & Pantry');
assert.equal(categorizeGroceryItem('Almond butter'), 'Grains & Pantry');
assert.equal(categorizeGroceryItem('Steel-cut oats'), 'Grains & Pantry');
assert.equal(categorizeGroceryItem('Matcha powder'), 'Other');

// 2. Merging matching quantities & fractions
assert.equal(mergeAmounts(['1/2 cup', '1/2 cup']), '1 cup');
assert.equal(mergeAmounts(['1 tbsp', '2 tbsp']), '3 tbsp');
assert.equal(mergeAmounts(['1½ cups', '1/2 cup']), '2 cups');
assert.equal(mergeAmounts(['3 large', '2 large']), '5 large');
assert.equal(mergeAmounts(['200g', '100 g']), '300 g');
assert.equal(mergeAmounts(['1 slice', '2 slices']), '3 slices');

// 3. Merging incompatible units or non-numeric descriptions
assert.equal(mergeAmounts(['1 cup', '2 tbsp']), '1 cup + 2 tbsp');
assert.equal(mergeAmounts(['to taste', 'To Taste']), 'to taste');
assert.equal(mergeAmounts(['', '1/2 cup']), '1/2 cup');

// 4. Aggregating meals: singular/plural merging, case-insensitivity, meal slot tags, and sorting
const sampleMeals = [
  {
    meal: 'Breakfast',
    completed: true,
    ingredients: [
      { item: 'Eggs', amount: '2 large' },
      { item: 'Baby spinach', amount: '1 cup' },
      { item: 'Blueberries', amount: '1/2 cup' },
    ],
  },
  {
    meal: 'Lunch',
    completed: false,
    ingredients: [
      { item: 'egg', amount: '1 large' },
      { item: 'Chicken breast', amount: '6 oz' },
      { item: 'baby spinach', amount: '1.5 cups' },
    ],
  },
  {
    meal: 'Snack',
    completed: false,
    ingredients: [
      { item: 'Blueberries', amount: '1/2 cup' },
      { item: 'Greek yogurt', amount: '3/4 cup' },
    ],
  },
];

const allGroups = buildShoppingList(sampleMeals);
assert.deepEqual(
  allGroups.map((g) => g.aisle),
  ['Produce', 'Protein & Seafood', 'Dairy & Eggs'],
);

const produce = allGroups.find((g) => g.aisle === 'Produce');
assert.ok(produce);
assert.deepEqual(
  produce.items.map((i) => i.item),
  ['Baby spinach', 'Blueberries'],
);
assert.equal(produce.items[0].amount, '2 1/2 cups');
assert.deepEqual(produce.items[0].meals, ['Breakfast', 'Lunch']);
assert.equal(produce.items[1].amount, '1 cup');
assert.deepEqual(produce.items[1].meals, ['Breakfast', 'Snack']);

const dairy = allGroups.find((g) => g.aisle === 'Dairy & Eggs');
assert.ok(dairy);
const eggItem = dairy.items.find((i) => i.id.includes('egg'));
assert.ok(eggItem);
assert.equal(eggItem.amount, '3 large');
assert.deepEqual(eggItem.meals, ['Breakfast', 'Lunch']);

// 5. excludeCompleted: true skips eaten meals
const remainingGroups = buildShoppingList(sampleMeals, { excludeCompleted: true });
const remainingProduce = remainingGroups.find((g) => g.aisle === 'Produce');
assert.ok(remainingProduce);
assert.equal(remainingProduce.items[0].amount, '1 1/2 cups'); // Spinach only from Lunch
assert.deepEqual(remainingProduce.items[0].meals, ['Lunch']);
assert.equal(remainingProduce.items[1].amount, '1/2 cup'); // Blueberries only from Snack
assert.deepEqual(remainingProduce.items[1].meals, ['Snack']);

// 6. Plain-text checklist formatter
const text = formatShoppingListText("Today's Shopping List", remainingGroups, {
  [remainingProduce.items[0].id]: true,
});
assert.ok(text.includes("Today's Shopping List"));
assert.ok(text.includes('Produce'));
assert.ok(text.includes('[x] Baby spinach — 1 1/2 cups'));
assert.ok(text.includes('[ ] Blueberries — 1/2 cup'));

console.log('ALL SHOPPING LIST TESTS PASSED');
