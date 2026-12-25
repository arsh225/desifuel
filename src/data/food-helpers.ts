import { ServingVariant } from '../types';

// ============================================================================
// HELPER: Create standard Indian serving variants
// ============================================================================

export const katori = (g: number): ServingVariant => ({ label: '1 katori', grams: g, commonName: 'small bowl' });
export const largeKatori = (g: number): ServingVariant => ({ label: '1 large katori', grams: g, commonName: 'large bowl' });
export const chammach = (g: number): ServingVariant => ({ label: '1 chammach', grams: g, commonName: 'tablespoon' });
export const chaiChammach = (g: number): ServingVariant => ({ label: '1 chai chammach', grams: g, commonName: 'teaspoon' });
export const roti = (g: number): ServingVariant => ({ label: '1 roti', grams: g, commonName: '1 piece' });
export const piece = (g: number, label = '1 piece'): ServingVariant => ({ label, grams: g, commonName: 'piece' });
export const cup = (g: number): ServingVariant => ({ label: '1 cup', grams: g, commonName: 'cup' });
export const glass = (g: number): ServingVariant => ({ label: '1 glass', grams: g, commonName: 'glass' });
export const plate = (g: number): ServingVariant => ({ label: '1 plate', grams: g, commonName: 'plate' });
export const handful = (g: number): ServingVariant => ({ label: '1 handful', grams: g, commonName: 'handful' });
export const slice = (g: number): ServingVariant => ({ label: '1 slice', grams: g, commonName: 'slice' });
export const stick = (g: number): ServingVariant => ({ label: '1 stick', grams: g, commonName: 'stick' });
export const can = (g: number): ServingVariant => ({ label: '1 can', grams: g, commonName: 'can' });
export const tumbler = (g: number, label = '1 tumbler'): ServingVariant => ({ label, grams: g, commonName: 'tumbler' });
export const coconut = (g: number, label = '1 tender coconut'): ServingVariant => ({ label, grams: g, commonName: 'tender coconut' });
export const tbsp = (g: number): ServingVariant => ({ label: '1 tbsp', grams: g, commonName: 'tablespoon' });
export const tsp = (g: number): ServingVariant => ({ label: '1 tsp', grams: g, commonName: 'teaspoon' });
export const medium = (g: number): ServingVariant => ({ label: '1 medium', grams: g, commonName: 'medium' });
export const small = (g: number): ServingVariant => ({ label: '1 small', grams: g, commonName: 'small' });
export const large = (g: number): ServingVariant => ({ label: '1 large', grams: g, commonName: 'large' });
export const per100g = (): ServingVariant => ({ label: '100 g', grams: 100, commonName: '100 grams' });
export const per30g = (): ServingVariant => ({ label: '30 g', grams: 30, commonName: 'small portion' });

// Multi-serving helpers - use array literals directly instead
// export const servings = <T extends ServingVariant>(variants: T[]): T[] => variants;

// Default serving getter (first variant)
export const defaultServing = (variants: ServingVariant[]): { label: string; grams: number } => {
  const v = variants[0] || { label: '100 g', grams: 100 };
  return { label: v.label, grams: v.grams };
};