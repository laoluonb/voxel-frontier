import { BLOCK, BLOCKS } from './world.js';

export const ITEMS = {};

for (const [id, definition] of Object.entries(BLOCKS)) {
  if ([BLOCK.AIR, BLOCK.WATER, BLOCK.BEDROCK].includes(Number(id)) || definition.item === false) continue;
  ITEMS[definition.key] = {
    id: definition.key,
    name: definition.name,
    type: 'block',
    blockId: Number(id),
    color: definition.color,
    maxStack: 64,
  };
}

Object.assign(ITEMS, {
  stick: { id: 'stick', name: '木棍', type: 'material', color: '#9a7046', maxStack: 64 },
  coal: { id: 'coal', name: '煤炭', type: 'material', fuel: 40, color: '#303537', maxStack: 64 },
  charcoal: { id: 'charcoal', name: '木炭', type: 'material', fuel: 30, color: '#41403b', maxStack: 64 },
  emerald: { id: 'emerald', name: '绿宝石', type: 'material', color: '#35d071', maxStack: 64 },
  wheat: { id: 'wheat', name: '小麦', type: 'material', color: '#d2b84f', maxStack: 64 },
  potato: { id: 'potato', name: '马铃薯', type: 'food', hunger: 1, saturation: 0.2, color: '#b8945c', maxStack: 64 },
  baked_potato: { id: 'baked_potato', name: '烤马铃薯', type: 'food', hunger: 5, saturation: 6, color: '#c98f4f', maxStack: 64 },
  bread: { id: 'bread', name: '面包', type: 'food', hunger: 6, saturation: 7, color: '#c99349', maxStack: 64 },
  rotten_flesh: { id: 'rotten_flesh', name: '腐肉', type: 'food', hunger: 4, saturation: 0.5, color: '#8c5946', maxStack: 64 },
  raw_mutton: { id: 'raw_mutton', name: '生羊肉', type: 'food', hunger: 3, saturation: 2, color: '#c46d62', maxStack: 64 },
  cooked_mutton: { id: 'cooked_mutton', name: '熟羊肉', type: 'food', hunger: 8, saturation: 12, color: '#8b563b', maxStack: 64 },
  raw_chicken: { id: 'raw_chicken', name: '生鸡肉', type: 'food', hunger: 2, saturation: 1, color: '#d8a58e', maxStack: 64 },
  cooked_chicken: { id: 'cooked_chicken', name: '熟鸡肉', type: 'food', hunger: 6, saturation: 7, color: '#a96f3f', maxStack: 64 },
  raw_beef: { id: 'raw_beef', name: '生牛肉', type: 'food', hunger: 3, saturation: 2, color: '#b85f58', maxStack: 64 },
  cooked_beef: { id: 'cooked_beef', name: '牛排', type: 'food', hunger: 8, saturation: 12, color: '#7f4b32', maxStack: 64 },
  raw_fish: { id: 'raw_fish', name: '生鱼', type: 'food', hunger: 2, saturation: 0.2, color: '#8fb7b0', maxStack: 64 },
  cooked_fish: { id: 'cooked_fish', name: '烤鱼', type: 'food', hunger: 5, saturation: 6, color: '#c08a4d', maxStack: 64 },
  leather: { id: 'leather', name: '皮革', type: 'material', color: '#9a633d', maxStack: 64 },
  book: { id: 'book', name: '书', type: 'material', color: '#b88b58', maxStack: 64 },
  miner_log: { id: 'miner_log', name: '矿工日志', type: 'material', color: '#d2a45f', maxStack: 1 },
  enchanted_book: { id: 'enchanted_book', name: '附魔书', type: 'material', color: '#8d5bb5', maxStack: 1 },
  boat: { id: 'boat', name: '木船', type: 'material', color: '#9a7046', maxStack: 1 },
  minecart: { id: 'minecart', name: '矿车', type: 'minecart', color: '#7d878a', maxStack: 1 },
  wool: { id: 'wool', name: '羊毛', type: 'material', color: '#e6e2d5', maxStack: 64 },
  string: { id: 'string', name: '线', type: 'material', color: '#d8d6ca', maxStack: 64 },
  feather: { id: 'feather', name: '羽毛', type: 'material', color: '#e8e8df', maxStack: 64 },
  bone: { id: 'bone', name: '骨头', type: 'material', color: '#e6e1cc', maxStack: 64 },
  bone_meal: { id: 'bone_meal', name: '骨粉', type: 'material', color: '#d8d3b8', maxStack: 64 },
  flint: { id: 'flint', name: '燧石', type: 'material', color: '#50575a', maxStack: 64 },
  arrow: { id: 'arrow', name: '箭', type: 'material', color: '#bda77d', maxStack: 64 },
  bowl: { id: 'bowl', name: '碗', type: 'material', color: '#b98955', maxStack: 16 },
  mushroom_stew: { id: 'mushroom_stew', name: '蘑菇汤', type: 'food', hunger: 6, saturation: 7, color: '#a47b54', maxStack: 16, returnItem: 'bowl' },
  sugar: { id: 'sugar', name: '糖', type: 'material', color: '#e8e5d8', maxStack: 64 },
  paper: { id: 'paper', name: '纸', type: 'material', color: '#d8d5c5', maxStack: 64 },
  cookie: { id: 'cookie', name: '曲奇', type: 'food', hunger: 2, saturation: 0.5, color: '#9b6b3f', maxStack: 64 },
  map: { id: 'map', name: '探索地图', type: 'material', color: '#c8b783', maxStack: 1 },
  bucket: { id: 'bucket', name: '空桶', type: 'tool', color: '#aeb8bc', maxStack: 1 },
  water_bucket: { id: 'water_bucket', name: '水桶', type: 'tool', color: '#4b94ce', maxStack: 1 },
  crystal_ore: { id: 'crystal_ore', name: '晶矿', type: 'material', color: '#72e2dc', maxStack: 64 },
  crystal_round: { id: 'crystal_round', name: '晶石弹', type: 'material', color: '#79e4dc', maxStack: 64 },
  medkit: { id: 'medkit', name: '医疗晶', type: 'material', color: '#83d6bd', maxStack: 64 },
  relic_fragment: { id: 'relic_fragment', name: '遗迹碎片', type: 'material', color: '#c39af2', maxStack: 64 },
  crystal_pistol: { id: 'crystal_pistol', name: '晶石手炮', type: 'tool', color: '#79e4dc', maxStack: 1 },
  crystal_rifle: { id: 'crystal_rifle', name: '连发晶枪', type: 'tool', color: '#b392f0', maxStack: 1 },
  wheat_seeds: { id: 'wheat_seeds', name: '小麦种子', type: 'material', color: '#8f9f4a', maxStack: 64 },
  iron_ingot: { id: 'iron_ingot', name: '铁锭', type: 'material', color: '#c8d0d2', maxStack: 64 },
  diamond: { id: 'diamond', name: '钻石', type: 'material', color: '#54d7cf', maxStack: 64 },
  wooden_pickaxe: { id: 'wooden_pickaxe', name: '木镐', type: 'tool', tool: 'pickaxe', tier: 1, speed: 2.4, durability: 60, color: '#b68a55', maxStack: 1 },
  stone_pickaxe: { id: 'stone_pickaxe', name: '石镐', type: 'tool', tool: 'pickaxe', tier: 2, speed: 4.2, durability: 132, color: '#85898b', maxStack: 1 },
  iron_pickaxe: { id: 'iron_pickaxe', name: '铁镐', type: 'tool', tool: 'pickaxe', tier: 3, speed: 6.5, durability: 251, color: '#d1d9db', maxStack: 1 },
  diamond_pickaxe: { id: 'diamond_pickaxe', name: '钻石镐', type: 'tool', tool: 'pickaxe', tier: 4, speed: 9, durability: 1562, color: '#54d7cf', maxStack: 1 },
  wooden_sword: { id: 'wooden_sword', name: '木剑', type: 'tool', tool: 'sword', damage: 4, speed: 1.5, durability: 60, color: '#b68a55', maxStack: 1 },
  stone_sword: { id: 'stone_sword', name: '石剑', type: 'tool', tool: 'sword', damage: 6, speed: 1.5, durability: 132, color: '#85898b', maxStack: 1 },
  iron_sword: { id: 'iron_sword', name: '铁剑', type: 'tool', tool: 'sword', damage: 8, speed: 1.6, durability: 251, color: '#d1d9db', maxStack: 1 },
  ruin_blade: { id: 'ruin_blade', name: '遗迹长剑', type: 'tool', tool: 'sword', damage: 9, speed: 1.7, durability: 320, color: '#54d7cf', maxStack: 1 },
  diamond_sword: { id: 'diamond_sword', name: '钻石剑', type: 'tool', tool: 'sword', damage: 10, speed: 1.8, durability: 1562, color: '#54d7cf', maxStack: 1 },
  diamond_helmet: { id: 'diamond_helmet', name: '钻石头盔', type: 'armor', armorSlot: 0, armor: 3, durability: 364, color: '#54d7cf', maxStack: 1 },
  diamond_chestplate: { id: 'diamond_chestplate', name: '钻石胸甲', type: 'armor', armorSlot: 1, armor: 8, durability: 557, color: '#54d7cf', maxStack: 1 },
  diamond_leggings: { id: 'diamond_leggings', name: '钻石护腿', type: 'armor', armorSlot: 2, armor: 6, durability: 496, color: '#54d7cf', maxStack: 1 },
  diamond_boots: { id: 'diamond_boots', name: '钻石靴子', type: 'armor', armorSlot: 3, armor: 3, durability: 430, color: '#54d7cf', maxStack: 1 },
  bow: { id: 'bow', name: '弓', type: 'tool', tool: 'bow', damage: 6, durability: 385, color: '#9a7046', maxStack: 1 },
  shield: { id: 'shield', name: '盾牌', type: 'tool', tool: 'shield', durability: 336, color: '#9a7046', maxStack: 1 },
  shears: { id: 'shears', name: '剪刀', type: 'tool', tool: 'shears', durability: 238, color: '#c8d0d2', maxStack: 1 },
  fishing_rod: { id: 'fishing_rod', name: '鱼竿', type: 'tool', tool: 'fishing_rod', durability: 64, color: '#9a7046', maxStack: 1 },
  iron_helmet: { id: 'iron_helmet', name: '铁头盔', type: 'armor', armorSlot: 0, armor: 2, durability: 136, color: '#c8d0d2', maxStack: 1 },
  iron_chestplate: { id: 'iron_chestplate', name: '铁胸甲', type: 'armor', armorSlot: 1, armor: 6, durability: 241, color: '#c8d0d2', maxStack: 1 },
  iron_leggings: { id: 'iron_leggings', name: '铁护腿', type: 'armor', armorSlot: 2, armor: 5, durability: 226, color: '#c8d0d2', maxStack: 1 },
  iron_boots: { id: 'iron_boots', name: '铁靴子', type: 'armor', armorSlot: 3, armor: 2, durability: 197, color: '#c8d0d2', maxStack: 1 },
  wooden_axe: { id: 'wooden_axe', name: '木斧', type: 'tool', tool: 'axe', tier: 1, speed: 2.5, durability: 60, color: '#b68a55', maxStack: 1 },
  stone_axe: { id: 'stone_axe', name: '石斧', type: 'tool', tool: 'axe', tier: 2, speed: 4, durability: 132, color: '#85898b', maxStack: 1 },
  iron_axe: { id: 'iron_axe', name: '铁斧', type: 'tool', tool: 'axe', tier: 3, speed: 6, durability: 251, color: '#d1d9db', maxStack: 1 },
  wooden_shovel: { id: 'wooden_shovel', name: '木锹', type: 'tool', tool: 'shovel', tier: 1, speed: 2.5, durability: 60, color: '#b68a55', maxStack: 1 },
  stone_shovel: { id: 'stone_shovel', name: '石锹', type: 'tool', tool: 'shovel', tier: 2, speed: 4, durability: 132, color: '#85898b', maxStack: 1 },
  iron_shovel: { id: 'iron_shovel', name: '铁锹', type: 'tool', tool: 'shovel', tier: 3, speed: 6, durability: 251, color: '#d1d9db', maxStack: 1 },
  wooden_hoe: { id: 'wooden_hoe', name: '木锄', type: 'tool', tool: 'hoe', tier: 1, speed: 2.5, durability: 60, color: '#b68a55', maxStack: 1 },
  stone_hoe: { id: 'stone_hoe', name: '石锄', type: 'tool', tool: 'hoe', tier: 2, speed: 4, durability: 132, color: '#85898b', maxStack: 1 },
  iron_hoe: { id: 'iron_hoe', name: '铁锄', type: 'tool', tool: 'hoe', tier: 3, speed: 6, durability: 251, color: '#d1d9db', maxStack: 1 },
});

