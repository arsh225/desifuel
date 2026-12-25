/**
 * AI Nutrition Intelligence Engine
 * 
 * Hybrid system for estimating nutrition from natural language descriptions
 * of Indian foods. Combines rule-based parsing with ingredient-level calculation.
 */

import type { FoodItem, NutritionEstimate } from '@/types';
import type { FoodDatabaseType } from '@/hooks/useFoodDatabase';

// ============================================================================
// TYPES
// ============================================================================

export interface ParsedIngredient {
  name: string;
  /** What we counted, for people to check: "2 × Whole wheat roti (80 g)" */
  label: string;
  quantity: number;
  unit: string; // '' when the food itself is counted ("2 roti")
  grams: number;
  confidence: number; // 0-1
  matchedFood?: FoodItem;
}

export interface ParsedRecipe {
  ingredients: ParsedIngredient[];
  cookingMethod?: 'fried' | 'deep-fried' | 'shallow-fried' | 'boiled' | 'steamed' | 'roasted' | 'pressure-cooked' | 'raw' | 'sauteed' | 'baked' | 'grilled' | 'tempered';
  servings: number;
  assumptions: string[];
  warnings: string[];
}

export interface ParseOptions {
  database: FoodDatabaseType;
  userDiet?: 'veg' | 'egg' | 'nonveg' | 'vegan';
  defaultServings?: number;
}

// ============================================================================
// INDIAN UNIT CONVERSIONS
// ============================================================================

const UNIT_TO_GRAMS: Record<string, number> = {
  // Weight
  'g': 1,
  'gram': 1,
  'grams': 1,
  'kg': 1000,
  'kilogram': 1000,
  
  // Volume (approximate for water-like density)
  'ml': 1,
  'l': 1000,
  'liter': 1000,
  
  // Indian household measures
  'katori': 150,      // small bowl
  'large katori': 200,
  'bowl': 150,
  'cup': 180,
  'glass': 200,
  'large glass': 300,
  'tbsp': 15,
  'tablespoon': 15,
  'tsp': 5,
  'teaspoon': 5,
  'chai chammach': 5,
  'chammach': 15,
  'handful': 30,
  'piece': 100,       // generic piece
  'slice': 30,
  'stick': 80,
  'can': 100,
  
  // Indian bread counts
  'roti': 40,
  'phulka': 30,
  'paratha': 60,
  'naan': 90,
  'bhatura': 70,
  'puri': 25,
  'luchi': 30,
  'thepla': 40,
  'dosa': 90,
  'idli': 40,         // 2 idlis = 80g, so 1 = 40g
  'uttapam': 120,
  'appam': 70,
  'puttu': 100,
  'idiyappam': 40,    // 2 pieces = 80g
  'vada': 40,         // 2 vadas = 80g
};

// Cooking method fat absorption factors
const COOKING_FACTORS: Record<string, { fatMultiplier: number; waterLoss: number }> = {
  'fried': { fatMultiplier: 1.3, waterLoss: 0.1 },
  'deep-fried': { fatMultiplier: 1.5, waterLoss: 0.15 },
  'shallow-fried': { fatMultiplier: 1.2, waterLoss: 0.08 },
  'sauteed': { fatMultiplier: 1.15, waterLoss: 0.05 },
  'roasted': { fatMultiplier: 1.1, waterLoss: 0.15 },
  'baked': { fatMultiplier: 1.05, waterLoss: 0.1 },
  'grilled': { fatMultiplier: 1.05, waterLoss: 0.2 },
  'boiled': { fatMultiplier: 1.0, waterLoss: 0.05 },
  'steamed': { fatMultiplier: 1.0, waterLoss: 0.02 },
  'pressure-cooked': { fatMultiplier: 1.0, waterLoss: 0.03 },
  'raw': { fatMultiplier: 1.0, waterLoss: 0.0 },
  'tempered': { fatMultiplier: 1.1, waterLoss: 0.0 },
};

// ============================================================================
// INGREDIENT PARSING
// ============================================================================

