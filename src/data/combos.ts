import { FoodItem } from '../types';
import { FoodDatabaseType } from '@/hooks/useFoodDatabase';

export interface Combo {
  id: string;
  name: string;
  blurb: string;
  items: { foodId: string; grams: number }[];
}

/** One-tap Indian plates, built from the food library so macros stay consistent. */
export const COMBOS: Combo[] = [
  {
    id: 'ghar-thali',
    name: 'Ghar ki thali',
    blurb: '2 rotis, dal, sabzi & dahi',
    items: [
      { foodId: 'roti', grams: 80 },
      { foodId: 'dal-tadka', grams: 150 },
      { foodId: 'mix-veg', grams: 150 },
      { foodId: 'dahi', grams: 100 },
    ],
  },
  {
    id: 'dal-chawal',
    name: 'Dal chawal plate',
    blurb: 'Comfort in a bowl, with a spoon of ghee',
    items: [
      { foodId: 'steamed-rice', grams: 250 },
      { foodId: 'dal-tadka', grams: 200 },
      { foodId: 'ghee', grams: 5 },
    ],
  },
  {
    id: 'rajma-chawal-dahi',
    name: 'Rajma chawal + dahi',
    blurb: 'Sunday lunch, any day',
    items: [
      { foodId: 'steamed-rice', grams: 250 },
      { foodId: 'rajma', grams: 200 },
      { foodId: 'dahi', grams: 100 },
    ],
  },
  {
    id: 'idli-vada-sambar',
    name: 'Idli-vada sambar',
    blurb: 'South Indian breakfast plate',
    items: [
      { foodId: 'idli', grams: 160 },
      { foodId: 'medu-vada', grams: 80 },
      { foodId: 'sambar', grams: 200 },
    ],
  },
  {
    id: 'poha-chai',
    name: 'Poha & chai',
    blurb: 'Light, quick, properly desi',
    items: [
      { foodId: 'poha', grams: 200 },
      { foodId: 'chai-masala', grams: 150 },
    ],
  },
  {
    id: 'paratha-dahi',
    name: 'Aloo paratha & dahi',
    blurb: 'One paratha with a proper dollop of dahi',
    items: [
      { foodId: 'aloo-paratha', grams: 90 },
      { foodId: 'dahi', grams: 150 },
      { foodId: 'ghee', grams: 5 },
    ],
  },
  {
    id: 'khichdi-dahi',
    name: 'Khichdi & dahi',
    blurb: 'Easy on the gut, easy on the macros',
    items: [
      { foodId: 'khichdi-moong', grams: 300 },
      { foodId: 'dahi', grams: 100 },
    ],
  },
  {
    id: 'egg-roti-breakfast',
    name: 'Egg & roti breakfast',
    blurb: 'Masala omelette, roti and chai',
    items: [
      { foodId: 'masala-omelette', grams: 120 },
      { foodId: 'roti', grams: 40 },
      { foodId: 'chai-masala', grams: 150 },
    ],
  },
  {
    id: 'paneer-thali',
    name: 'Paneer thali',
    blurb: 'Palak paneer, rice and roti',
    items: [
      { foodId: 'roti', grams: 80 },
      { foodId: 'palak-paneer', grams: 150 },
      { foodId: 'steamed-rice', grams: 150 },
    ],
  },
  {
    id: 'chicken-thali',
    name: 'Chicken curry thali',
    blurb: 'Roti, rice and a generous chicken curry',
    items: [
      { foodId: 'roti', grams: 80 },
      { foodId: 'chicken-curry', grams: 150 },
      { foodId: 'steamed-rice', grams: 150 },
    ],
  },
  {
    id: 'protein-plate',
    name: 'Protein snack plate',
    blurb: 'Sprouts, roasted chana and chaas',
    items: [
      { foodId: 'sprouts-moong', grams: 100 },
      { foodId: 'roasted-chana', grams: 30 },
      { foodId: 'chaas', grams: 200 },
    ],
  },
  {
    id: 'chaat-break',
    name: 'Chaat break',
    blurb: 'Bhel puri, pani puri and nimbu paani',
    items: [
      { foodId: 'bhel-puri', grams: 150 },
      { foodId: 'pani-puri', grams: 90 },
      { foodId: 'nimbu-paani', grams: 200 },
    ],
  },
  {
    id: 'sunday-biryani',
    name: 'Sunday biryani',
    blurb: 'Veg biryani with dahi on the side',
    items: [
      { foodId: 'veg-biryani', grams: 250 },
      { foodId: 'dahi', grams: 100 },
    ],
  },
  {
    id: 'upma-coffee',
    name: 'Upma & filter coffee',
    blurb: 'A quiet weekday breakfast',
    items: [
      { foodId: 'upma-rava', grams: 200 },
      { foodId: 'filter-coffee', grams: 150 },
    ],
  },
];

export interface ComboItem {
  food: FoodItem;
  grams: number;
  kcal: number;
}

export const comboItems = (combo: Combo, db: FoodDatabaseType) =>
  combo.items.flatMap(({ foodId, grams }) => {
    const food = db.byId.get(foodId);
    if (!food) return [];
    return [
      {
        food,
        grams,
        kcal: Math.round((food.kcal * grams) / 100),
      },
    ];
  });

export function comboDiet(combo: Combo, db: FoodDatabaseType): FoodItem['diet'] {
  const items = comboItems(combo, db);
  const diets = items.map((i) => i.food.diet);
  if (diets.includes('nonveg')) return 'nonveg';
  if (diets.includes('egg')) return 'egg';
  return 'veg';
}

export interface ComboStats {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  diet: FoodItem['diet'];
}

export function comboStats(combo: Combo, db: FoodDatabaseType): ComboStats {
  const items = comboItems(combo, db);
  const sum = (pick: (food: FoodItem, grams: number) => number) =>
    items.reduce((s, i) => s + pick(i.food, i.grams), 0);
  return {
    kcal: Math.round(sum((f, g) => (f.kcal * g) / 100)),
    protein: Math.round(sum((f, g) => (f.protein * g) / 100)),
    carbs: Math.round(sum((f, g) => (f.carbs * g) / 100)),
    fat: Math.round(sum((f, g) => (f.fat * g) / 100)),
    diet: comboDiet(combo, db),
  };
}