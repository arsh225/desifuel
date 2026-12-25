// Quantity parsing check. Run: node scripts/check-ai-quantities.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { estimateNutrition } from '../src/lib/ai-nutrition.ts';

const items = JSON.parse(readFileSync(new URL('../src/data/foods.json', import.meta.url)));
const byId = new Map(items.map((f) => [f.id, f]));
const db = { items, byId };

/** [what the user types, [food id, grams] for each thing they ate] */
const CASES = [
  ['100g paneer', ['paneer', 100]],
  ['paneer 100 g', ['paneer', 100]],
  ['250 gm paneer', ['paneer', 250]],
  ['0.5 kg paneer', ['paneer', 500]],
  ['paneer', ['paneer', 100]],
  ['2 roti', ['roti', 80]],
  ['two rotis', ['roti', 80]],
  ['roti', ['roti', 40]],
  ['1 large roti', ['roti', 50]],
  ['2-3 roti', ['roti', 100]],
  ['1.5 katori rice', ['steamed-rice', 225]],
  ['1 1/2 katori rice', ['steamed-rice', 225]],
  ['1½ katori chawal', ['steamed-rice', 225]],
  ['half katori dal', ['dal-tadka', 75]],
  ['1 large katori dal makhani', ['dal-makhani', 200]],
  ['2 servings of dal tadka', ['dal-tadka', 300]],
  ['a glass of lassi', ['lassi-sweet', 200]],
  ['200 ml milk', ['milk-toned', 200]],
  ['1 tbsp ghee', ['ghee', 15]],
  // Labels that count several pieces
  ['2 idli', ['idli', 80]],
  ['3 idlis', ['idli', 120]],
  ['10 almonds', ['almonds', 15]],
  ['20 peanuts', ['peanuts', 20]],
  ['6 pani puri', ['pani-puri', 90]],
  ['2 eggs', ['egg-boiled', 100]],
  ['1 masala omelette', ['masala-omelette', 120]],
  ['one and a half roti', ['roti', 60]],
  ['calories for 2 roti', ['roti', 80]],
  ['2 pieces of chicken', ['chicken-curry', 200]],
  // Several foods, and the app's own examples
  ['2 roti, 1 katori dal tadka', ['roti', 80], ['dal-tadka', 150]],
  ['2 roti 100g paneer', ['roti', 80], ['paneer', 100]],
  ['1 katori dal tadka + 2 roti', ['dal-tadka', 150], ['roti', 80]],
  ['2 aloo paratha with dahi and 1 tsp ghee', ['aloo-paratha', 180], ['dahi', 150], ['ghee', 5]],
  ['paneer butter masala + naan', ['paneer-butter-masala', 150], ['naan', 90]],
  ['masala dosa with sambar', ['dosa-masala', 150], ['sambar', 150]],
  ['poha with peanuts and chai', ['poha', 150], ['peanuts', 30], ['chai-masala', 150]],
  ['rajma chawal', ['rajma', 150], ['steamed-rice', 150]],
  // Chat phrasing
  ['How many calories in chicken biryani?', ['chicken-biryani', 300]],
  ['How much protein is in 100g paneer?', ['paneer', 100]],
  ['I ate 2 roti for lunch', ['roti', 80]],
  ['2 aloo paratha with dahi nutrition', ['aloo-paratha', 180], ['dahi', 150]],
];

// Every dish is found by its own name
for (const f of items) CASES.push([`100 g ${f.name.replace(/\s*[(/].*$/, '')}`, [f.id, 100]]);

let failed = 0;
for (const [text, ...foods] of CASES) {
  const got = await estimateNutrition(text, db);
  const want = Math.round(foods.reduce((n, [id, g]) => n + (byId.get(id).kcal * g) / 100, 0));
  const ok = got.kcal === want && got.ingredientBreakdown.length === foods.length;
  if (!ok) failed++;
  if (!ok || process.argv.includes('-v')) console.log(ok ? 'ok  ' : 'FAIL', text, '→', got.kcal, 'kcal', ok ? '' : `(want ${want})`, got.ingredientBreakdown.map((i) => i.ingredient));
}

// A recipe for several people is still divided per head
const shared = await estimateNutrition('4 katori dal tadka for 4 people', db);
assert.equal(shared.kcal, Math.round(byId.get('dal-tadka').kcal * 1.5));
assert.equal(failed, 0, `${failed} of ${CASES.length} cases are wrong`);
console.log(`${CASES.length} cases ok`);
