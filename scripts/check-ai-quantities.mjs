// Food list and "describe a meal" check: the right dish, the right weight. Run: node scripts/check-ai-quantities.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { estimateNutrition, searchFoods } from '../src/lib/ai-nutrition.ts';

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
  ['two boiled eggs', ['egg-boiled', 100]],
  ['2 half fry', ['egg-fried', 92]],
  ['half tandoori chicken', ['chicken-tandoori-half', 225]],
  ['al faham half', ['chicken-grill-half', 280]],
  ['half tandoori roti', ['tandoori-roti', 30]],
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
  // The whole dish, not the first dish that shares a word
  ['aloo panner sabzi', ['aloo-paneer', 150]],
  ['aloo paneer ki sabji', ['aloo-paneer', 150]],
  ['potato paneer curry', ['aloo-paneer', 150]],
  ['paneer aloo sabzi', ['aloo-paneer', 150]],
  ['matar paneer', ['matar-paneer', 150]],
  ['mutter paneer', ['matar-paneer', 150]],
  ['lauki chana dal', ['lauki-chana-dal', 150]],
  ['egg bhurji', ['egg-bhurji', 150]],
  ['anda bhurji', ['egg-bhurji', 150]],
  ['veg fried rice', ['fried-rice-veg', 250]],
  ['gobhi paratha', ['gobi-paratha', 110]],
  ['2 mooli ke parathe', ['mooli-paratha', 220]],
  ['burger', ['burger-veg', 170]],
  ['aloo', ['potato-boiled', 150]],
  ['aloo sabzi', ['aloo-sabzi', 150]],
  ['aloo gobi ki sabzi', ['aloo-gobi', 150]],
  ['baingan ka bharta', ['baingan-bharta', 150]],
  ['homemade bhindi sabzi', ['bhindi-masala', 150]],
  ['green tea', ['green-tea', 150]],
  ['chicken 65', ['chicken-65', 150]],
  ['mango shake', ['shake-mango', 280]],
  // Other spellings, other languages
  ['2 chapathi', ['roti', 80]],
  ['3 phulke', ['phulka', 90]],
  ['chiken biriyani', ['chicken-biryani', 300]],
  ['eggplant curry', ['baingan-masala', 150]],
  ['curd rice', ['curd-rice', 150]],
  ['dahi chawal', ['curd-rice', 150]],
  ['pizzza', ['pizza-cheese', 240]],
  ['2 omlet', ['omelette-plain', 212]],
  // Pieces, packets, scoops
  ['2 samosa', ['samosa', 120]],
  ['4 veg momos', ['momos-veg', 100]],
  ['1 plate momos', ['momos-veg', 150]],
  ['2 slices of pizza', ['pizza-cheese', 160]],
  ['1 packet maggi', ['maggi', 330]],
  ['2 scoops whey protein', ['whey-protein', 66]],
  ['1 can coke', ['cola', 330]],
  ['1 large apple', ['apple', 220]],
  ['1 bowl popcorn', ['popcorn', 30]],
  ['do roti aur ek katori dal', ['roti', 80], ['dal-tadka', 150]],
  // Said in one breath: several foods, or one dish with "and" in its name
  ['dal chawal', ['dal-tadka', 150], ['steamed-rice', 150]],
  ['chole chawal', ['chole', 150], ['steamed-rice', 150]],
  ['kadhi with pakora', ['kadhi-pakora', 150]],
  ['mother dairy milk', ['milk-toned', 200]],
  ['amul gold milk', ['milk-full-cream', 200]],
  ['aloo panner sabzi with 2 roti', ['aloo-paneer', 150], ['roti', 80]],
  ['2 roti sabzi', ['roti', 80], ['mix-veg', 150]],
  ['roti dal sabzi chawal', ['roti', 40], ['dal-tadka', 150], ['mix-veg', 150], ['steamed-rice', 150]],
  ['idli sambar', ['idli', 80], ['sambar', 150]],
  ['1 bowl oats with milk', ['oats-milk', 230]],
  ['bread and butter', ['bread-butter', 58]],
  ['chicken and salad', ['chicken-curry', 150], ['salad-green', 170]],
];