// Common Indian ingredient aliases
const INGREDIENT_ALIASES: Record<string, string[]> = {
  'rice': ['chawal', 'steamed rice', 'white rice', 'basmati'],
  'brown rice': ['brown chawal', 'unpolished rice'],
  'toor dal': ['arhar dal', 'yellow dal', 'pigeon pea', 'toor'],
  'moong dal': ['green gram', 'moong', 'split moong', 'yellow moong'],
  'masoor dal': ['red lentil', 'masoor', 'red dal'],
  'chana dal': ['bengal gram', 'split chickpea', 'chana'],
  'urad dal': ['black gram', 'urad', 'black dal'],
  'rajma': ['kidney beans', 'rajmah'],
  'chole': ['chickpea', 'kabuli chana', 'garbanzo', 'chana'],
  'kala chana': ['black chickpea', 'brown chana'],
  'lobiya': ['black eyed peas', 'cowpea'],
  'paneer': ['cottage cheese', 'panir'],
  'potato': ['aloo', 'batata'],
  'cauliflower': ['gobi', 'phool gobi'],
  'spinach': ['palak', 'saag'],
  'fenugreek leaves': ['methi', 'methi leaves'],
  'mustard greens': ['sarson', 'sarson ka saag'],
  'bottle gourd': ['lauki', 'dudhi', 'ghiya'],
  'ridge gourd': ['turai', 'tori'],
  'bitter gourd': ['karela', 'bitter melon'],
  'okra': ['bhindi', 'ladies finger'],
  'eggplant': ['baingan', 'brinjal', 'aubergine'],
  'tomato': ['tamatar'],
  'onion': ['pyaz', 'pyaaz'],
  'garlic': ['lehsun'],
  'ginger': ['adrak'],
  'green chili': ['hari mirch', 'green chilli'],
  'cumin seeds': ['jeera', 'cumin'],
  'coriander seeds': ['dhania', 'coriander'],
  'turmeric': ['haldi'],
  'red chili powder': ['lal mirch', 'chili powder'],
  'coriander leaves': ['dhania patta', 'cilantro'],
  'mint leaves': ['pudina', 'mint'],
  'curry leaves': ['kadi patta', 'curry patta'],
  'mustard seeds': ['rai', 'sarson'],
  'asafoetida': ['hing'],
  'ghee': ['clarified butter'],
  'oil': ['cooking oil', 'vegetable oil'],
  'mustard oil': ['sarson ka tel'],
  'coconut oil': ['nariyal tel'],
  'yogurt': ['dahi', 'curd', 'curds'],
  'milk': ['doodh'],
  'cream': ['malai', 'fresh cream'],
  'besan': ['gram flour', 'chickpea flour'],
  'wheat flour': ['atta', 'whole wheat flour'],
  'maida': ['refined flour', 'all purpose flour'],
  'semolina': ['suji', 'rava', 'sooji'],
  'poha': ['flattened rice', 'beaten rice'],
  'sabudana': ['tapioca pearls', 'sago'],
  'peanuts': ['moongphali', 'groundnut'],
  'cashews': ['kaju'],
  'almonds': ['badam'],
  'raisins': ['kishmish', 'kismis'],
  'coconut': ['nariyal', 'grated coconut'],
  'lemon': ['nimbu'],
  'tamarind': ['imli'],
  'jaggery': ['gur', 'gud'],
  'sugar': ['chini', 'shakkar'],
  'salt': ['namak'],
  'chicken': ['murgh', 'murghi'],
  'mutton': ['goat meat', 'bakri'],
  'fish': ['machli', 'machhli'],
  'egg': ['anda', 'ande'],
  'prawn': ['shrimp', 'jhinga'],
};

// Quantity words to numbers
const QUANTITY_WORDS: Record<string, number> = {
  'half': 0.5,
  'one': 1,
  'two': 2,
  'three': 3,
  'four': 4,
  'five': 5,
  'six': 6,
  'seven': 7,
  'eight': 8,
  'nine': 9,
  'ten': 10,
  'quarter': 0.25,
  'a few': 3,
  'a little': 0.5,
  'a pinch': 0.01,
  'a dash': 0.02,
};

