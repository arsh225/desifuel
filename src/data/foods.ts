import { FoodItem, ServingVariant } from '../types';
import {
  katori, largeKatori, chammach, chaiChammach, roti, piece, cup, glass, plate,
  handful, slice, stick, can, tumbler, coconut, tbsp, tsp, medium, small, large, per100g, per30g,
  defaultServing,
} from './food-helpers';

// ============================================================================
// EXPORTS (Data is loaded from JSON at runtime via useFoodDatabase hook)
// ============================================================================

export const FOOD_CATEGORIES: string[] = [
  'Breads & Grains',
  'Rice & Biryani',
  'Dals & Legumes',
  'Sabzi & Curries',
  'South Indian',
  'Breakfast & Snacks',
  'Street Food',
  'Sweets',
  'Dairy & Drinks',
  'Fruits',
  'Nuts & Seeds',
  'Non-Veg',
  'Fats & Condiments',
];

export const findFood = (id: string): FoodItem | undefined => {
  // This is a stub - actual implementation uses useFoodDatabase hook
  return undefined;
};

export const findFoodsByCategory = (category: string): FoodItem[] => [];
export const findFoodsByDiet = (diet: FoodItem['diet']): FoodItem[] => [];

export const searchFoods = (query: string): FoodItem[] => [];

export const FOOD_STATS = {
  total: 0,
  byCategory: {} as Record<string, number>,
  byDiet: {
    veg: 0,
    vegan: 0,
    egg: 0,
    nonveg: 0,
  },
  withSource: 0,
  withTags: 0,
  withRegions: 0,
  withMultipleServings: 0,
};

// Export helpers for use in other modules
export {
  katori, largeKatori, chammach, chaiChammach, roti, piece, cup, glass, plate,
  handful, slice, stick, can, tumbler, coconut, tbsp, tsp, medium, small, large, per100g, per30g,
  defaultServing,
};