Object.assign(ITEMS.log, { fuel: 15 });
Object.assign(ITEMS.planks, { fuel: 10 });

export const ENCHANTMENTS = Object.freeze({
  efficiency: { name: '效率', maxLevel: 3 },
  unbreaking: { name: '耐久', maxLevel: 3 },
  protection: { name: '保护', maxLevel: 3 },
});

export function normalizeEnchantments(data) {
  const enchantments = {};
  for (const [id, definition] of Object.entries(ENCHANTMENTS)) {
    const level = Number(data?.[id]);
    if (Number.isInteger(level) && level > 0) enchantments[id] = Math.min(definition.maxLevel, level);
  }
  return enchantments;
}

export function enchantmentField(data) {
  const enchantments = normalizeEnchantments(data);
  return Object.keys(enchantments).length ? { enchantments } : {};
}

export function getEnchantLevel(stack, id) {
  return Number(stack?.enchantments?.[id]) || 0;
}

export function canEnchantStack(stack, id) {
  if (!stack || !ITEMS[stack.id]?.durability || !ENCHANTMENTS[id]) return false;
  if (id === 'protection') return ITEMS[stack.id].type === 'armor';
  if (id === 'efficiency') return ['pickaxe', 'axe', 'shovel', 'hoe'].includes(ITEMS[stack.id].tool);
  return true;
}

export function getEnchantCost(id, currentLevel) {
  const costs = id === 'unbreaking' ? [0, 2, 4, 7] : [0, 3, 5, 8];
  return costs[Math.max(0, Math.min(3, currentLevel))] || 0;
}

export function enchantStack(stack, id) {
  if (!canEnchantStack(stack, id)) return false;
  const current = getEnchantLevel(stack, id);
  if (current >= ENCHANTMENTS[id].maxLevel) return false;
  stack.enchantments = normalizeEnchantments({ ...stack.enchantments, [id]: current + 1 });
  return true;
}

export function getEnchantBookUpgrade(stack, book) {
  if (book?.id !== 'enchanted_book') return null;
  for (const [id, level] of Object.entries(normalizeEnchantments(book.enchantments))) {
    if (!canEnchantStack(stack, id) || getEnchantLevel(stack, id) >= level) continue;
    return { id, level };
  }
  return null;
}

export function applyEnchantBook(stack, book) {
  const upgrade = getEnchantBookUpgrade(stack, book);
  if (!upgrade) return null;
  stack.enchantments = normalizeEnchantments({ ...stack.enchantments, [upgrade.id]: upgrade.level });
  return upgrade;
}

