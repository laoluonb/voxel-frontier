import { BLOCK } from './voxel.js';

export const MAX_MATERIAL_STACK = 9999;
export const MAX_BUILDING_BLOCKS = 99;

export const MATERIALS = Object.freeze({
  log: '原木',
  stone: '石料',
  iron_ore: '铁矿石',
  crystal_ore: '晶矿',
});

export const CRAFT_ITEM_NAMES = Object.freeze({
  ...MATERIALS,
  blocks: '木板',
  repairKits: '修补工具',
  medkits: '医疗晶',
  ammoReserve: '晶弹',
});

const MINING_DROPS = new Map([
  [BLOCK.LOG, 'log'],
  [BLOCK.STONE, 'stone'],
  [BLOCK.COBBLESTONE, 'stone'],
  [BLOCK.IRON_ORE, 'iron_ore'],
  [BLOCK.EMERALD_ORE, 'crystal_ore'],
]);

export const RECIPES = Object.freeze([
  { id: 'planks', name: CRAFT_ITEM_NAMES.blocks, ingredients: [{ id: 'log', count: 1 }], output: { id: 'blocks', count: 4 } },
  { id: 'repair_kit', name: CRAFT_ITEM_NAMES.repairKits, ingredients: [{ id: 'blocks', count: 1 }, { id: 'stone', count: 2 }], output: { id: 'repairKits', count: 1 } },
  { id: 'medkit', name: CRAFT_ITEM_NAMES.medkits, ingredients: [{ id: 'crystal_ore', count: 1 }, { id: 'stone', count: 1 }], output: { id: 'medkits', count: 1 } },
  { id: 'crystal_round', name: CRAFT_ITEM_NAMES.ammoReserve, ingredients: [{ id: 'iron_ore', count: 1 }, { id: 'crystal_ore', count: 1 }], output: { id: 'ammoReserve', count: 12 } },
]);

function asCount(value) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(0, Math.floor(number)) : 0;
}

export function createMaterials(saved) {
  return Object.fromEntries(Object.keys(MATERIALS).map((id) => [id, Math.min(MAX_MATERIAL_STACK, asCount(saved?.[id]))]));
}

export function getMiningDrop(blockId) {
  const id = MINING_DROPS.get(blockId);
  return id ? { id, count: 1 } : null;
}

export function getItemCount(run, id) {
  if (!Object.hasOwn(CRAFT_ITEM_NAMES, id)) return 0;
  return asCount(Object.hasOwn(MATERIALS, id) ? run?.materials?.[id] : run?.[id]);
}

export function addMaterial(run, id, count = 1) {
  if (!run || !Object.hasOwn(MATERIALS, id)) return 0;
  run.materials ||= createMaterials();
  const current = Math.min(MAX_MATERIAL_STACK, getItemCount(run, id));
  const added = Math.min(MAX_MATERIAL_STACK - current, asCount(count));
  run.materials[id] = current + added;
  return added;
}

function checkRecipe(run, recipe) {
  if (!run || run.status !== 'active' || !recipe) return '当前不能合成';
  const missing = recipe.ingredients.find(({ id, count }) => getItemCount(run, id) < count);
  if (missing) return `${CRAFT_ITEM_NAMES[missing.id]}不足`;
  const limit = recipe.output.id === 'blocks' ? MAX_BUILDING_BLOCKS : MAX_MATERIAL_STACK;
  if (getItemCount(run, recipe.output.id) + recipe.output.count > limit) return `${recipe.name}空间不足`;
  return null;
}

export function canCraft(run, id) {
  return checkRecipe(run, RECIPES.find((recipe) => recipe.id === id)) === null;
}

export function craftItem(run, id) {
  const recipe = RECIPES.find((entry) => entry.id === id);
  const reason = checkRecipe(run, recipe);
  if (reason) return { ok: false, reason };
  for (const ingredient of recipe.ingredients) {
    const inventory = Object.hasOwn(MATERIALS, ingredient.id) ? run.materials : run;
    inventory[ingredient.id] = getItemCount(run, ingredient.id) - ingredient.count;
  }
  run[recipe.output.id] = getItemCount(run, recipe.output.id) + recipe.output.count;
  return { ok: true, recipe };
}