/** Nothing here is in the list. Saying so beats logging the wrong dish. */
const UNKNOWN = [
  'mushroom paneer tikka biryani', 'apple curry', 'kale sabzi', 'walnut curry', 'chocolate paratha', 'aloo baingan matar sabzi',
  'mango biryani', 'xyz', 'am hitting', 'paneer ice cream', 'chicken jalebi',
];

// Every dish is found by its own name, and by each of its other names
for (const f of items)
  for (const name of [f.name.replace(/\s*[(/].*$/, ''), ...(f.aliases ?? [])]) CASES.push([`100 g ${name}`, [f.id, 100]]);

let failed = 0;
for (const [text, ...foods] of CASES) {
  const got = await estimateNutrition(text, db);
  const want = Math.round(foods.reduce((n, [id, g]) => n + (byId.get(id).kcal * g) / 100, 0));
  const ok = got.kcal === want && got.ingredientBreakdown.length === foods.length;
  if (!ok) failed++;
  if (!ok || process.argv.includes('-v')) console.log(ok ? 'ok  ' : 'FAIL', text, '→', got.kcal, 'kcal', ok ? '' : `(want ${want})`, got.ingredientBreakdown.map((i) => i.ingredient));
}

for (const text of UNKNOWN) {
  const got = await estimateNutrition(text, db);
  if (!got.ingredientBreakdown.length && got.notFound?.length === 1) continue;
  failed++;
  console.log('FAIL', text, '→ should not be found, got', got.ingredientBreakdown.map((i) => i.ingredient));
}

// Cooked dishes keep their own fat: "fried" is already in the figures
assert.equal((await estimateNutrition('100 g veg fried rice', db)).fat, byId.get('fried-rice-veg').fat);

// The list itself: unique ids, sane figures, and "2 idlis" weighs twice "1 idli"
assert.equal(byId.size, items.length, 'two foods share an id');
for (const f of items) {
  const [first] = f.servingVariants;
  assert.deepEqual([first.label, first.grams], [f.servingLabel, f.servingGrams], `${f.id}: the first serving is the usual one`);
  assert.ok(['veg', 'egg', 'nonveg', 'vegan'].includes(f.diet), `${f.id}: diet "${f.diet}"`);
  assert.ok([f.kcal, f.protein, f.carbs, f.fat, f.fiber].every((n) => Number.isFinite(n) && n >= 0), `${f.id}: a figure is missing or below zero`);
  assert.ok(f.servingVariants.every((v) => v.label && v.grams > 0), `${f.id}: a serving has no name or weight`);
  assert.ok(f.protein + f.carbs + f.fat <= 101, `${f.id}: more than 100 g of nutrients in 100 g`);
  const each = new Map();
  for (const v of f.servingVariants) {
    const [, n, noun] = v.label.match(/^~?(\d+) ([a-z ]+?)s?$/) ?? [];
    if (!noun || noun === 'g') continue;
    const one = v.grams / Number(n);
    assert.ok(Math.abs(one / (each.get(noun) ?? one) - 1) < 0.08, `${f.id}: "${v.label}" disagrees with its other servings`);
    each.set(noun, one);
  }
}

// The dish stays in the search list with every letter typed, misspelled or not
for (let i = 3; i <= 'aloo panner sabzi'.length; i++) {
  const typed = 'aloo panner sabzi'.slice(0, i);
  assert.ok(searchFoods(items, typed).some((f) => f.id === 'aloo-paneer'), `searching "${typed}" loses Aloo paneer`);
}

// A recipe for several people is still divided per head
const shared = await estimateNutrition('4 katori dal tadka for 4 people', db);
assert.equal(shared.kcal, Math.round(byId.get('dal-tadka').kcal * 1.5));
assert.equal(failed, 0, `${failed} of ${CASES.length} cases are wrong`);
console.log(`${CASES.length} cases ok`);