export const RECIPES = [
  { id: 'planks', name: '橡木木板', size: 1, shapeless: true, ingredients: [{ id: 'log', count: 1 }], result: { id: 'planks', count: 4 } },
  { id: 'birch_planks', name: '白桦木板', size: 1, shapeless: true, ingredients: [{ id: 'birch_log', count: 1 }], result: { id: 'birch_planks', count: 4 } },
  { id: 'stick', name: '木棍', size: 2, pattern: ['P', 'P'], key: { P: 'planks' }, result: { id: 'stick', count: 4 } },
  { id: 'bread', name: '面包', size: 3, pattern: ['WWW'], key: { W: 'wheat' }, result: { id: 'bread', count: 1 } },
  { id: 'crafting_table', name: '工作台', size: 2, pattern: ['PP', 'PP'], key: { P: 'planks' }, result: { id: 'crafting_table', count: 1 } },
  { id: 'stone_bricks', name: '石砖', size: 2, pattern: ['SS', 'SS'], key: { S: 'stone' }, result: { id: 'stone_bricks', count: 4 } },
  { id: 'sandstone', name: '砂岩', size: 2, pattern: ['SS', 'SS'], key: { S: 'sand' }, result: { id: 'sandstone', count: 4 } },
  { id: 'torch', name: '火把', size: 2, pattern: ['C', 'S'], key: { C: 'coal', S: 'stick' }, result: { id: 'torch', count: 4 } },
  { id: 'charcoal_torch', name: '木炭火把', size: 2, pattern: ['C', 'S'], key: { C: 'charcoal', S: 'stick' }, result: { id: 'torch', count: 4 } },
  { id: 'wooden_pickaxe', name: '木镐', size: 3, pattern: ['PPP', ' S ', ' S '], key: { P: 'planks', S: 'stick' }, result: { id: 'wooden_pickaxe', count: 1 } },
  { id: 'stone_pickaxe', name: '石镐', size: 3, pattern: ['CCC', ' S ', ' S '], key: { C: 'cobblestone', S: 'stick' }, result: { id: 'stone_pickaxe', count: 1 } },
  { id: 'iron_pickaxe', name: '铁镐', size: 3, pattern: ['III', ' S ', ' S '], key: { I: 'iron_ingot', S: 'stick' }, result: { id: 'iron_pickaxe', count: 1 } },
  { id: 'diamond_pickaxe', name: '钻石镐', size: 3, pattern: ['DDD', ' S ', ' S '], key: { D: 'diamond', S: 'stick' }, result: { id: 'diamond_pickaxe', count: 1 } },
  { id: 'wooden_sword', name: '木剑', size: 3, pattern: ['P', 'P', 'S'], key: { P: 'planks', S: 'stick' }, result: { id: 'wooden_sword', count: 1 } },
  { id: 'stone_sword', name: '石剑', size: 3, pattern: ['C', 'C', 'S'], key: { C: 'cobblestone', S: 'stick' }, result: { id: 'stone_sword', count: 1 } },
  { id: 'iron_sword', name: '铁剑', size: 3, pattern: ['I', 'I', 'S'], key: { I: 'iron_ingot', S: 'stick' }, result: { id: 'iron_sword', count: 1 } },
  { id: 'diamond_sword', name: '钻石剑', size: 3, pattern: ['D', 'D', 'S'], key: { D: 'diamond', S: 'stick' }, result: { id: 'diamond_sword', count: 1 } },
  { id: 'bow', name: '弓', size: 3, pattern: [' ST', 'S T', ' ST'], key: { S: 'stick', T: 'string' }, result: { id: 'bow', count: 1 } },
  { id: 'arrow', name: '箭', size: 3, shapeless: true, ingredients: [{ id: 'stick', count: 1 }, { id: 'flint', count: 1 }, { id: 'feather', count: 1 }], result: { id: 'arrow', count: 4 } },
  { id: 'bone_meal', name: '骨粉', size: 1, shapeless: true, ingredients: [{ id: 'bone', count: 1 }], result: { id: 'bone_meal', count: 3 } },
  { id: 'shield', name: '盾牌', size: 3, pattern: ['PIP', 'III', ' I '], key: { P: 'planks', I: 'iron_ingot' }, result: { id: 'shield', count: 1 } },
  { id: 'shears', name: '剪刀', size: 2, pattern: ['I ', ' I'], key: { I: 'iron_ingot' }, result: { id: 'shears', count: 1 } },
  { id: 'bowl', name: '碗', size: 3, pattern: ['P P', ' P '], key: { P: 'planks' }, result: { id: 'bowl', count: 1 } },
  { id: 'mushroom_stew', name: '蘑菇汤', size: 3, shapeless: true, ingredients: [{ id: 'bowl', count: 1 }, { id: 'brown_mushroom', count: 1 }, { id: 'red_mushroom', count: 1 }], result: { id: 'mushroom_stew', count: 1 } },
  { id: 'sugar', name: '糖', size: 1, shapeless: true, ingredients: [{ id: 'sugarcane', count: 1 }], result: { id: 'sugar', count: 1 } },
  { id: 'paper', name: '纸', size: 3, pattern: ['SSS'], key: { S: 'sugar' }, result: { id: 'paper', count: 3 } },
  { id: 'book', name: '书', size: 2, shapeless: true, ingredients: [{ id: 'paper', count: 3 }, { id: 'leather', count: 1 }], result: { id: 'book', count: 1 } },
  { id: 'cookie', name: '曲奇', size: 3, shapeless: true, ingredients: [{ id: 'wheat', count: 3 }, { id: 'sugar', count: 2 }], result: { id: 'cookie', count: 8 } },
  { id: 'map', name: '探索地图', size: 3, pattern: ['PPP', 'PCP', 'PPP'], key: { P: 'paper', C: 'charcoal' }, result: { id: 'map', count: 1 } },
  { id: 'boat', name: '木船', size: 3, pattern: ['P P', 'PPP'], key: { P: 'planks' }, result: { id: 'boat', count: 1 } },
  { id: 'fishing_rod', name: '鱼竿', size: 3, pattern: [' S', 'ST', 'T '], key: { S: 'stick', T: 'string' }, result: { id: 'fishing_rod', count: 1 } },
  { id: 'trapdoor', name: '橡木活板门', size: 3, pattern: ['PPP', 'PPP'], key: { P: 'planks' }, result: { id: 'trapdoor', count: 2 } },
  { id: 'cobblestone_stairs', name: '圆石楼梯', size: 3, pattern: ['C  ', 'CC ', 'CCC'], key: { C: 'cobblestone' }, result: { id: 'cobblestone_stairs', count: 4 } },
  { id: 'cobblestone_slab', name: '圆石半砖', size: 3, pattern: ['CCC'], key: { C: 'cobblestone' }, result: { id: 'cobblestone_slab', count: 6 } },
  { id: 'stone_stairs', name: '石头楼梯', size: 3, pattern: ['C  ', 'CC ', 'CCC'], key: { C: 'stone' }, result: { id: 'stone_stairs', count: 4 } },
  { id: 'stone_slab', name: '石头半砖', size: 3, pattern: ['CCC'], key: { C: 'stone' }, result: { id: 'stone_slab', count: 6 } },
  { id: 'stone_brick_stairs', name: '石砖楼梯', size: 3, pattern: ['C  ', 'CC ', 'CCC'], key: { C: 'stone_bricks' }, result: { id: 'stone_brick_stairs', count: 4 } },
  { id: 'stone_brick_slab', name: '石砖半砖', size: 3, pattern: ['CCC'], key: { C: 'stone_bricks' }, result: { id: 'stone_brick_slab', count: 6 } },
  { id: 'sandstone_stairs', name: '砂岩楼梯', size: 3, pattern: ['C  ', 'CC ', 'CCC'], key: { C: 'sandstone' }, result: { id: 'sandstone_stairs', count: 4 } },
  { id: 'sandstone_slab', name: '砂岩半砖', size: 3, pattern: ['CCC'], key: { C: 'sandstone' }, result: { id: 'sandstone_slab', count: 6 } },
  { id: 'wooden_axe', name: '木斧', size: 3, pattern: ['PP', 'PS', ' S'], key: { P: 'planks', S: 'stick' }, result: { id: 'wooden_axe', count: 1 } },
  { id: 'stone_axe', name: '石斧', size: 3, pattern: ['CC', 'CS', ' S'], key: { C: 'cobblestone', S: 'stick' }, result: { id: 'stone_axe', count: 1 } },
  { id: 'iron_axe', name: '铁斧', size: 3, pattern: ['II', 'IS', ' S'], key: { I: 'iron_ingot', S: 'stick' }, result: { id: 'iron_axe', count: 1 } },
  { id: 'wooden_shovel', name: '木锹', size: 3, pattern: ['P', 'S', 'S'], key: { P: 'planks', S: 'stick' }, result: { id: 'wooden_shovel', count: 1 } },
  { id: 'stone_shovel', name: '石锹', size: 3, pattern: ['C', 'S', 'S'], key: { C: 'cobblestone', S: 'stick' }, result: { id: 'stone_shovel', count: 1 } },
  { id: 'iron_shovel', name: '铁锹', size: 3, pattern: ['I', 'S', 'S'], key: { I: 'iron_ingot', S: 'stick' }, result: { id: 'iron_shovel', count: 1 } },
  { id: 'wooden_hoe', name: '木锄', size: 3, pattern: ['PP', ' S', ' S'], key: { P: 'planks', S: 'stick' }, result: { id: 'wooden_hoe', count: 1 } },
  { id: 'stone_hoe', name: '石锄', size: 3, pattern: ['CC', ' S', ' S'], key: { C: 'cobblestone', S: 'stick' }, result: { id: 'stone_hoe', count: 1 } },
  { id: 'iron_hoe', name: '铁锄', size: 3, pattern: ['II', ' S', ' S'], key: { I: 'iron_ingot', S: 'stick' }, result: { id: 'iron_hoe', count: 1 } },
  { id: 'furnace', name: '熔炉', size: 3, pattern: ['CCC', 'C C', 'CCC'], key: { C: 'cobblestone' }, result: { id: 'furnace', count: 1 } },
  { id: 'chest', name: '箱子', size: 3, pattern: ['PPP', 'P P', 'PPP'], key: { P: 'planks' }, result: { id: 'chest', count: 1 } },
  { id: 'hopper', name: '漏斗', size: 3, pattern: ['III', 'ICI', '   '], key: { I: 'iron_ingot', C: 'chest' }, result: { id: 'hopper', count: 1 } },
  { id: 'rail', name: '铁轨', size: 3, pattern: ['I I', 'ISI', 'I I'], key: { I: 'iron_ingot', S: 'stick' }, result: { id: 'rail', count: 6 } },
  { id: 'minecart', name: '矿车', size: 3, pattern: ['I I', 'III', '   '], key: { I: 'iron_ingot' }, result: { id: 'minecart', count: 1 } },
  { id: 'bed', name: '简易床', size: 3, pattern: ['PPP', 'SSS'], key: { P: 'planks', S: 'stick' }, result: { id: 'bed', count: 1 } },
  { id: 'wool_bed', name: '羊毛床', size: 3, pattern: ['WWW', 'PPP'], key: { W: 'wool', P: 'planks' }, result: { id: 'bed', count: 1 } },
  { id: 'fence', name: '橡木栅栏', size: 3, pattern: ['PSP', 'PSP'], key: { P: 'planks', S: 'stick' }, result: { id: 'fence', count: 3 } },
  { id: 'fence_gate', name: '橡木栅栏门', size: 3, pattern: ['SPS', 'SPS'], key: { P: 'planks', S: 'stick' }, result: { id: 'fence_gate', count: 1 } },
  { id: 'stairs', name: '橡木楼梯', size: 3, pattern: ['P  ', 'PP ', 'PPP'], key: { P: 'planks' }, result: { id: 'stairs', count: 4 } },
  { id: 'slab', name: '橡木半砖', size: 3, pattern: ['PPP'], key: { P: 'planks' }, result: { id: 'slab', count: 6 } },
  { id: 'door', name: '橡木门', size: 3, pattern: ['PP', 'PP', 'PP'], key: { P: 'planks' }, result: { id: 'door', count: 1 } },
  { id: 'ladder', name: '梯子', size: 3, pattern: ['S S', 'SSS', 'S S'], key: { S: 'stick' }, result: { id: 'ladder', count: 3 } },
  { id: 'bucket', name: '空桶', size: 3, pattern: ['I I', ' I '], key: { I: 'iron_ingot' }, result: { id: 'bucket', count: 1 } },
  { id: 'anvil', name: '铁砧', size: 3, pattern: ['III', 'ISI', 'III'], key: { I: 'iron_ingot', S: 'stone_bricks' }, result: { id: 'anvil', count: 1 } },
  { id: 'enchanting_table', name: '附魔台', size: 3, pattern: ['SDS', 'SBS', 'SSS'], key: { S: 'stone_bricks', D: 'diamond', B: 'book' }, result: { id: 'enchanting_table', count: 1 } },
  { id: 'iron_helmet', name: '铁头盔', size: 3, pattern: ['III', 'I I'], key: { I: 'iron_ingot' }, result: { id: 'iron_helmet', count: 1 } },
  { id: 'iron_chestplate', name: '铁胸甲', size: 3, pattern: ['I I', 'III', 'III'], key: { I: 'iron_ingot' }, result: { id: 'iron_chestplate', count: 1 } },
  { id: 'iron_leggings', name: '铁护腿', size: 3, pattern: ['III', 'I I', 'I I'], key: { I: 'iron_ingot' }, result: { id: 'iron_leggings', count: 1 } },
  { id: 'iron_boots', name: '铁靴子', size: 3, pattern: ['I I', 'I I'], key: { I: 'iron_ingot' }, result: { id: 'iron_boots', count: 1 } },
  { id: 'diamond_helmet', name: '钻石头盔', size: 3, pattern: ['DDD', 'D D'], key: { D: 'diamond' }, result: { id: 'diamond_helmet', count: 1 } },
  { id: 'diamond_chestplate', name: '钻石胸甲', size: 3, pattern: ['D D', 'DDD', 'DDD'], key: { D: 'diamond' }, result: { id: 'diamond_chestplate', count: 1 } },
  { id: 'diamond_leggings', name: '钻石护腿', size: 3, pattern: ['DDD', 'D D', 'D D'], key: { D: 'diamond' }, result: { id: 'diamond_leggings', count: 1 } },
  { id: 'diamond_boots', name: '钻石靴子', size: 3, pattern: ['D D', 'D D'], key: { D: 'diamond' }, result: { id: 'diamond_boots', count: 1 } },
];