// Everyday words for a dish whose first name match would be a different one ("chicken" → biryani)
const PLAIN_FOODS: Record<string, string> = {
  rice: 'steamed-rice',
  dal: 'dal-tadka',
  daal: 'dal-tadka',
  chicken: 'chicken-curry',
  chapati: 'roti',
  egg: 'egg-boiled',
  yogurt: 'dahi',
  milk: 'milk-toned',
  coffee: 'filter-coffee',
  tea: 'chai-masala',
  lassi: 'lassi-sweet',
};

// Spellings of a measure → its name in UNIT_TO_GRAMS and in serving labels
const MEASURES: Record<string, string> = {
  g: 'g', gm: 'g', gms: 'g', gram: 'g', grams: 'g', kg: 'kg', kgs: 'kg', kilogram: 'kg',
  ml: 'ml', l: 'l', liter: 'l', litre: 'l', liters: 'l', litres: 'l',
  katori: 'katori', katoris: 'katori', bowl: 'katori', bowls: 'katori',
  cup: 'cup', cups: 'cup', glass: 'glass', glasses: 'glass',
  tbsp: 'tbsp', tablespoon: 'tbsp', tablespoons: 'tbsp', chammach: 'tbsp',
  tsp: 'tsp', teaspoon: 'tsp', teaspoons: 'tsp',
  handful: 'handful', handfuls: 'handful', slice: 'slice', slices: 'slice',
  piece: 'piece', pieces: 'piece', pc: 'piece', pcs: 'piece',
  plate: 'plate', plates: 'plate', serving: 'serving', servings: 'serving', portion: 'serving', portions: 'serving',
};

const NUMBER = String.raw`(?:\d+ \d+\/\d+|\d+\/\d+|\d+(?:\.\d+)?)`;
const AMOUNT = new RegExp(
  String.raw`(?<![\w.])(${NUMBER})(?: ?(?:-|to) ?(${NUMBER}))? ?(?:x )?(?:(small|medium|large|big) )?(?:(${Object.keys(MEASURES)
    .sort((a, b) => b.length - a.length)
    .join('|')})(?![a-z]))?`
);
/** Words around a food in a question or a sentence. */
const FILLER =
  /\b(how (many|much)|calories?|kcal|protein|carbs?|fats?|fib(er|re)|macros?|nutrition(al)?|nutrients?|info|values?|is|are|there|do|does|did|have|has|had|having|get|what|whats|about|in|of|i|we|my|me|the|an?|some|ate|eat|eaten|eating|drank|drink|just|today|yesterday|for|at|my|breakfast|lunch|dinner|snacks?|please|tell|show|log|add|estimate|count|meal|this|that|it|if|can|should)\b/g;

/** "for 4 people", "serves 4", "makes 4 servings". Not "2 servings of dal", which is an amount eaten. */
const SERVINGS = /(?:(?:for|makes) )?(\d+) ?(?:people|persons)\b|(?:serves? (?=\d+\b)|(?:makes|for) (?=\d+ servings?\b))(\d+)(?: servings?)?/g;

const toNumber = (text: string): number =>
  text.split(' ').reduce((sum, part) => {
    const [top, bottom] = part.split('/').map(Number);
    return sum + (bottom ? top / bottom : top);
  }, 0);
const words = (text: string): string[] =>
  (text.toLowerCase().match(/[a-z]+/g) ?? []).map((w) => (w.length > 3 ? w.replace(/s$/, '') : w));
