import type { Product, RawMaterial } from '../types/marketplace.ts';

export interface ProducibleCapacity {
  hasRecipe: boolean;
  maxUnits: number;
  limitingMaterial: RawMaterial | null;
}

export function calculateProducibleCapacity(
  product: Pick<Product, 'recipe'>,
  rawMaterials: RawMaterial[]
): ProducibleCapacity {
  const recipe = product.recipe;
  if (!recipe || recipe.length === 0) {
    return { hasRecipe: false, maxUnits: Infinity, limitingMaterial: null };
  }

  let minUnits = Infinity;
  let limitingMaterial: RawMaterial | null = null;

  for (const ing of recipe) {
    if (ing.quantityPerUnit <= 0) continue;
    const mat = rawMaterials.find((m) => m.id === ing.materialId);
    const available = mat ? mat.quantity : 0;
    const possible = Math.floor((available + 1e-9) / ing.quantityPerUnit);
    if (possible < minUnits) {
      minUnits = possible;
      limitingMaterial = mat || null;
    }
  }

  return {
    hasRecipe: true,
    maxUnits: minUnits === Infinity ? 0 : minUnits,
    limitingMaterial,
  };
}