export const SMELTING = {
  iron_ore: { result: 'iron_ingot', time: 3 },
  sand: { result: 'glass', time: 2.5 },
  cobblestone: { result: 'stone', time: 3 },
  log: { result: 'charcoal', time: 4 },
  birch_log: { result: 'charcoal', time: 4 },
  raw_mutton: { result: 'cooked_mutton', time: 4 },
  raw_chicken: { result: 'cooked_chicken', time: 4 },
  raw_beef: { result: 'cooked_beef', time: 4 },
  raw_fish: { result: 'cooked_fish', time: 3 },
  potato: { result: 'baked_potato', time: 3 },
};

export function recipeRequirements(recipe) {
  const requirements = new Map();
  if (recipe.shapeless) {
    recipe.ingredients.forEach(({ id, count }) => requirements.set(id, count));
  } else {
    for (const row of recipe.pattern) {
      for (const symbol of row) {
        if (symbol === ' ') continue;
        const id = recipe.key[symbol];
        requirements.set(id, (requirements.get(id) || 0) + 1);
      }
    }
  }
  return requirements;
}

export function matchRecipe(slots, size) {
  for (const recipe of RECIPES) {
    if (recipe.size > size) continue;
    if (recipe.shapeless) {
      const needed = recipeRequirements(recipe);
      const available = new Map();
      slots.forEach((stack) => {
        if (stack) available.set(stack.id, (available.get(stack.id) || 0) + stack.count);
      });
      const occupiedSlots = slots.filter(Boolean);
      if ([...needed].every(([id, count]) => (available.get(id) || 0) >= count)
        && occupiedSlots.every((stack) => needed.has(stack.id))) return recipe;
      continue;
    }
    const height = recipe.pattern.length;
    const width = Math.max(...recipe.pattern.map((row) => row.length));
    for (let offsetY = 0; offsetY + height <= size; offsetY++) {
      for (let offsetX = 0; offsetX + width <= size; offsetX++) {
        let matches = true;
        for (let y = 0; y < size && matches; y++) {
          for (let x = 0; x < size; x++) {
            const localY = y - offsetY;
            const localX = x - offsetX;
            const inPattern = localY >= 0 && localY < height && localX >= 0 && localX < width;
            const symbol = inPattern ? (recipe.pattern[localY][localX] || ' ') : ' ';
            const expected = symbol === ' ' ? null : recipe.key[symbol];
            const actual = slots[y * size + x]?.id || null;
            if (actual !== expected) { matches = false; break; }
          }
        }
        if (matches) return recipe;
      }
    }
  }
  return null;
}

export function consumeRecipeItems(slots, recipe) {
  if (!recipe.shapeless) {
    for (let index = 0; index < slots.length; index++) {
      const stack = slots[index];
      if (!stack) continue;
      stack.count--;
      if (stack.count <= 0) slots[index] = null;
    }
    return true;
  }
  const remaining = recipeRequirements(recipe);
  for (let index = 0; index < slots.length; index++) {
    const stack = slots[index];
    if (!stack) continue;
    const needed = remaining.get(stack.id) || 0;
    if (!needed) continue;
    const used = Math.min(stack.count, needed);
    stack.count -= used;
    remaining.set(stack.id, needed - used);
    if (stack.count <= 0) slots[index] = null;
  }
  return [...remaining.values()].every((count) => count === 0);
}

export function canFitRecipe(inventory, recipe) {
  const stacks = Array.isArray(inventory) ? inventory : [...inventory.slots, inventory.offhand];
  const available = new Map();
  stacks.forEach((stack) => {
    if (stack) available.set(stack.id, (available.get(stack.id) || 0) + stack.count);
  });
  return [...recipeRequirements(recipe)].every(([id, count]) => (available.get(id) || 0) >= count);
}

export function splitItemStack(id, count, durability = null, enchantments = null) {
  const item = ITEMS[id];
  if (!item || !Number.isFinite(count) || count <= 0) return [];
  const stacks = [];
  let remaining = Math.floor(count);
  while (remaining > 0) {
    const amount = Math.min(item.maxStack, remaining);
    stacks.push({ id, count: amount, durability: item.durability ? durability : null, ...enchantmentField(enchantments) });
    remaining -= amount;
  }
  return stacks;
}

export const ITEM_DROP_MERGE_RADIUS = 1.75;