/** "Dal tadka (toor dal)" → "Dal tadka" */
const plainName = (food: FoodItem) => food.name.replace(/\s*[(/].*$/, '');
const containsAll = (all: string[], some: string[]) => some.length > 0 && some.every((w) => all.includes(w));

// ============================================================================
// MAIN PARSER CLASS
// ============================================================================

export class NutritionParser {
  private database: FoodDatabaseType;
  private userDiet: 'veg' | 'egg' | 'nonveg' | 'vegan';
  private defaultServings: number;

  constructor(options: ParseOptions) {
    this.database = options.database;
    this.userDiet = options.userDiet ?? 'veg';
    this.defaultServings = options.defaultServings ?? 1;
  }

  /**
   * Main entry point: parse natural language description
   */
  async parse(description: string): Promise<NutritionEstimate> {
    const normalized = this.normalizeText(description);
    const recipe = this.parseRecipe(normalized);
    const estimate = this.calculateNutrition(recipe);
    return estimate;
  }

  private normalizeText(text: string): string {
    return text
      .toLowerCase()
      .replace(/½/g, ' 1/2')
      .replace(/¼/g, ' 1/4')
      .replace(/¾/g, ' 3/4')
      .replace(/[–—]/g, '-')
      .replace(/ and a half\b/g, ' 1/2')
      // One name, two foods
      .replace(/\b(rajma|dal|daal|chole|kadhi|sambar) (chawal|rice)\b/g, '$1 and $2')
      .replace(/(\d),(?=\d{3}\b)/g, '$1')
      // A full stop or comma ends a food, except the point in "1.5"
      .replace(/\.(?!\d)|[,;:?!\n]/g, ' , ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  private parseRecipe(text: string): ParsedRecipe {
    const ingredients: ParsedIngredient[] = [];
    const assumptions: string[] = [];
    const warnings: string[] = [];
    
    // Extract cooking method
    const cookingMethod = this.extractCookingMethod(text);
    
    // Split by common separators
    const parts = text
      .replace(SERVINGS, ' ')
      .replace(/\bat \d+(:\d+)? ?(am|pm)?\b/g, ' ')
      .split(/[,&+]| and | with | plus /)
      .flatMap((part) => this.splitAmounts(part.trim()));
    
    for (const part of parts) {
      const ingredient = this.parseIngredient(part.trim());
      if (ingredient) {
        ingredients.push(ingredient);
        if (ingredient.confidence < 0.6) {
          warnings.push(`Low confidence identifying "${ingredient.name}"`);
        }
      }
    }

    // Detect servings
    const servings = this.extractServings(text) ?? this.defaultServings;

    return {
      ingredients,
      cookingMethod,
      servings,
      assumptions,
      warnings,
    };
  }

  private extractCookingMethod(text: string): ParsedRecipe['cookingMethod'] {
    const methods = Object.keys(COOKING_FACTORS);
    for (const method of methods) {
      if (text.includes(method)) return method as ParsedRecipe['cookingMethod'];
    }
    // Check for common Indian cooking terms
    if (text.includes('tadka') || text.includes('tempered')) return 'tempered';
    if (text.includes('dum')) return 'pressure-cooked';
    if (text.includes('tandoor')) return 'grilled';
    if (text.includes('bhuna') || text.includes('roasted')) return 'roasted';
    return undefined;
  }

  private extractServings(text: string): number | null {
    const match = text.match(new RegExp(SERVINGS.source));
    return match ? parseInt(match[1] ?? match[2], 10) : null;
  }

  /** "2 roti 100g paneer" has no separator, so each leading amount starts a new food. */
  private splitAmounts(part: string): string[] {
    if (!/^\d/.test(part)) return [part];
    const starts = [...part.matchAll(new RegExp(AMOUNT.source, 'g'))].map((m) => m.index);
    return starts.map((start, i) => part.slice(start, starts[i + 1]).trim());
  }

  private parseIngredient(text: string): ParsedIngredient | null {
    let rest = text;
    for (const [word, value] of Object.entries(QUANTITY_WORDS)) {
      rest = rest.replace(new RegExp(`\\b${word}\\b`, 'g'), String(value));
    }
    // "a glass of lassi", "large katori dal": a measure on its own means one of it
    rest = rest.replace(
      /^(?:.*\b(?:an?|had|ate|in) )?((?:small |medium |large |big )?(?:katori|bowl|cup|glass|plate|handful|slice|piece|serving|portion)\b)/,
      '1 $1'
    );

    const amount = rest.match(AMOUNT);
    const low = amount ? toNumber(amount[1]) : 1;
    const quantity = amount?.[2] ? (low + toNumber(amount[2])) / 2 : low;
    const unit = amount?.[4] ? MEASURES[amount[4]] : '';
    if (amount) rest = rest.replace(amount[0], ' ');

    const size = (amount?.[3] ?? rest.match(/\b(small|medium|large|big)\b/)?.[1])?.replace('big', 'large');
    const name = rest
      .replace(FILLER, ' ')
      .replace(/\b(small|medium|large|big)\b/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!name) return null;

    const matchedFood = this.findFood(name);
    const grams = matchedFood
      ? this.gramsOf(matchedFood, amount ? quantity : null, unit, size)
      : quantity * (UNIT_TO_GRAMS[unit] ?? UNIT_TO_GRAMS[name] ?? 100);

    const shown = matchedFood ? plainName(matchedFood) : name;
    const count = String(Math.round(quantity * 100) / 100);
    const weighed = unit === 'g' || unit === 'kg' || unit === 'ml' || unit === 'l';
    const label = weighed
      ? `${count} ${unit} ${shown}`
      : `${unit ? `${count} ${unit} ` : amount ? `${count} × ` : ''}${shown} (${Math.round(grams)} g)`;

    return { name, label, quantity, unit, grams, confidence: matchedFood ? 0.85 : 0.4, matchedFood };
  }

  /** Grams eaten, from the food's own household servings where it has them. No amount means one usual serving. */
  private gramsOf(food: FoodItem, amount: number | null, unit: string, size?: string): number {
    const quantity = amount ?? 1;
    if (unit === 'g' || unit === 'kg' || unit === 'ml' || unit === 'l') return quantity * UNIT_TO_GRAMS[unit];

    // Only "1 ..." variants: the labels that count several pieces disagree on whether grams are per piece
    const single = (label: RegExp) => food.servingVariants.find((v) => /^1 /.test(v.label) && label.test(v.label));
    const sized = size && single(new RegExp(`\\b${size}\\b.*${unit === 'piece' ? '' : unit}`));
    if (sized) return quantity * sized.grams;

    const piece = unit === 'piece' && single(/piece/);
    if (piece) return quantity * piece.grams;
    if (unit && unit !== 'serving' && unit !== 'piece') {
      const variant = single(new RegExp(`^1 ${unit}\\b`));
      return quantity * (variant?.grams ?? UNIT_TO_GRAMS[unit] ?? food.servingGrams);
    }

    // "10 almonds", "2 idli": the usual serving says how many pieces it holds
    if (amount !== null && unit !== 'serving') {
      const own = words(plainName(food));
      const each = [
        { label: food.servingLabel, grams: food.servingGrams },
        ...food.servingVariants.filter((v) => v.label.startsWith('~')),
      ].find((s) => {
        const noun = words(s.label).pop();
        return noun === 'piece' || noun === 'halve' || own.includes(noun);
      });
      if (each) {
        const [from, to] = each.label.match(/\d+/g)?.map(Number) ?? [1];
        return (quantity * each.grams) / (to ? (from + to) / 2 : from);
      }
    }
    return quantity * food.servingGrams;
  }

  private findFood(name: string): FoodItem | undefined {
    const { items, byId } = this.database;
    const asked = words(name);
    const plain = asked.length === 1 ? PLAIN_FOODS[asked[0]] : undefined;
    const exact = byId.get(plain ?? name.replace(/ /g, '-')) ?? byId.get(asked.join('-'))
      ?? items.find((f) => plainName(f).toLowerCase() === name);
    if (exact) return exact;

    // Every word asked for is in the dish's name, or the dish's whole name is in what was asked (longest wins)
    const inName = items.find((f) => containsAll(words(plainName(f)), asked));
    if (inName) return inName;
    const names = (f: FoodItem) => [words(plainName(f)), words(f.id)].filter((n) => containsAll(asked, n));
    const [longest] = items
      .map((food) => ({ food, size: Math.max(0, ...names(food).map((n) => n.length)) }))
      .filter((m) => m.size)
      .sort((a, b) => b.size - a.size);
    if (longest) return longest.food;

    // Other names for an ingredient
    for (const [canonical, aliases] of Object.entries(INGREDIENT_ALIASES)) {
      if (canonical !== name && aliases.some((a) => containsAll(asked, words(a)))) {
        const food = this.findFood(canonical);
        if (food) return food;
      }
    }
    const everyday = asked.length > 1 && asked.find((w) => PLAIN_FOODS[w]);
    if (everyday) return byId.get(PLAIN_FOODS[everyday]);
    return items.find((f) => containsAll(words(f.name), asked)) ??
      items.find((f) => f.tags?.some((t) => containsAll(words(t), asked)));
  }

  private calculateNutrition(recipe: ParsedRecipe): NutritionEstimate {
    const ingredientBreakdown = [];
    let totalKcal = 0, totalProtein = 0, totalCarbs = 0, totalFat = 0, totalFiber = 0;
    const allAssumptions: string[] = [...recipe.assumptions];
    const allWarnings: string[] = [...recipe.warnings];

    for (const ing of recipe.ingredients) {
      const nutrition = this.calculateIngredientNutrition(ing, recipe.cookingMethod);
      totalKcal += nutrition.kcal;
      totalProtein += nutrition.protein;
      totalCarbs += nutrition.carbs;
      totalFat += nutrition.fat;
      totalFiber += nutrition.fiber;

      ingredientBreakdown.push({
        ingredient: ing.label,
        quantity: `${ing.quantity} ${ing.unit}`.trim(),
        kcal: Math.round(nutrition.kcal),
        protein: Math.round(nutrition.protein * 10) / 10,
        carbs: Math.round(nutrition.carbs * 10) / 10,
        fat: Math.round(nutrition.fat * 10) / 10,
      });

      if (ing.confidence < 0.6) {
        allWarnings.push(`Low confidence for "${ing.name}" (${Math.round(ing.confidence * 100)}%)`);
      }
      if (!ing.matchedFood) {
        allAssumptions.push(`"${ing.name}" not found in database, used generic estimates`);
      }
    }

    // Apply cooking method factors
    if (recipe.cookingMethod) {
      const factor = COOKING_FACTORS[recipe.cookingMethod];
      if (factor) {
        totalFat *= factor.fatMultiplier;
        allAssumptions.push(`Applied ${recipe.cookingMethod} cooking factor: fat ×${factor.fatMultiplier}`);
      }
    }

    // Per serving
    const perServing = recipe.servings > 1;
    if (perServing) {
      const div = recipe.servings;
      totalKcal /= div;
      totalProtein /= div;
      totalCarbs /= div;
      totalFat /= div;
      totalFiber /= div;
      ingredientBreakdown.forEach(b => {
        b.kcal = Math.round(b.kcal / div);
        b.protein = Math.round(b.protein / div * 10) / 10;
        b.carbs = Math.round(b.carbs / div * 10) / 10;
        b.fat = Math.round(b.fat / div * 10) / 10;
      });
    }

    // Overall confidence
    const avgConfidence = recipe.ingredients.length > 0
      ? recipe.ingredients.reduce((sum, i) => sum + i.confidence, 0) / recipe.ingredients.length
      : 0.3;
    
    const confidencePenalty = recipe.warnings.length * 0.1 + recipe.assumptions.length * 0.05;
    const confidence = Math.max(0.1, Math.min(1, avgConfidence - confidencePenalty));

    const grams = recipe.ingredients.reduce((sum, i) => sum + i.grams, 0) / (perServing ? recipe.servings : 1);

    return {
      grams: Math.round(grams),
      kcal: Math.round(totalKcal),
      protein: Math.round(totalProtein * 10) / 10,
      carbs: Math.round(totalCarbs * 10) / 10,
      fat: Math.round(totalFat * 10) / 10,
      fiber: Math.round(totalFiber * 10) / 10,
      perServing,
      confidence: Math.round(confidence * 100) / 100,
      source: 'calculated',
      ingredientBreakdown,
      assumptions: allAssumptions,
      warnings: allWarnings,
    };
  }

  private calculateIngredientNutrition(
    ingredient: ParsedIngredient, 
    cookingMethod?: ParsedRecipe['cookingMethod']
  ): { kcal: number; protein: number; carbs: number; fat: number; fiber: number } {
    // Use matched food from database
    if (ingredient.matchedFood) {
      const food = ingredient.matchedFood;
      const ratio = ingredient.grams / 100;
      return {
        kcal: food.kcal * ratio,
        protein: food.protein * ratio,
        carbs: food.carbs * ratio,
        fat: food.fat * ratio,
        fiber: food.fiber * ratio,
      };
    }

    // Fallback: estimate from generic food data
    return this.estimateGenericNutrition(ingredient.name, ingredient.grams);
  }

  private estimateGenericNutrition(name: string, grams: number): { kcal: number; protein: number; carbs: number; fat: number; fiber: number } {
    const lower = name.toLowerCase();
    
    // Protein-rich foods
    if (lower.includes('chicken') || lower.includes('fish') || lower.includes('egg') || lower.includes('paneer')) {
      return this.scaleNutrition({ kcal: 150, protein: 22, carbs: 2, fat: 7, fiber: 0 }, grams);
    }
    if (lower.includes('dal') || lower.includes('lentil') || lower.includes('chana') || lower.includes('rajma') || lower.includes('chole')) {
      return this.scaleNutrition({ kcal: 120, protein: 7, carbs: 18, fat: 3, fiber: 5 }, grams);
    }
    if (lower.includes('rice') || lower.includes('roti') || lower.includes('wheat') || lower.includes('bread')) {
      return this.scaleNutrition({ kcal: 280, protein: 8, carbs: 55, fat: 3, fiber: 5 }, grams);
    }
    if (lower.includes('oil') || lower.includes('ghee') || lower.includes('butter') || lower.includes('fat')) {
      return this.scaleNutrition({ kcal: 900, protein: 0, carbs: 0, fat: 100, fiber: 0 }, grams);
    }
    if (lower.includes('vegetable') || lower.includes('sabzi') || lower.includes('spinach') || lower.includes('cauliflower') || lower.includes('potato')) {
      return this.scaleNutrition({ kcal: 100, protein: 2, carbs: 15, fat: 3, fiber: 3 }, grams);
    }
    if (lower.includes('milk') || lower.includes('yogurt') || lower.includes('dahi') || lower.includes('lassi')) {
      return this.scaleNutrition({ kcal: 60, protein: 3, carbs: 5, fat: 3, fiber: 0 }, grams);
    }
    if (lower.includes('nut') || lower.includes('almond') || lower.includes('cashew') || lower.includes('peanut')) {
      return this.scaleNutrition({ kcal: 550, protein: 18, carbs: 20, fat: 48, fiber: 10 }, grams);
    }
    if (lower.includes('fruit') || lower.includes('apple') || lower.includes('banana') || lower.includes('mango')) {
      return this.scaleNutrition({ kcal: 70, protein: 1, carbs: 17, fat: 0.3, fiber: 2 }, grams);
    }
    
    // Default: assume mixed vegetable dish
    return this.scaleNutrition({ kcal: 130, protein: 4, carbs: 18, fat: 5, fiber: 3 }, grams);
  }

  private scaleNutrition(base: { kcal: number; protein: number; carbs: number; fat: number; fiber: number }, grams: number): { kcal: number; protein: number; carbs: number; fat: number; fiber: number } {
    const ratio = grams / 100;
    return {
      kcal: base.kcal * ratio,
      protein: base.protein * ratio,
      carbs: base.carbs * ratio,
      fat: base.fat * ratio,
      fiber: base.fiber * ratio,
    };
  }
}

// ============================================================================
// CONVENIENCE FUNCTION
// ============================================================================

export async function estimateNutrition(
  description: string,
  database: FoodDatabaseType,
  userDiet?: 'veg' | 'egg' | 'nonveg' | 'vegan'
): Promise<NutritionEstimate> {
  const parser = new NutritionParser({ database, userDiet });
  return parser.parse(description);
}