export function mergeItemDrop(drops, id, count, durability, position, age = 0, excludedDrop = null, hasLineOfSight = null, enchantments = null) {
  const item = ITEMS[id];
  const amount = Math.floor(count);
  if (!item || !Number.isFinite(amount) || amount <= 0) return null;
  const incomingAge = Number.isFinite(age) ? Math.max(0, age) : 0;
  let target = null;
  let nearest = Infinity;
  for (const drop of drops) {
    if (drop === excludedDrop || drop.id !== id || drop.count + amount > item.maxStack) continue;
    if (item.durability && (drop.durability !== durability || JSON.stringify(normalizeEnchantments(drop.enchantments)) !== JSON.stringify(normalizeEnchantments(enchantments)))) continue;
    const point = drop.position || drop.mesh?.position || drop;
    const distance = Math.hypot(point.x - position.x, point.y - position.y, point.z - position.z);
    if (distance > ITEM_DROP_MERGE_RADIUS || distance >= nearest) continue;
    if (hasLineOfSight && !hasLineOfSight(position, point)) continue;
    target = drop;
    nearest = distance;
  }
  if (!target) return null;
  target.count += amount;
  const targetAge = Number.isFinite(target.age) ? Math.max(0, target.age) : incomingAge;
  target.age = Math.min(targetAge, incomingAge);
  return target;
}

export class Inventory {
  constructor() {
    this.slots = Array(36).fill(null);
    this.cursor = null;
    this.offhand = null;
    this.armor = Array(4).fill(null);
    this.selected = 0;
    this.giveStarterKit();
  }

  giveStarterKit() {
    this.addItem('wooden_pickaxe', 1);
    this.addItem('planks', 16);
    this.addItem('torch', 8);
  }

  addItem(id, count = 1, durability = ITEMS[id]?.durability || null, enchantments = null) {
    const item = ITEMS[id];
    if (!item) return count;
    let remaining = count;
    for (const stack of this.slots) {
      if (!remaining) break;
      if (stack?.id !== id || stack.count >= item.maxStack) continue;
      if (item.durability && (stack.durability !== durability || JSON.stringify(normalizeEnchantments(stack.enchantments)) !== JSON.stringify(normalizeEnchantments(enchantments)))) continue;
      const transfer = Math.min(item.maxStack - stack.count, remaining);
      stack.count += transfer;
      remaining -= transfer;
    }
    for (let index = 0; index < this.slots.length && remaining; index++) {
      if (this.slots[index]) continue;
      const transfer = Math.min(item.maxStack, remaining);
      this.slots[index] = { id, count: transfer, durability: item.durability ? durability : null, ...enchantmentField(enchantments) };
      remaining -= transfer;
    }
    return remaining;
  }

  countItem(id) {
    return this.slots.reduce((total, stack) => total + (stack?.id === id ? stack.count : 0), (this.offhand?.id === id ? this.offhand.count : 0));
  }

  removeItem(id, count = 1) {
    let remaining = count;
    for (let index = this.slots.length - 1; index >= 0 && remaining; index--) {
      const stack = this.slots[index];
      if (stack?.id !== id) continue;
      const removed = Math.min(stack.count, remaining);
      stack.count -= removed;
      remaining -= removed;
      if (stack.count <= 0) this.slots[index] = null;
    }
    if (remaining && this.offhand?.id === id) {
      const removed = Math.min(this.offhand.count, remaining);
      this.offhand.count -= removed;
      remaining -= removed;
      if (this.offhand.count <= 0) this.offhand = null;
    }
    return remaining;
  }

  clearForRespawn() {
    this.slots.fill(null);
    this.offhand = null;
    this.armor.fill(null);
    this.cursor = null;
    this.selected = 0;
  }

  armorDefense() {
    return this.armor.reduce((total, stack) => total + (stack ? ITEMS[stack.id]?.armor || 0 : 0), 0);
  }

  protectionLevel() {
    return this.armor.reduce((level, stack) => Math.max(level, getEnchantLevel(stack, 'protection')), 0);
  }

  damageStack(stack) {
    if (!stack || !ITEMS[stack.id]?.durability) return false;
    const unbreaking = getEnchantLevel(stack, 'unbreaking');
    if (unbreaking > 0 && Math.random() < unbreaking / (unbreaking + 1)) return false;
    stack.durability = Math.max(0, (stack.durability ?? ITEMS[stack.id].durability) - 1);
    if (stack.durability > 0) return false;
    const clear = (reference) => reference === stack ? null : reference;
    this.slots = this.slots.map(clear);
    this.offhand = clear(this.offhand);
    this.armor = this.armor.map(clear);
    this.cursor = clear(this.cursor);
    return true;
  }

  damageArmor() {
    for (const stack of [...this.armor]) this.damageStack(stack);
  }

  consumeSelected() {
    const stack = this.slots[this.selected];
    if (!stack) return false;
    stack.count--;
    if (stack.count <= 0) this.slots[this.selected] = null;
    return true;
  }

  canAddItem(id, count = 1) {
    const item = ITEMS[id];
    if (!item || !Number.isInteger(count) || count <= 0) return false;
    let space = 0;
    for (const stack of this.slots) {
      if (!stack) space += item.maxStack;
      else if (stack.id === id) space += item.maxStack - stack.count;
      if (space >= count) return true;
    }
    return false;
  }

  canExchangeItems(inputId, inputCount, outputId, outputCount) {
    if (!ITEMS[inputId] || !ITEMS[outputId] || !Number.isInteger(inputCount) || !Number.isInteger(outputCount) || inputCount <= 0 || outputCount <= 0) return false;
    if (this.countItem(inputId) < inputCount) return false;
    const projected = new Inventory();
    projected.slots = this.slots.map((stack) => stack ? { ...stack } : null);
    projected.offhand = this.offhand ? { ...this.offhand } : null;
    projected.removeItem(inputId, inputCount);
    return projected.canAddItem(outputId, outputCount);
  }

  exchangeItems(inputId, inputCount, outputId, outputCount, enchantments = null) {
    if (!this.canExchangeItems(inputId, inputCount, outputId, outputCount)) return false;
    const original = this.slots;
    this.slots = original.map((stack) => stack ? { ...stack } : null);
    this.removeItem(inputId, inputCount);
    const remainder = this.addItem(outputId, outputCount, ITEMS[outputId]?.durability || null, enchantments);
    if (remainder) {
      this.slots = original;
      return false;
    }
    return true;
  }

  heldStack() {
    return this.slots[this.selected] || null;
  }

  heldItem() {
    const stack = this.heldStack();
    return stack ? { ...ITEMS[stack.id], ...stack } : null;
  }

  offhandItem() {
    return this.offhand ? ITEMS[this.offhand.id] : null;
  }

  sort() {
    const stacks = this.slots.filter(Boolean);
    const merged = [];
    for (const stack of stacks) {
      const existing = merged.find((entry) => entry.id === stack.id && entry.count < ITEMS[entry.id].maxStack);
      if (existing) {
        const transfer = Math.min(ITEMS[entry.id].maxStack - existing.count, stack.count);
        existing.count += transfer;
        stack.count -= transfer;
        if (stack.count) merged.push(stack);
      } else merged.push(stack);
    }
    merged.sort((a, b) => ITEMS[a.id].name.localeCompare(ITEMS[b.id].name, 'zh-CN'));
    this.slots = [...merged, ...Array(36 - merged.length).fill(null)];
  }

  toJSON() {
    return { slots: this.slots, offhand: this.offhand, armor: this.armor, selected: this.selected };
  }

  fromJSON(data) {
    if (!Array.isArray(data.slots)) return;
    this.slots = Array.from({ length: 36 }, (_, index) => {
      const stack = data.slots[index];
      if (!stack || !ITEMS[stack.id] || !Number.isFinite(stack.count) || stack.count <= 0) return null;
      return { id: stack.id, count: Math.min(stack.count, ITEMS[stack.id].maxStack), durability: stack.durability ?? ITEMS[stack.id].durability ?? null, ...enchantmentField(stack.enchantments) };
    });
    const offhand = data.offhand;
    this.offhand = offhand && ITEMS[offhand.id] && Number.isFinite(offhand.count) && offhand.count > 0
      ? { id: offhand.id, count: Math.min(offhand.count, ITEMS[offhand.id].maxStack), durability: offhand.durability ?? ITEMS[offhand.id].durability ?? null, ...enchantmentField(offhand.enchantments) }
      : null;
    this.armor = Array.from({ length: 4 }, (_, slot) => {
      const stack = Array.isArray(data.armor) ? data.armor[slot] : null;
      if (!stack || ITEMS[stack.id]?.type !== 'armor' || ITEMS[stack.id].armorSlot !== slot || !Number.isFinite(stack.count) || stack.count !== 1) return null;
      return { id: stack.id, count: 1, durability: clampNumber(stack.durability, ITEMS[stack.id].durability), ...enchantmentField(stack.enchantments) };
    });
    this.selected = Math.max(0, Math.min(8, data.selected || 0));
    this.cursor = null;
  }
}

function clampNumber(value, fallback) {
  return Number.isFinite(value) ? Math.max(0, Math.min(fallback, value)) : fallback;
}

export function createFurnaceState() {
  return { slots: [null, null, null], burn: 0, burnMax: 0, progress: 0, inputId: null };
}

export function tickFurnace(state, delta) {
  if (!Number.isFinite(delta) || delta <= 0) return;
  const [input, fuel, output] = state.slots;
  const inputId = input?.id || null;
  if (state.inputId !== inputId) {
    state.inputId = inputId;
    state.progress = 0;
  }
  const recipe = input ? SMELTING[input.id] : null;
  const outputItem = recipe ? ITEMS[recipe.result] : null;
  const canOutput = recipe && outputItem && (!output || (output.id === recipe.result && output.count < outputItem.maxStack));
  state.burn = Math.max(0, state.burn - delta);
  if (canOutput && state.burn <= 0 && fuel && ITEMS[fuel.id]?.fuel) {
    state.burnMax = ITEMS[fuel.id].fuel;
    state.burn = state.burnMax;
    fuel.count--;
    if (fuel.count <= 0) state.slots[1] = null;
  }
  if (canOutput && state.burn > 0) {
    state.progress += delta;
    if (state.progress >= recipe.time) {
      if (state.slots[2]) state.slots[2].count++;
      else state.slots[2] = { id: recipe.result, count: 1, durability: ITEMS[recipe.result].durability || null };
      input.count--;
      if (input.count <= 0) state.slots[0] = null;
      state.progress = 0;
      return recipe.result;
    }
  } else {
    state.progress = Math.max(0, state.progress - delta * 0.5);
  }
}

const iconCache = new Map();

function polygon(ctx, points, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  points.slice(1).forEach(([x, y]) => ctx.lineTo(x, y));
  ctx.closePath();
  ctx.fill();
}

function shadeColor(hex, amount) {
  const color = new ColorLite(hex);
  return `rgb(${color.map((channel) => Math.max(0, Math.min(255, channel + amount))).join(',')})`;
}

class ColorLite {
  constructor(hex) {
    const value = parseInt(hex.replace('#', ''), 16);
    this.channels = [(value >> 16) & 255, (value >> 8) & 255, value & 255];
  }
  map(callback) { return this.channels.map(callback); }
}

export function getItemIcon(id) {
  if (iconCache.has(id)) return iconCache.get(id);
  const item = ITEMS[id] || { color: '#9aa7a0' };
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  if (item.type === 'block' && id !== 'torch') {
    const base = item.color;
    polygon(ctx, [[32, 7], [55, 19], [32, 32], [9, 19]], shadeColor(base, 22));
    polygon(ctx, [[9, 19], [32, 32], [32, 57], [9, 44]], shadeColor(base, -28));
    polygon(ctx, [[32, 32], [55, 19], [55, 44], [32, 57]], shadeColor(base, -8));
    ctx.globalAlpha = 0.28;
    for (let i = 0; i < 28; i++) {
      const x = 12 + (i * 13) % 40;
      const y = 23 + (i * 17) % 27;
      ctx.fillStyle = i % 2 ? '#fff' : '#000';
      ctx.fillRect(x, y, 3, 2);
    }
    ctx.globalAlpha = 1;
    if (id === 'grass') {
      polygon(ctx, [[9, 19], [32, 32], [55, 19], [32, 7]], '#6b9b45');
      polygon(ctx, [[9, 19], [32, 32], [32, 38], [9, 25]], '#6b9b45');
      polygon(ctx, [[32, 32], [55, 19], [55, 25], [32, 38]], '#547e37');
    } else if (id === 'log') {
      ctx.strokeStyle = '#6c492e';
      ctx.lineWidth = 2;
      ctx.strokeRect(22, 14, 20, 12);
      ctx.strokeRect(27, 10, 10, 20);
    } else if (id === 'crafting_table') {
      ctx.strokeStyle = '#5b402a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(32, 7); ctx.lineTo(32, 32);
      ctx.moveTo(9, 19); ctx.lineTo(55, 19);
      ctx.stroke();
    } else if (id === 'furnace') {
      ctx.fillStyle = '#252b2c';
      ctx.fillRect(38, 33, 13, 12);
      ctx.fillStyle = '#d58a42';
      ctx.fillRect(41, 40, 7, 3);
    } else if (['coal_ore', 'iron_ore', 'diamond_ore', 'emerald_ore'].includes(id)) {
      ctx.fillStyle = id === 'coal_ore' ? '#25292b' : id === 'iron_ore' ? '#e0b89b' : id === 'emerald_ore' ? '#35d071' : '#53d8d0';
      [[14, 27], [24, 37], [40, 26], [47, 38]].forEach(([x, y]) => ctx.fillRect(x, y, 8, 7));
      ctx.fillStyle = 'rgba(255,255,255,.45)';
      ctx.fillRect(15, 28, 3, 3); ctx.fillRect(41, 27, 3, 3);
    } else if (id === 'glass') {
      ctx.strokeStyle = '#dffbff';
      ctx.lineWidth = 2;
      ctx.strokeRect(14, 24, 9, 20);
    }
  } else if (id === 'torch') {
    ctx.fillStyle = '#795234';
    ctx.fillRect(27, 22, 10, 34);
    ctx.fillStyle = '#ad7d48';
    ctx.fillRect(29, 22, 3, 34);
    ctx.fillStyle = '#ef8e35';
    ctx.fillRect(21, 12, 22, 14);
    ctx.fillStyle = '#ffd25b';
    ctx.fillRect(26, 8, 12, 15);
    ctx.fillStyle = '#fff1ad';
    ctx.fillRect(29, 6, 6, 10);
  } else if (id === 'bucket' || id === 'water_bucket') {
    ctx.fillStyle = '#68777d';
    ctx.fillRect(17, 19, 30, 5);
    ctx.fillRect(17, 24, 5, 25);
    ctx.fillRect(42, 24, 5, 25);
    ctx.fillRect(22, 47, 20, 5);
    ctx.fillStyle = id === 'water_bucket' ? '#4b94ce' : '#aeb8bc';
    ctx.fillRect(22, 24, 20, 23);
    ctx.fillStyle = '#d9e5e8';
    ctx.fillRect(24, 25, 4, 19);
  } else if (id === 'enchanted_book') {
    ctx.fillStyle = '#6d3f8f';
    ctx.fillRect(16, 10, 32, 44);
    ctx.fillStyle = '#d8c99c';
    ctx.fillRect(20, 14, 24, 36);
    ctx.fillStyle = '#8d5bb5';
    ctx.fillRect(14, 8, 36, 6);
    ctx.fillStyle = '#c792ff';
    ctx.fillRect(28, 20, 8, 8);
    ctx.fillRect(24, 28, 16, 4);
  } else if (id === 'boat') {
    ctx.fillStyle = '#6f4d32';
    ctx.beginPath();
    ctx.moveTo(10, 20); ctx.lineTo(54, 20); ctx.lineTo(45, 48); ctx.lineTo(19, 48); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#b58a54';
    ctx.fillRect(15, 24, 34, 8);
    ctx.fillStyle = '#6f4d32';
    ctx.fillRect(25, 34, 14, 5);
  } else if (id === 'minecart') {
    ctx.fillStyle = '#3d4649';
    ctx.fillRect(12, 34, 40, 18);
    ctx.fillStyle = '#7d878a';
    ctx.fillRect(15, 28, 34, 18);
    ctx.fillStyle = '#b7c0c1';
    ctx.fillRect(18, 31, 28, 4);
    ctx.fillStyle = '#272d2f';
    ctx.fillRect(16, 46, 10, 10);
    ctx.fillRect(38, 46, 10, 10);
  } else if (id === 'map') {
    ctx.fillStyle = '#6f5636';
    ctx.fillRect(10, 8, 44, 48);
    ctx.fillStyle = '#d8c99c';
    ctx.fillRect(14, 12, 36, 40);
    ctx.fillStyle = '#7f9b58';
    ctx.fillRect(17, 16, 11, 9);
    ctx.fillRect(29, 30, 15, 8);
    ctx.fillStyle = '#4f86b8';
    ctx.fillRect(18, 36, 8, 11);
    ctx.strokeStyle = '#8c6b42';
    ctx.lineWidth = 2;
    ctx.strokeRect(18, 18, 28, 25);
    ctx.fillStyle = '#b83f36';
    ctx.fillRect(29, 14, 6, 6);
  } else if (id === 'crystal_round') {
    for (const [x, y] of [[18, 16], [34, 10], [42, 28]]) {
      polygon(ctx, [[x, y], [x + 7, y + 8], [x + 4, y + 23], [x - 3, y + 9]], '#79e4dc');
      polygon(ctx, [[x, y], [x + 4, y + 8], [x + 4, y + 23]], '#3ba9a5');
      ctx.fillStyle = '#d2fffa'; ctx.fillRect(x, y + 2, 2, 8);
    }
  } else if (id === 'medkit') {
    polygon(ctx, [[18, 18], [32, 8], [47, 19], [43, 43], [32, 55], [20, 42]], '#83d6bd');
    polygon(ctx, [[18, 18], [32, 27], [32, 55], [20, 42]], '#4b9f84');
    polygon(ctx, [[32, 8], [47, 19], [32, 27]], '#c5f4df');
    ctx.fillStyle = '#effff6'; ctx.fillRect(29, 18, 6, 24); ctx.fillRect(20, 27, 24, 6);
  } else if (id === 'relic_fragment') {
    polygon(ctx, [[14, 28], [29, 9], [39, 20], [49, 13], [44, 43], [27, 55]], '#c39af2');
    polygon(ctx, [[14, 28], [27, 55], [29, 9]], '#8659b5');
    polygon(ctx, [[29, 9], [49, 13], [44, 43]], '#e0c2ff');
    ctx.fillStyle = '#f2e6ff'; ctx.fillRect(29, 15, 4, 18);
  } else if (id === 'crystal_ore') {
    polygon(ctx, [[12, 24], [27, 10], [50, 19], [54, 43], [34, 56], [10, 43]], '#667d7b');
    polygon(ctx, [[19, 23], [30, 15], [43, 23], [39, 40], [28, 48], [18, 37]], '#72e2dc');
    polygon(ctx, [[19, 23], [28, 48], [30, 15]], '#3b9f9b');
    ctx.fillStyle = '#d3fffa'; ctx.fillRect(28, 18, 5, 13);
  } else if (id === 'crystal_pistol' || id === 'crystal_rifle') {
    const rifle = id === 'crystal_rifle';
    ctx.fillStyle = '#3f4b50'; ctx.fillRect(rifle ? 8 : 14, 21, rifle ? 48 : 38, 13);
    ctx.fillStyle = '#6d7d82'; ctx.fillRect(rifle ? 10 : 16, 20, rifle ? 40 : 30, 4);
    ctx.fillStyle = '#5e4030'; ctx.fillRect(25, 33, 12, 22);
    ctx.fillStyle = rifle ? '#b392f0' : '#79e4dc'; ctx.fillRect(rifle ? 34 : 31, 15, 18, 7);
    if (rifle) { ctx.fillStyle = '#9b6a3e'; ctx.fillRect(12, 36, 20, 11); }
  } else if (item.type === 'tool') {
    const handle = '#85623e';
    const head = item.color;
    ctx.fillStyle = handle;
    ctx.fillRect(28, 22, 8, 34);
    ctx.fillStyle = '#b18a58';
    ctx.fillRect(29, 24, 3, 31);
    if (item.tool === 'bow') {
      ctx.strokeStyle = '#76502f';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(34, 31, 22, -Math.PI / 2, Math.PI / 2);
      ctx.stroke();
      ctx.strokeStyle = '#d8d6ca';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(34, 9); ctx.lineTo(34, 53); ctx.stroke();
      ctx.fillStyle = '#bda77d';
      ctx.fillRect(22, 48, 25, 4);
    } else if (item.tool === 'shield') {
      polygon(ctx, [[18, 12], [46, 12], [48, 38], [32, 54], [16, 38]], '#c7d1d3');
      polygon(ctx, [[23, 18], [41, 18], [42, 35], [32, 46], [22, 35]], '#7f9095');
      ctx.fillStyle = '#e7bc62'; ctx.fillRect(29, 19, 6, 25); ctx.fillRect(20, 28, 24, 5);
    } else if (item.tool === 'pickaxe') {
      ctx.fillStyle = head;
      ctx.fillRect(12, 14, 40, 8);
      ctx.fillRect(8, 20, 10, 8);
      ctx.fillRect(46, 20, 10, 8);
      ctx.fillStyle = shadeColor(head, 25);
      ctx.fillRect(15, 14, 31, 3);
    } else if (item.tool === 'axe') {
      ctx.fillStyle = head;
      ctx.fillRect(16, 10, 27, 26);
      ctx.fillRect(10, 15, 12, 15);
      ctx.fillStyle = shadeColor(head, 28);
      ctx.fillRect(18, 11, 8, 22);
    } else if (item.tool === 'hoe') {
      ctx.fillStyle = head;
      ctx.fillRect(12, 12, 34, 7);
      ctx.fillRect(16, 18, 7, 9);
      ctx.fillStyle = shadeColor(head, 28);
      ctx.fillRect(14, 12, 29, 3);
    } else {
      ctx.fillStyle = head;
      ctx.fillRect(20, 10, 24, 22);
      ctx.fillRect(16, 14, 32, 12);
      ctx.fillStyle = shadeColor(head, 25);
      ctx.fillRect(23, 11, 15, 5);
    }
  } else if (id === 'stick') {
    ctx.fillStyle = '#88613b';
    ctx.fillRect(23, 12, 8, 43);
    ctx.fillStyle = '#bd935c';
    ctx.fillRect(25, 12, 3, 43);
  } else if (id === 'coal' || id === 'charcoal') {
    polygon(ctx, [[17, 20], [33, 9], [50, 21], [47, 43], [30, 55], [13, 42]], item.color);
    ctx.fillStyle = shadeColor(item.color, 24);
    ctx.fillRect(22, 20, 12, 5);
    ctx.fillRect(18, 33, 8, 4);
  } else if (id === 'iron_ingot') {
    polygon(ctx, [[13, 25], [43, 15], [53, 27], [23, 39]], '#e1e7e8');
    polygon(ctx, [[13, 25], [23, 39], [23, 49], [13, 36]], '#929fa2');
    polygon(ctx, [[23, 39], [53, 27], [53, 37], [23, 49]], '#b7c3c5');
  } else if (id === 'diamond') {
    polygon(ctx, [[18, 23], [32, 10], [47, 23], [32, 52]], '#51cfc8');
    polygon(ctx, [[18, 23], [32, 34], [32, 52]], '#2e9c9a');
    polygon(ctx, [[32, 10], [47, 23], [32, 34]], '#a0f3e8');
  } else if (id === 'emerald') {
    polygon(ctx, [[18, 24], [32, 10], [47, 24], [32, 53]], '#3dda79');
    polygon(ctx, [[18, 24], [32, 34], [32, 53]], '#159a52');
    polygon(ctx, [[32, 10], [47, 24], [32, 34]], '#a1f5bd');
  } else if (id === 'bone') {
    ctx.fillStyle = '#aba88f';
    ctx.fillRect(18, 17, 8, 8);
    ctx.fillRect(38, 39, 8, 8);
    ctx.fillRect(23, 22, 23, 23);
    ctx.fillStyle = '#e6e1cc';
    ctx.fillRect(15, 14, 10, 10);
    ctx.fillRect(39, 14, 10, 10);
    ctx.fillRect(39, 40, 10, 10);
    ctx.fillRect(15, 40, 10, 10);
    ctx.fillRect(24, 23, 18, 18);
    ctx.fillStyle = '#f7f3df';
    ctx.fillRect(18, 16, 5, 4);
    ctx.fillRect(26, 25, 12, 4);
  } else if (id === 'bone_meal') {
    ctx.fillStyle = '#7f7c64';
    ctx.fillRect(16, 24, 32, 25);
    ctx.fillRect(20, 17, 24, 32);
    ctx.fillStyle = '#d8d3b8';
    ctx.fillRect(19, 26, 26, 20);
    ctx.fillRect(23, 20, 18, 26);
    ctx.fillStyle = '#f1ecd2';
    ctx.fillRect(24, 21, 5, 5);
    ctx.fillRect(35, 27, 6, 4);
    ctx.fillRect(22, 35, 5, 4);
    ctx.fillStyle = '#aaa584';
    ctx.fillRect(30, 34, 4, 4);
    ctx.fillRect(38, 38, 3, 3);
  } else if (id === 'sugarcane') {
    for (const [x, y] of [[13, 8], [28, 4], [42, 10]]) {
      ctx.fillStyle = '#416b32';
      ctx.fillRect(x - 2, y, 9, 49 - y);
      ctx.fillStyle = '#8fb653';
      ctx.fillRect(x, y, 6, 49 - y);
      ctx.fillStyle = '#c2db79';
      ctx.fillRect(x + 1, y, 2, 49 - y);
      ctx.fillStyle = '#5f873c';
      for (let node = y + 9; node < 49; node += 11) ctx.fillRect(x - 1, node, 8, 2);
      ctx.fillStyle = '#79a947';
      ctx.fillRect(x - 5, y + 5, 5, 2);
      ctx.fillRect(x + 6, y + 12, 5, 2);
    }
  } else if (id === 'potato') {
    ctx.fillStyle = '#6f4d2f';
    ctx.fillRect(19, 17, 27, 32);
    ctx.fillRect(14, 23, 37, 21);
    ctx.fillRect(23, 13, 19, 40);
    ctx.fillStyle = '#b8945c';
    ctx.fillRect(20, 19, 24, 27);
    ctx.fillRect(17, 25, 31, 15);
    ctx.fillRect(25, 16, 15, 33);
    ctx.fillStyle = '#d0ad72';
    ctx.fillRect(22, 21, 12, 5);
    ctx.fillRect(18, 29, 7, 4);
    ctx.fillStyle = '#765235';
    ctx.fillRect(31, 28, 4, 3);
    ctx.fillRect(24, 38, 3, 4);
    ctx.fillRect(38, 22, 3, 2);
  } else if (id === 'baked_potato') {
    ctx.fillStyle = '#573a27';
    ctx.fillRect(18, 18, 29, 31);
    ctx.fillRect(13, 24, 38, 20);
    ctx.fillRect(23, 13, 19, 40);
    ctx.fillStyle = '#c98f4f';
    ctx.fillRect(20, 20, 25, 26);
    ctx.fillRect(17, 26, 31, 14);
    ctx.fillRect(25, 16, 14, 34);
    ctx.fillStyle = '#e0ae68';
    ctx.fillRect(23, 22, 13, 6);
    ctx.fillRect(19, 29, 8, 4);
    ctx.fillStyle = '#7a4b2c';
    ctx.fillRect(14, 39, 36, 4);
    ctx.fillRect(35, 20, 5, 5);
    ctx.fillRect(27, 31, 3, 3);
    ctx.fillRect(23, 40, 4, 3);
  } else if (id === 'bread') {
    ctx.fillStyle = '#6f4728';
    ctx.fillRect(12, 24, 40, 24);
    ctx.fillRect(17, 18, 30, 33);
    ctx.fillRect(23, 14, 18, 37);
    ctx.fillStyle = '#c99349';
    ctx.fillRect(15, 27, 34, 18);
    ctx.fillRect(20, 21, 24, 24);
    ctx.fillRect(26, 17, 12, 28);
    ctx.fillStyle = '#e2b96c';
    ctx.fillRect(21, 24, 21, 7);
    ctx.fillRect(25, 19, 12, 5);
    ctx.strokeStyle = '#8e5d31';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(25, 24); ctx.lineTo(29, 34);
    ctx.moveTo(35, 22); ctx.lineTo(38, 32);
    ctx.stroke();
  } else if (id === 'raw_fish' || id === 'cooked_fish') {
    const cooked = id === 'cooked_fish';
    ctx.fillStyle = cooked ? '#6f432a' : '#416f70';
    ctx.fillRect(12, 25, 34, 17);
    ctx.fillRect(17, 20, 24, 27);
    ctx.fillRect(43, 21, 7, 6);
    ctx.fillRect(43, 40, 7, 6);
    ctx.fillRect(50, 27, 6, 13);
    ctx.fillStyle = cooked ? '#c08a4d' : '#8fb7b0';
    ctx.fillRect(15, 27, 31, 12);
    ctx.fillRect(20, 23, 20, 20);
    ctx.fillStyle = cooked ? '#e0ae6b' : '#c3d8cf';
    ctx.fillRect(20, 25, 19, 4);
    ctx.fillStyle = cooked ? '#8f552f' : '#5d9291';
    ctx.fillRect(29, 22, 5, 6);
    ctx.fillRect(30, 39, 5, 5);
    ctx.fillRect(15, 34, 25, 3);
    ctx.fillStyle = '#1f3435';
    ctx.fillRect(18, 28, 3, 3);
    ctx.fillStyle = '#e8e1c7';
    ctx.fillRect(18, 28, 1, 1);
    if (cooked) {
      ctx.fillStyle = '#70452c';
      ctx.fillRect(25, 31, 3, 8);
      ctx.fillRect(34, 29, 3, 9);
    }
  } else if (id === 'mushroom_stew') {
    ctx.fillStyle = '#5b4432';
    ctx.fillRect(11, 28, 42, 7);
    ctx.fillRect(15, 35, 34, 13);
    ctx.fillRect(20, 48, 24, 5);
    ctx.fillStyle = '#b7b9ad';
    ctx.fillRect(14, 30, 36, 5);
    ctx.fillRect(18, 35, 28, 11);
    ctx.fillRect(23, 46, 18, 4);
    ctx.fillStyle = '#8c5e3c';
    ctx.fillRect(18, 29, 28, 7);
    ctx.fillStyle = '#b84f45';
    ctx.fillRect(22, 29, 6, 4);
    ctx.fillRect(35, 31, 6, 3);
    ctx.fillStyle = '#d8c7a5';
    ctx.fillRect(29, 28, 5, 4);
    ctx.fillStyle = '#e2dfcf';
    ctx.fillRect(17, 29, 30, 2);
    ctx.fillStyle = '#6f4d32';
    ctx.fillRect(39, 12, 5, 25);
    ctx.fillStyle = '#c7a06b';
    ctx.fillRect(40, 12, 2, 23);
  } else if (item.type === 'food') {
    if (id === 'rotten_flesh') {
      polygon(ctx, [[15, 27], [27, 13], [44, 17], [52, 34], [40, 51], [21, 48]], '#754839');
      polygon(ctx, [[19, 28], [29, 19], [42, 25], [36, 42], [23, 41]], '#a66c55');
      ctx.fillStyle = '#d29a78';
      ctx.fillRect(27, 26, 5, 4);
      ctx.fillRect(39, 35, 4, 5);
    } else {
      polygon(ctx, [[12, 39], [22, 20], [43, 17], [54, 34], [42, 50], [20, 48]], '#b98243');
      polygon(ctx, [[16, 38], [25, 24], [42, 23], [49, 35], [40, 44], [22, 43]], '#dfad61');
      ctx.strokeStyle = '#f3cf87';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(27, 26); ctx.lineTo(36, 39);
      ctx.moveTo(36, 25); ctx.lineTo(28, 39);
      ctx.stroke();
    }
  } else if (item.type === 'armor') {
    if (item.armorSlot === 0) {
      polygon(ctx, [[17, 20], [27, 13], [40, 13], [49, 22], [47, 43], [18, 43]], '#aebcc0');
      ctx.fillStyle = '#394346';
      ctx.fillRect(23, 25, 20, 9);
      ctx.fillStyle = '#dce4e5';
      ctx.fillRect(20, 17, 26, 5);
    } else {
      polygon(ctx, [[19, 15], [29, 11], [38, 11], [48, 17], [54, 28], [45, 34], [42, 25], [23, 25], [20, 34], [11, 28]], '#aebcc0');
      ctx.fillStyle = item.armorSlot === 1 ? '#d8e0e1' : '#c5d0d2';
      ctx.fillRect(23, 17, 20, item.armorSlot === 1 ? 31 : 18);
      ctx.fillStyle = '#7f9095';
      ctx.fillRect(28, 22, 10, 4);
      if (item.armorSlot === 1) ctx.fillRect(25, 43, 6, 10), ctx.fillRect(36, 43, 6, 10);
    }
  } else if (id === 'wheat') {
    ctx.fillStyle = '#a88737';
    ctx.fillRect(31, 18, 3, 39);
    for (let i = 0; i < 5; i++) {
      const y = 12 + i * 8;
      polygon(ctx, [[31, y + 7], [20, y], [21, y + 6]], '#dfc35a');
      polygon(ctx, [[34, y + 7], [46, y], [44, y + 6]], '#c7a944');
    }
    ctx.fillStyle = '#edcf65';
    ctx.fillRect(30, 7, 5, 10);
  } else if (id === 'wheat_seeds') {
    ctx.fillStyle = '#73863b';
    ctx.fillRect(20, 20, 24, 28);
    ctx.fillStyle = '#a8b85b';
    ctx.fillRect(24, 16, 16, 32);
    ctx.fillStyle = '#d4d98a';
    ctx.fillRect(28, 20, 5, 20);
    ctx.fillRect(22, 28, 20, 4);
  } else {
    const base = item.color || '#9aa7a0';
    polygon(ctx, [[16, 24], [32, 9], [49, 24], [43, 47], [32, 56], [20, 46]], base);
    polygon(ctx, [[16, 24], [32, 35], [32, 56], [20, 46]], shadeColor(base, -30));
    polygon(ctx, [[32, 9], [49, 24], [32, 35]], shadeColor(base, 28));
    ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.fillRect(27, 17, 5, 13);
  }
  const url = canvas.toDataURL('image/png');
  iconCache.set(id, url);
  return url;
}
