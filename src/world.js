import * as THREE from 'three';
import { createVillagerTradeState, restoreVillagerTradeState, restockVillager, PROFESSION_KEYS, VILLAGER_PROFESSIONS } from './trading.js';
import { createVillageQuest, restoreVillageQuest, getQuestEntry, getVillageMineEntrance, MINE_ENTRANCE_OFFSET, REBUILD_QUEST_ID } from './quest.js';
import { getRuinSitesNear } from './exploration.js';

export const WORLD_HEIGHT = 96;
export const TERRAIN_OFFSET = 48;
export const CHUNK_SIZE = 16;
export const SEA_LEVEL = TERRAIN_OFFSET + 7;
export const VIEW_DISTANCE = 3;
export const LEGACY_WORLD_HEIGHT = 40;
export const VILLAGE_SPACING = CHUNK_SIZE * 6;
export const VILLAGE_RADIUS = 38;
export const CROP_GROWTH_SECONDS = 120;
export const CANE_GROWTH_SECONDS = 90;
const CANE_MAX_HEIGHT = 3;
const SAPLING_GROWTH_SECONDS = 180;

const ATLAS_COLUMNS = 8;
const ATLAS_ROWS = 6;
const DOOR_TILE = 32;
const LADDER_TILE = 33;
const DOOR_THICKNESS = 0.125;
const DOOR_WIDTH = 0.875;
const DOOR_HEIGHT = 0.98;
const LADDER_WIDTH = 0.72;
const LADDER_HEIGHT = 0.96;
const DOOR_ROTATIONS = [0, Math.PI / 2, Math.PI, -Math.PI / 2];

export const BLOCK = Object.freeze({
  AIR: 0,
  GRASS: 1,
  DIRT: 2,
  STONE: 3,
  COBBLESTONE: 4,
  SAND: 5,
  WATER: 6,
  LOG: 7,
  LEAVES: 8,
  PLANKS: 9,
  CRAFTING_TABLE: 10,
  COAL_ORE: 11,
  IRON_ORE: 12,
  DIAMOND_ORE: 13,
  GLASS: 14,
  BRICK: 15,
  SANDSTONE: 16,
  STONE_BRICKS: 17,
  FURNACE: 18,
  TORCH: 19,
  BEDROCK: 20,
  WHEAT: 21,
  FARMLAND: 22,
  PATH: 23,
  EMERALD_ORE: 24,
  CHEST: 25,
  BED: 26,
  ANVIL: 27,
  DOOR: 28,
  LADDER: 29,
  SAPLING: 30,
  FENCE: 31,
  FENCE_GATE: 32,
  STAIRS: 33,
  SLAB: 34,
  BROWN_MUSHROOM: 35,
  RED_MUSHROOM: 36,
  TRAPDOOR: 37,
  COBBLESTONE_STAIRS: 38,
  COBBLESTONE_SLAB: 39,
  STONE_STAIRS: 40,
  STONE_SLAB: 41,
  STONE_BRICK_STAIRS: 42,
  STONE_BRICK_SLAB: 43,
  SUGARCANE: 44,
  GRAVEL: 45,
  SANDSTONE_STAIRS: 46,
  SANDSTONE_SLAB: 47,
  BIRCH_LOG: 48,
  BIRCH_LEAVES: 49,
  BIRCH_PLANKS: 50,
  BIRCH_SAPLING: 51,
  ENCHANTING_TABLE: 52,
  POTATO: 53,
  HOPPER: 54,
  RAIL: 55,
  BROKEN_RAIL: 56,
});

export const BLOCKS = {
  [BLOCK.GRASS]: { name: '草方块', key: 'grass', tiles: [1, 1, 0, 2, 1, 1], color: '#6f9f43', hardness: 0.55, tool: 'shovel', drop: 'dirt', extraDrops: [{ id: 'wheat_seeds', count: 1, chance: 0.3 }] },
  [BLOCK.DIRT]: { name: '泥土', key: 'dirt', tiles: [2, 2, 2, 2, 2, 2], color: '#8a6245', hardness: 0.45, tool: 'shovel' },
  [BLOCK.STONE]: { name: '石头', key: 'stone', tiles: [3, 3, 3, 3, 3, 3], color: '#85898b', hardness: 1.7, tool: 'pickaxe', tier: 1, drop: 'cobblestone' },
  [BLOCK.COBBLESTONE]: { name: '圆石', key: 'cobblestone', tiles: [4, 4, 4, 4, 4, 4], color: '#727779', hardness: 1.9, tool: 'pickaxe', tier: 1 },
  [BLOCK.SAND]: { name: '沙子', key: 'sand', tiles: [5, 5, 5, 5, 5, 5], color: '#dbcf95', hardness: 0.4, tool: 'shovel' },
  [BLOCK.WATER]: { name: '水', key: 'water', tiles: [6, 6, 6, 6, 6, 6], color: '#3d83c5', hardness: Infinity, solid: false, transparent: true, fluid: true },
  [BLOCK.LOG]: { name: '橡木原木', key: 'log', tiles: [8, 8, 7, 7, 8, 8], color: '#765437', hardness: 1.25, tool: 'axe' },
  [BLOCK.LEAVES]: { name: '橡树树叶', key: 'leaves', tiles: [9, 9, 9, 9, 9, 9], color: '#487d39', hardness: 0.28, tool: 'shears', drop: 'oak_sapling' },
  [BLOCK.PLANKS]: { name: '橡木木板', key: 'planks', tiles: [10, 10, 10, 10, 10, 10], color: '#b68a55', hardness: 0.95, tool: 'axe' },
  [BLOCK.CRAFTING_TABLE]: { name: '工作台', key: 'crafting_table', tiles: [12, 12, 11, 10, 12, 12], color: '#966638', hardness: 1.1, tool: 'axe', interactive: true },
  [BLOCK.COAL_ORE]: { name: '煤矿石', key: 'coal_ore', tiles: [13, 13, 13, 13, 13, 13], color: '#555b5d', hardness: 2.2, tool: 'pickaxe', tier: 1, drop: 'coal', dropCount: 1 },
  [BLOCK.IRON_ORE]: { name: '铁矿石', key: 'iron_ore', tiles: [14, 14, 14, 14, 14, 14], color: '#8e8174', hardness: 2.6, tool: 'pickaxe', tier: 2, drop: 'iron_ore' },
  [BLOCK.DIAMOND_ORE]: { name: '钻石矿石', key: 'diamond_ore', tiles: [15, 15, 15, 15, 15, 15], color: '#687b80', hardness: 3.2, tool: 'pickaxe', tier: 3, drop: 'diamond' },
  [BLOCK.GLASS]: { name: '玻璃', key: 'glass', tiles: [16, 16, 16, 16, 16, 16], color: '#b8dce1', hardness: 0.3, transparent: true, drop: null },
  [BLOCK.BRICK]: { name: '红砖块', key: 'brick', tiles: [17, 17, 17, 17, 17, 17], color: '#a45743', hardness: 1.9, tool: 'pickaxe', tier: 1 },
  [BLOCK.SANDSTONE]: { name: '砂岩', key: 'sandstone', tiles: [18, 18, 18, 18, 18, 18], color: '#c7b77b', hardness: 1.25, tool: 'pickaxe', tier: 1 },
  [BLOCK.STONE_BRICKS]: { name: '石砖', key: 'stone_bricks', tiles: [19, 19, 19, 19, 19, 19], color: '#7e8484', hardness: 1.7, tool: 'pickaxe', tier: 1 },
  [BLOCK.FURNACE]: { name: '熔炉', key: 'furnace', tiles: [22, 21, 23, 21, 20, 21], color: '#676c6d', hardness: 2.2, tool: 'pickaxe', tier: 1, interactive: true },
  [BLOCK.TORCH]: { name: '火把', key: 'torch', tiles: [24, 24, 24, 24, 24, 24], color: '#ffc95c', hardness: 0.05, solid: false, emissive: true },
  [BLOCK.BEDROCK]: { name: '基岩', key: 'bedrock', tiles: [3, 3, 3, 3, 3, 3], color: '#35393b', hardness: Infinity, unbreakable: true },
  [BLOCK.WHEAT]: { name: '小麦', key: 'wheat', item: false, solid: false, transparent: true, drop: 'wheat', dropCount: 2, extraDrops: [{ id: 'wheat_seeds', count: 1 }], tiles: [27, 27, 27, 27, 27, 27], color: '#c8ae4e', hardness: 0.05 },
  [BLOCK.FARMLAND]: { name: '耕地', key: 'farmland', item: false, tiles: [25, 25, 25, 25, 25, 25], color: '#62452f', hardness: 0.5, tool: 'shovel', drop: 'dirt' },
  [BLOCK.PATH]: { name: '土路', key: 'path', item: false, tiles: [26, 26, 26, 26, 26, 26], color: '#9b885c', hardness: 0.4, tool: 'shovel', drop: 'dirt' },
  [BLOCK.EMERALD_ORE]: { name: '绿宝石矿石', key: 'emerald_ore', tiles: [28, 28, 28, 28, 28, 28], color: '#5c7166', hardness: 3, tool: 'pickaxe', tier: 2, drop: 'emerald' },
  [BLOCK.CHEST]: { name: '箱子', key: 'chest', tiles: [29, 29, 29, 29, 30, 25], hardness: 1.2, tool: 'axe', interactive: true, color: '#9a6c3e' },
  [BLOCK.BED]: { name: '简易床', key: 'bed', tiles: [31, 31, 31, 25, 10, 10], hardness: 0.6, tool: 'axe', interactive: true, color: '#b76550' },
  [BLOCK.ANVIL]: { name: '铁砧', key: 'anvil', tiles: [23, 23, 23, 19, 20, 20], hardness: 2.4, tool: 'pickaxe', tier: 1, interactive: true, color: '#586062' },
  [BLOCK.DOOR]: { name: '橡木门', key: 'door', tiles: [DOOR_TILE, DOOR_TILE, 10, 10, DOOR_TILE, DOOR_TILE], color: '#9a6c3e', hardness: 1.4, tool: 'axe', interactive: true, solid: false },
  [BLOCK.LADDER]: { name: '梯子', key: 'ladder', tiles: [LADDER_TILE, LADDER_TILE, LADDER_TILE, LADDER_TILE, LADDER_TILE, LADDER_TILE], color: '#a77743', hardness: 0.4, tool: 'axe', solid: false, climbable: true },
  [BLOCK.SAPLING]: { name: '橡树树苗', key: 'oak_sapling', tiles: [34, 34, 34, 34, 34, 34], color: '#4f8439', hardness: 0.05, solid: false },
  [BLOCK.FENCE]: { name: '橡木栅栏', key: 'fence', tiles: [10, 10, 10, 10, 10, 10], color: '#9a7046', hardness: 1.1, tool: 'axe', shape: 'fence' },
  [BLOCK.FENCE_GATE]: { name: '橡木栅栏门', key: 'fence_gate', tiles: [10, 10, 10, 10, 10, 10], color: '#9a7046', hardness: 1.1, tool: 'axe', interactive: true, shape: 'gate' },
  [BLOCK.STAIRS]: { name: '橡木楼梯', key: 'stairs', tiles: [10, 10, 10, 10, 10, 10], color: '#b68a55', hardness: 1, tool: 'axe', shape: 'stairs' },
  [BLOCK.SLAB]: { name: '橡木半砖', key: 'slab', tiles: [10, 10, 2, 10, 10, 10], color: '#b68a55', hardness: 0.9, tool: 'axe', shape: 'slab' },
  [BLOCK.BROWN_MUSHROOM]: { name: '棕色蘑菇', key: 'brown_mushroom', tiles: [27, 27, 27, 27, 27, 27], color: '#9a7454', hardness: 0.05, solid: false, transparent: true },
  [BLOCK.RED_MUSHROOM]: { name: '红色蘑菇', key: 'red_mushroom', tiles: [27, 27, 27, 27, 27, 27], color: '#b84f45', hardness: 0.05, solid: false, transparent: true },
  [BLOCK.TRAPDOOR]: { name: '橡木活板门', key: 'trapdoor', tiles: [10, 10, 10, 10, 10, 10], color: '#9a7046', hardness: 1.1, tool: 'axe', interactive: true, shape: 'trapdoor' },
  [BLOCK.COBBLESTONE_STAIRS]: { name: '圆石楼梯', key: 'cobblestone_stairs', tiles: [4, 4, 4, 4, 4, 4], color: '#727779', hardness: 1.9, tool: 'pickaxe', tier: 1, shape: 'stairs' },
  [BLOCK.COBBLESTONE_SLAB]: { name: '圆石半砖', key: 'cobblestone_slab', tiles: [4, 4, 4, 4, 4, 4], color: '#727779', hardness: 1.9, tool: 'pickaxe', tier: 1, shape: 'slab' },
  [BLOCK.STONE_STAIRS]: { name: '石头楼梯', key: 'stone_stairs', tiles: [3, 3, 3, 3, 3, 3], color: '#85898b', hardness: 1.7, tool: 'pickaxe', tier: 1, shape: 'stairs' },
  [BLOCK.STONE_SLAB]: { name: '石头半砖', key: 'stone_slab', tiles: [3, 3, 3, 3, 3, 3], color: '#85898b', hardness: 1.7, tool: 'pickaxe', tier: 1, shape: 'slab' },
  [BLOCK.STONE_BRICK_STAIRS]: { name: '石砖楼梯', key: 'stone_brick_stairs', tiles: [19, 19, 19, 19, 19, 19], color: '#7e8484', hardness: 1.8, tool: 'pickaxe', tier: 1, shape: 'stairs' },
  [BLOCK.STONE_BRICK_SLAB]: { name: '石砖半砖', key: 'stone_brick_slab', tiles: [19, 19, 19, 19, 19, 19], color: '#7e8484', hardness: 1.8, tool: 'pickaxe', tier: 1, shape: 'slab' },
  [BLOCK.SANDSTONE_STAIRS]: { name: '砂岩楼梯', key: 'sandstone_stairs', tiles: [18, 18, 18, 18, 18, 18], color: '#c7b77b', hardness: 1.25, tool: 'pickaxe', tier: 1, shape: 'stairs' },
  [BLOCK.SANDSTONE_SLAB]: { name: '砂岩半砖', key: 'sandstone_slab', tiles: [18, 18, 18, 18, 18, 18], color: '#c7b77b', hardness: 1.25, tool: 'pickaxe', tier: 1, shape: 'slab' },
  [BLOCK.SUGARCANE]: { name: '甘蔗', key: 'sugarcane', tiles: [27, 27, 27, 27, 27, 27], color: '#7fb54b', hardness: 0.05, solid: false, transparent: true },
  [BLOCK.GRAVEL]: { name: '沙砾', key: 'gravel', tiles: [5, 5, 5, 5, 5, 5], color: '#8a8780', hardness: 0.6, tool: 'shovel', extraDrops: [{ id: 'flint', count: 1, chance: 0.25 }] },
  [BLOCK.BIRCH_LOG]: { name: '白桦原木', key: 'birch_log', tiles: [35, 35, 36, 36, 35, 35], color: '#d8d3bd', hardness: 1.25, tool: 'axe' },
  [BLOCK.BIRCH_LEAVES]: { name: '白桦树叶', key: 'birch_leaves', tiles: [37, 37, 37, 37, 37, 37], color: '#6f9b52', hardness: 0.28, tool: 'shears', drop: 'birch_sapling' },
  [BLOCK.BIRCH_PLANKS]: { name: '白桦木板', key: 'birch_planks', tiles: [38, 38, 38, 38, 38, 38], color: '#c8b487', hardness: 1, tool: 'axe' },
  [BLOCK.BIRCH_SAPLING]: { name: '白桦树苗', key: 'birch_sapling', tiles: [39, 39, 39, 39, 39, 39], color: '#6f9b52', hardness: 0.05, solid: false },
  [BLOCK.ENCHANTING_TABLE]: { name: '附魔台', key: 'enchanting_table', tiles: [40, 40, 40, 40, 40, 40], color: '#6d3f8f', hardness: 2.5, tool: 'pickaxe', tier: 1, interactive: true },
  [BLOCK.POTATO]: { name: '马铃薯', key: 'potato', item: false, solid: false, transparent: true, tiles: [27, 27, 27, 27, 27, 27], color: '#b8945c', hardness: 0.05 },
  [BLOCK.HOPPER]: { name: '漏斗', key: 'hopper', tiles: [41, 41, 41, 41, 41, 41], color: '#5d6669', hardness: 2.4, tool: 'pickaxe', tier: 1, interactive: true },
  [BLOCK.RAIL]: { name: '铁轨', key: 'rail', tiles: [42, 42, 42, 42, 42, 42], color: '#9aa3a6', hardness: 0.8, tool: 'pickaxe', tier: 1, solid: false, shape: 'rail' },
  [BLOCK.BROKEN_RAIL]: { name: '断裂铁轨', key: 'broken_rail', tiles: [43, 43, 43, 43, 43, 43], color: '#7b6a56', hardness: 0.8, tool: 'pickaxe', tier: 1, solid: false, shape: 'broken_rail', item: false, drop: null, interactive: true },
};

function isSaplingBlock(id) {
  return id === BLOCK.SAPLING || id === BLOCK.BIRCH_SAPLING;
}

export const FACES = [
  { normal: [1, 0, 0], corners: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], shade: 0.83 },
  { normal: [-1, 0, 0], corners: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], shade: 0.76 },
  { normal: [0, 1, 0], corners: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], shade: 1 },
  { normal: [0, -1, 0], corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], shade: 0.58 },
  { normal: [0, 0, 1], corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], shade: 0.9 },
  { normal: [0, 0, -1], corners: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], shade: 0.72 },
];

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, value) => {
  const t = clamp((value - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

export function hash2(x, z, seed = 0) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263) ^ Math.imul(seed | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

export function hash3(x, y, z, seed = 0) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 1103515245) ^ Math.imul(z | 0, 668265263) ^ Math.imul(seed | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function valueNoise2(x, z, seed) {
  const x0 = Math.floor(x);
  const z0 = Math.floor(z);
  const tx = smoothstep(0, 1, x - x0);
  const tz = smoothstep(0, 1, z - z0);
  const a = hash2(x0, z0, seed);
  const b = hash2(x0 + 1, z0, seed);
  const c = hash2(x0, z0 + 1, seed);
  const d = hash2(x0 + 1, z0 + 1, seed);
  return lerp(lerp(a, b, tx), lerp(c, d, tx), tz);
}

function valueNoise3(x, y, z, seed) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const z0 = Math.floor(z);
  const tx = smoothstep(0, 1, x - x0);
  const ty = smoothstep(0, 1, y - y0);
  const tz = smoothstep(0, 1, z - z0);
  const sample = (dx, dy, dz) => hash3(x0 + dx, y0 + dy, z0 + dz, seed);
  const x00 = lerp(sample(0, 0, 0), sample(1, 0, 0), tx);
  const x10 = lerp(sample(0, 1, 0), sample(1, 1, 0), tx);
  const x01 = lerp(sample(0, 0, 1), sample(1, 0, 1), tx);
  const x11 = lerp(sample(0, 1, 1), sample(1, 1, 1), tx);
  return lerp(lerp(x00, x10, ty), lerp(x01, x11, ty), tz);
}

function fbm2(x, z, seed) {
  let total = 0;
  let amplitude = 0.55;
  let frequency = 1;
  let normalization = 0;
  for (let octave = 0; octave < 5; octave++) {
    total += valueNoise2(x * frequency, z * frequency, seed + octave * 1013) * amplitude;
    normalization += amplitude;
    amplitude *= 0.5;
    frequency *= 2;
  }
  return total / normalization;
}

function createNoiseField(startX, startZ, seed, scaleX, scaleY, scaleZ) {
  const step = 4;
  const minX = startX - step;
  const minY = -step;
  const minZ = startZ - step;
  const width = Math.ceil((CHUNK_SIZE + step * 2) / step) + 1;
  const height = Math.ceil((WORLD_HEIGHT + step * 2) / step) + 1;
  const field = new Float32Array(width * width * height);
  for (let iy = 0; iy < height; iy++) {
    for (let iz = 0; iz < width; iz++) {
      for (let ix = 0; ix < width; ix++) {
        field[(iy * width + iz) * width + ix] = valueNoise3(
          (minX + ix * step) / scaleX,
          (minY + iy * step) / scaleY,
          (minZ + iz * step) / scaleZ,
          seed,
        );
      }
    }
  }
  return { field, width, height, minX, minY, minZ, step };
}

function sampleNoiseField(source, x, y, z) {
  const { field, width, height, minX, minY, minZ, step } = source;
  const gx = clamp((x - minX) / step, 0, width - 1.001);
  const gy = clamp((y - minY) / step, 0, height - 1.001);
  const gz = clamp((z - minZ) / step, 0, width - 1.001);
  const ix = Math.floor(gx);
  const iy = Math.floor(gy);
  const iz = Math.floor(gz);
  const tx = gx - ix;
  const ty = gy - iy;
  const tz = gz - iz;
  const at = (dx, dy, dz) => field[((iy + dy) * width + iz + dz) * width + ix + dx];
  const x00 = lerp(at(0, 0, 0), at(1, 0, 0), tx);
  const x10 = lerp(at(0, 1, 0), at(1, 1, 0), tx);
  const x01 = lerp(at(0, 0, 1), at(1, 0, 1), tx);
  const x11 = lerp(at(0, 1, 1), at(1, 1, 1), tx);
  return lerp(lerp(x00, x10, ty), lerp(x01, x11, ty), tz);
}

function rotateHousePoint(u, v, width, depth, rotation) {
  if (rotation === 1) return [depth - 1 - v, u];
  if (rotation === 2) return [width - 1 - u, depth - 1 - v];
  if (rotation === 3) return [v, width - 1 - u];
  return [u, v];
}

function distanceToSegment(x, z, ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const lengthSq = dx * dx + dz * dz;
  const t = lengthSq ? clamp(((x - ax) * dx + (z - az) * dz) / lengthSq, 0, 1) : 0;
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
}

function setPixel(ctx, x, y, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, 1, 1);
}

function noisyFill(ctx, x0, y0, base, variance, seed, count = 32) {
  ctx.fillStyle = base;
  ctx.fillRect(x0, y0, 32, 32);
  const color = new THREE.Color(base);
  for (let i = 0; i < count * 8; i++) {
    const shade = (hash2(i, seed, x0 + y0) - 0.5) * variance;
    const c = color.clone().offsetHSL(0, 0, shade);
    setPixel(ctx, x0 + Math.floor(hash2(i, seed, 3) * 32), y0 + Math.floor(hash2(i, seed, 7) * 32), `#${c.getHexString()}`);
  }
}

export function createAtlasTexture() {
  const tileSize = 32;
  const columns = ATLAS_COLUMNS;
  const rows = ATLAS_ROWS;
  const canvas = document.createElement('canvas');
  canvas.width = columns * tileSize;
  canvas.height = rows * tileSize;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const tile = (index, draw) => {
    const x = (index % columns) * tileSize;
    const y = Math.floor(index / columns) * tileSize;
    ctx.save();
    ctx.translate(x, y);
    draw();
    ctx.restore();
  };

  tile(0, () => noisyFill(ctx, 0, 0, '#699b43', 0.12, 1, 45));
  tile(1, () => {
    noisyFill(ctx, 0, 0, '#886145', 0.13, 2, 35);
    ctx.fillStyle = '#63953e';
    ctx.fillRect(0, 0, 32, 7);
    for (let x = 0; x < 32; x++) {
      const depth = 3 + Math.floor(hash2(x, 2, 9) * 6);
      ctx.fillStyle = x % 3 ? '#6b9b45' : '#547f36';
      ctx.fillRect(x, 5, 1, depth);
    }
  });
  tile(2, () => noisyFill(ctx, 0, 0, '#886145', 0.16, 3, 42));
  tile(3, () => noisyFill(ctx, 0, 0, '#85898a', 0.09, 4, 30));
  tile(4, () => {
    noisyFill(ctx, 0, 0, '#62696b', 0.08, 5, 22);
    ctx.strokeStyle = '#454b4d';
    ctx.lineWidth = 2;
    for (let y = 0; y < 32; y += 8) {
      for (let x = (y % 16 ? -4 : 0); x < 32; x += 12) {
        ctx.strokeRect(x + 1, y + 1, 10, 6);
        ctx.fillStyle = '#929798';
        ctx.fillRect(x + 3, y + 2, 6, 2);
      }
    }
  });
  tile(5, () => noisyFill(ctx, 0, 0, '#d9cc94', 0.07, 6, 26));
  tile(6, () => {
    ctx.fillStyle = '#3d83bd';
    ctx.fillRect(0, 0, 32, 32);
    for (let y = 2; y < 32; y += 7) {
      ctx.fillStyle = '#65a5d2';
      ctx.fillRect((y * 3) % 18, y, 12, 1);
      ctx.fillStyle = '#2f6fa9';
      ctx.fillRect((y * 5) % 22, y + 2, 9, 1);
    }
  });
  tile(7, () => {
    noisyFill(ctx, 0, 0, '#aa8151', 0.06, 7, 18);
    ctx.strokeStyle = '#765231';
    ctx.lineWidth = 2;
    for (let r = 4; r < 17; r += 5) ctx.strokeRect(16 - r, 16 - r, r * 2, r * 2);
    ctx.fillStyle = '#765231';
    ctx.fillRect(14, 14, 4, 4);
  });
  tile(8, () => {
    noisyFill(ctx, 0, 0, '#6f4d32', 0.12, 8, 28);
    for (let x = 2; x < 32; x += 7) {
      ctx.fillStyle = x % 2 ? '#8a6542' : '#563b28';
      ctx.fillRect(x, 0, 2, 32);
    }
  });
  tile(9, () => {
    noisyFill(ctx, 0, 0, '#477b36', 0.2, 9, 60);
    ctx.clearRect(4, 5, 3, 3);
    ctx.clearRect(22, 10, 2, 3);
    ctx.clearRect(12, 24, 3, 2);
    ctx.clearRect(27, 26, 3, 3);
  });
  tile(10, () => {
    noisyFill(ctx, 0, 0, '#b58a54', 0.08, 10, 24);
    ctx.fillStyle = '#805e37';
    for (let y = 7; y < 32; y += 8) ctx.fillRect(0, y, 32, 1);
    ctx.fillRect(9, 0, 1, 7);
    ctx.fillRect(24, 8, 1, 7);
    ctx.fillRect(15, 16, 1, 7);
    ctx.fillRect(5, 24, 1, 8);
  });
  tile(11, () => {
    noisyFill(ctx, 0, 0, '#a97743', 0.08, 11, 20);
    ctx.strokeStyle = '#5c4028';
    ctx.lineWidth = 2;
    ctx.strokeRect(2, 2, 28, 28);
    ctx.beginPath();
    ctx.moveTo(2, 2); ctx.lineTo(30, 30);
    ctx.moveTo(30, 2); ctx.lineTo(2, 30);
    ctx.stroke();
    ctx.fillStyle = '#c39a62';
    ctx.fillRect(4, 4, 8, 3);
    ctx.fillRect(20, 4, 8, 3);
    ctx.fillRect(4, 25, 8, 3);
    ctx.fillRect(20, 25, 8, 3);
  });
  tile(12, () => {
    noisyFill(ctx, 0, 0, '#9a6c3e', 0.1, 12, 20);
    ctx.fillStyle = '#5d432b';
    ctx.fillRect(3, 4, 26, 5);
    ctx.fillRect(3, 26, 26, 4);
    ctx.fillRect(5, 12, 4, 14);
    ctx.fillRect(23, 12, 4, 14);
    ctx.fillStyle = '#c8c1aa';
    ctx.fillRect(10, 10, 12, 4);
    ctx.fillStyle = '#6a4b31';
    ctx.fillRect(15, 14, 3, 11);
  });
  const ore = (index, colorA, colorB, seed) => tile(index, () => {
    noisyFill(ctx, 0, 0, '#85898a', 0.09, seed, 25);
    const spots = [[5, 6], [19, 4], [11, 15], [24, 18], [6, 24], [20, 27]];
    spots.forEach(([x, y], i) => {
      ctx.fillStyle = i % 2 ? colorA : colorB;
      ctx.fillRect(x, y, 5, 4);
      ctx.fillRect(x + 1, y - 2, 3, 2);
      ctx.fillStyle = '#d6dedc';
      ctx.fillRect(x + 1, y, 2, 1);
    });
  });
  ore(13, '#292d2f', '#414648', 13);
  ore(14, '#b58c70', '#d3ae8c', 14);
  ore(15, '#4fd1ce', '#9af4e8', 15);
  ore(28, '#1ea45b', '#52ed8b', 28);
  tile(16, () => {
    ctx.clearRect(0, 0, 32, 32);
    ctx.fillStyle = 'rgba(194,232,238,0.18)';
    ctx.fillRect(0, 0, 32, 32);
    ctx.fillStyle = 'rgba(216,247,250,0.8)';
    ctx.fillRect(0, 0, 32, 2);
    ctx.fillRect(0, 30, 32, 2);
    ctx.fillRect(0, 0, 2, 32);
    ctx.fillRect(30, 0, 2, 32);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillRect(5, 5, 2, 10);
    ctx.fillRect(7, 5, 6, 2);
  });
  tile(17, () => {
    ctx.fillStyle = '#b76550';
    ctx.fillRect(0, 0, 32, 32);
    ctx.fillStyle = '#c5b7a4';
    for (let y = 3; y < 32; y += 8) {
      ctx.fillRect(0, y, 32, 2);
      for (let x = (y % 16 ? 4 : 12); x < 32; x += 16) ctx.fillRect(x, y - 6, 2, 6);
    }
  });
  tile(18, () => {
    noisyFill(ctx, 0, 0, '#cbbb80', 0.06, 18, 18);
    ctx.fillStyle = '#aa9861';
    ctx.fillRect(0, 5, 32, 2);
    ctx.fillRect(0, 23, 32, 2);
    ctx.fillStyle = '#dacb94';
    ctx.fillRect(0, 7, 32, 3);
    ctx.fillRect(0, 25, 32, 3);
  });
  tile(19, () => {
    noisyFill(ctx, 0, 0, '#7e8484', 0.08, 19, 20);
    ctx.strokeStyle = '#565d5e';
    ctx.lineWidth = 2;
    for (let y = 0; y < 32; y += 16) {
      for (let x = (y ? -8 : 0); x < 32; x += 16) ctx.strokeRect(x + 1, y + 1, 14, 14);
    }
  });
  tile(20, () => {
    noisyFill(ctx, 0, 0, '#6b7071', 0.08, 20, 20);
    ctx.fillStyle = '#303637';
    ctx.fillRect(5, 7, 22, 18);
    ctx.fillStyle = '#151b1c';
    ctx.fillRect(8, 13, 16, 12);
    ctx.fillStyle = '#a76b3d';
    ctx.fillRect(10, 17, 12, 3);
    ctx.fillStyle = '#e49a43';
    ctx.fillRect(12, 18, 8, 4);
  });
  tile(21, () => {
    noisyFill(ctx, 0, 0, '#6b7071', 0.1, 21, 22);
    ctx.fillStyle = '#505657';
    ctx.fillRect(3, 3, 26, 4);
    ctx.fillRect(3, 25, 26, 4);
  });
  tile(22, () => {
    noisyFill(ctx, 0, 0, '#6b7071', 0.08, 22, 20);
    ctx.strokeStyle = '#464c4d';
    ctx.lineWidth = 3;
    ctx.strokeRect(4, 4, 24, 24);
    ctx.strokeRect(10, 10, 12, 12);
  });
  tile(23, () => noisyFill(ctx, 0, 0, '#686d6e', 0.08, 23, 22));
  tile(24, () => {
    ctx.clearRect(0, 0, 32, 32);
    ctx.fillStyle = '#765033';
    ctx.fillRect(13, 10, 6, 22);
    ctx.fillStyle = '#a27543';
    ctx.fillRect(14, 10, 2, 22);
    ctx.fillStyle = '#ffcf55';
    ctx.fillRect(10, 5, 12, 8);
    ctx.fillStyle = '#fff0a3';
    ctx.fillRect(13, 3, 6, 7);
    ctx.fillStyle = '#f18c32';
    ctx.fillRect(12, 10, 8, 3);
  });
  tile(25, () => {
    noisyFill(ctx, 0, 0, '#654832', 0.1, 25, 24);
    ctx.fillStyle = '#493425';
    for (let x = 3; x < 32; x += 8) ctx.fillRect(x, 0, 2, 32);
  });
  tile(26, () => {
    noisyFill(ctx, 0, 0, '#9b8b61', 0.13, 26, 35);
    ctx.fillStyle = '#7e714e';
    ctx.fillRect(5, 7, 6, 4);
    ctx.fillRect(21, 19, 7, 3);
    ctx.fillRect(12, 26, 4, 3);
  });
  tile(27, () => {
    ctx.clearRect(0, 0, 32, 32);
    ctx.fillStyle = '#b69b43';
    ctx.fillRect(15, 7, 2, 25);
    for (let y = 9; y < 27; y += 5) {
      ctx.fillRect(10, y, 5, 3);
      ctx.fillRect(17, y - 2, 5, 3);
      ctx.fillStyle = '#dfc764';
      ctx.fillRect(10, y, 4, 1);
      ctx.fillRect(18, y - 2, 4, 1);
      ctx.fillStyle = '#b69b43';
    }
  });
  tile(29, () => {
    noisyFill(ctx, 0, 0, '#9a6c3e', 0.1, 29, 24);
    ctx.fillStyle = '#5d432b';
    ctx.fillRect(0, 0, 32, 4);
    ctx.fillRect(0, 27, 32, 5);
    ctx.fillRect(0, 0, 3, 32);
    ctx.fillRect(29, 0, 3, 32);
  });
  tile(30, () => {
    noisyFill(ctx, 0, 0, '#9a6c3e', 0.1, 30, 24);
    ctx.fillStyle = '#5d432b';
    ctx.fillRect(0, 0, 32, 4);
    ctx.fillRect(0, 12, 32, 3);
    ctx.fillRect(0, 28, 32, 4);
    ctx.fillStyle = '#d8c27a';
    ctx.fillRect(13, 7, 6, 5);
  });
  tile(31, () => {
    noisyFill(ctx, 0, 0, '#b76550', 0.08, 31, 20);
    ctx.fillStyle = '#e7ddc8';
    ctx.fillRect(3, 7, 26, 18);
    ctx.fillStyle = '#8e4c3d';
    ctx.fillRect(3, 22, 26, 3);
  });
  tile(DOOR_TILE, () => {
    noisyFill(ctx, 0, 0, '#9a6c3e', 0.1, 32, 24);
    ctx.fillStyle = '#5d432b';
    ctx.fillRect(0, 0, 32, 3);
    ctx.fillRect(0, 29, 32, 3);
    ctx.fillRect(0, 0, 3, 32);
    ctx.fillRect(29, 0, 3, 32);
    ctx.fillRect(15, 3, 2, 26);
    ctx.strokeStyle = '#6f4d2e';
    ctx.lineWidth = 2;
    ctx.strokeRect(6, 7, 7, 8);
    ctx.strokeRect(19, 7, 7, 8);
    ctx.strokeRect(6, 19, 7, 7);
    ctx.strokeRect(19, 19, 7, 7);
    ctx.fillStyle = '#d8c27a';
    ctx.fillRect(24, 16, 4, 5);
    ctx.fillStyle = '#493425';
    ctx.fillRect(23, 17, 2, 3);
  });
  tile(LADDER_TILE, () => {
    ctx.clearRect(0, 0, 32, 32);
    ctx.fillStyle = '#654832';
    ctx.fillRect(5, 0, 5, 32);
    ctx.fillRect(22, 0, 5, 32);
    ctx.fillStyle = '#b1844e';
    ctx.fillRect(6, 0, 2, 32);
    ctx.fillRect(23, 0, 2, 32);
    ctx.fillStyle = '#8a6238';
    for (let y = 5; y < 32; y += 7) ctx.fillRect(8, y, 16, 4);
    ctx.fillStyle = '#d0a568';
    for (let y = 5; y < 32; y += 7) ctx.fillRect(8, y, 16, 1);
  });
  tile(34, () => {
    noisyFill(ctx, 0, 0, '#4f8439', 0.1, 34, 18);
    ctx.fillStyle = '#765033';
    ctx.fillRect(14, 17, 4, 15);
    ctx.fillStyle = '#6aa348';
    ctx.fillRect(7, 9, 18, 12);
    ctx.fillRect(12, 5, 10, 17);
    ctx.fillStyle = '#8cbd62';
    ctx.fillRect(10, 8, 8, 5);
  });
  tile(35, () => {
    noisyFill(ctx, 0, 0, '#d8d3bd', 0.08, 35, 22);
    ctx.fillStyle = '#4a4a43';
    for (const [x, y, w] of [[3, 6, 7], [18, 3, 4], [9, 17, 8], [24, 24, 5], [2, 27, 6]]) ctx.fillRect(x, y, w, 2);
  });
  tile(36, () => {
    noisyFill(ctx, 0, 0, '#c8b98f', 0.08, 36, 20);
    ctx.strokeStyle = '#8d7c58';
    ctx.lineWidth = 2;
    for (let r = 4; r < 17; r += 5) ctx.strokeRect(16 - r, 16 - r, r * 2, r * 2);
  });
  tile(37, () => {
    noisyFill(ctx, 0, 0, '#6f9b52', 0.18, 37, 55);
    ctx.clearRect(4, 5, 3, 3);
    ctx.clearRect(22, 10, 2, 3);
    ctx.clearRect(12, 24, 3, 2);
    ctx.clearRect(27, 26, 3, 3);
  });
  tile(38, () => {
    noisyFill(ctx, 0, 0, '#c8b487', 0.08, 38, 24);
    ctx.fillStyle = '#9b825b';
    for (let y = 7; y < 32; y += 8) ctx.fillRect(0, y, 32, 1);
    ctx.fillRect(9, 0, 1, 7);
    ctx.fillRect(24, 8, 1, 7);
    ctx.fillRect(15, 16, 1, 7);
    ctx.fillRect(5, 24, 1, 8);
  });
  tile(39, () => {
    noisyFill(ctx, 0, 0, '#6f9b52', 0.12, 39, 20);
    ctx.fillStyle = '#765033';
    ctx.fillRect(14, 17, 4, 15);
    ctx.fillStyle = '#82ad61';
    ctx.fillRect(7, 9, 18, 12);
    ctx.fillRect(12, 5, 10, 17);
    ctx.fillStyle = '#a4c67b';
    ctx.fillRect(10, 8, 8, 5);
  });
  tile(40, () => {
    noisyFill(ctx, 0, 0, '#2c2138', 0.12, 40, 24);
    ctx.strokeStyle = '#8d5bb5';
    ctx.lineWidth = 3;
    ctx.strokeRect(4, 4, 24, 24);
    ctx.beginPath();
    ctx.moveTo(16, 7); ctx.lineTo(23, 16); ctx.lineTo(16, 25); ctx.lineTo(9, 16); ctx.closePath(); ctx.stroke();
    ctx.fillStyle = '#c792ff';
    ctx.fillRect(14, 14, 4, 4);
  });
  tile(41, () => {
    noisyFill(ctx, 0, 0, '#5d6669', 0.12, 41, 24);
    ctx.fillStyle = '#252c2e';
    ctx.fillRect(5, 5, 22, 22);
    ctx.fillStyle = '#899397';
    ctx.fillRect(7, 7, 18, 4);
    ctx.fillRect(7, 21, 18, 4);
    ctx.fillStyle = '#4b5457';
    ctx.fillRect(10, 13, 12, 6);
  });
  tile(42, () => {
    ctx.clearRect(0, 0, 32, 32);
    ctx.fillStyle = '#5b4a35';
    for (let x = 3; x < 32; x += 7) ctx.fillRect(x, 0, 3, 32);
    ctx.fillStyle = '#aab3b5';
    ctx.fillRect(0, 6, 32, 4);
    ctx.fillRect(0, 22, 32, 4);
    ctx.fillStyle = '#e0e5e5';
    ctx.fillRect(0, 6, 32, 1);
    ctx.fillRect(0, 22, 32, 1);
  });
  tile(43, () => {
    ctx.clearRect(0, 0, 32, 32);
    ctx.fillStyle = '#5b4a35';
    for (let x = 3; x < 32; x += 7) ctx.fillRect(x, 0, 3, 32);
    ctx.fillStyle = '#9b805e';
    ctx.fillRect(0, 6, 13, 4);
    ctx.fillRect(19, 22, 13, 4);
    ctx.fillRect(15, 10, 4, 5);
    ctx.fillRect(12, 18, 5, 4);
    ctx.fillStyle = '#d0b078';
    ctx.fillRect(0, 6, 13, 1);
    ctx.fillRect(19, 22, 13, 1);
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  return texture;
}

function createDecorationTexture(flower = false) {
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = '#4f8439';
  ctx.fillRect(14, 12, 3, 18);
  ctx.fillRect(9, 19, 5, 3);
  ctx.fillRect(18, 16, 5, 3);
  if (flower === 'brown_mushroom' || flower === 'red_mushroom') {
    ctx.fillStyle = '#d8c7a5';
    ctx.fillRect(13, 15, 6, 15);
    ctx.fillStyle = flower === 'brown_mushroom' ? '#8b684c' : '#b84f45';
    ctx.fillRect(7, 7, 18, 11);
    ctx.fillRect(10, 4, 12, 5);
    ctx.fillStyle = flower === 'brown_mushroom' ? '#b08a66' : '#dc7768';
    ctx.fillRect(10, 7, 5, 3);
    ctx.fillRect(20, 10, 4, 3);
  } else if (flower === 'sugarcane') {
    ctx.fillStyle = '#527d35';
    ctx.fillRect(8, 0, 7, 32);
    ctx.fillRect(19, 0, 7, 32);
    ctx.fillStyle = '#8fb653';
    ctx.fillRect(9, 0, 4, 32);
    ctx.fillRect(20, 0, 4, 32);
    ctx.fillStyle = '#c2db79';
    ctx.fillRect(9, 0, 2, 32);
    ctx.fillRect(20, 0, 2, 32);
    ctx.fillStyle = '#668f3e';
    for (const x of [7, 18]) {
      ctx.fillRect(x, 0, 9, 2);
      ctx.fillRect(x, 15, 9, 2);
      ctx.fillRect(x, 30, 9, 2);
    }
    ctx.fillStyle = '#d7e89a';
    ctx.fillRect(8, 1, 7, 1);
    ctx.fillRect(19, 16, 7, 1);
    ctx.fillStyle = '#47752f';
    ctx.fillRect(4, 4, 5, 2);
    ctx.fillRect(2, 6, 4, 2);
    ctx.fillRect(0, 8, 3, 2);
    ctx.fillRect(23, 10, 5, 2);
    ctx.fillRect(27, 12, 4, 2);
    ctx.fillRect(30, 14, 2, 2);
    ctx.fillStyle = '#79a947';
    ctx.fillRect(12, 22, 5, 2);
    ctx.fillRect(15, 24, 4, 2);
  } else if (flower === 'potato_sprout') {
    ctx.fillStyle = '#477a38';
    ctx.fillRect(15, 15, 3, 16);
    ctx.fillRect(10, 12, 6, 3);
    ctx.fillRect(18, 9, 7, 3);
    ctx.fillStyle = '#78ad4d';
    ctx.fillRect(11, 11, 4, 2);
    ctx.fillRect(19, 8, 5, 2);
    ctx.fillRect(16, 17, 1, 12);
  } else if (flower === 'potato_leaf') {
    ctx.fillStyle = '#416f34';
    ctx.fillRect(15, 9, 3, 22);
    ctx.fillRect(7, 12, 8, 4);
    ctx.fillRect(18, 8, 9, 4);
    ctx.fillRect(9, 18, 7, 4);
    ctx.fillRect(19, 16, 8, 4);
    ctx.fillStyle = '#6fa244';
    ctx.fillRect(8, 12, 5, 2);
    ctx.fillRect(19, 8, 6, 2);
    ctx.fillRect(10, 18, 5, 2);
    ctx.fillRect(20, 16, 5, 2);
  } else if (flower === 'potato') {
    ctx.fillStyle = '#355f31';
    ctx.fillRect(15, 5, 3, 26);
    ctx.fillRect(8, 9, 7, 4);
    ctx.fillRect(18, 6, 8, 4);
    ctx.fillRect(5, 15, 9, 4);
    ctx.fillRect(19, 13, 9, 4);
    ctx.fillRect(9, 20, 8, 4);
    ctx.fillRect(18, 19, 8, 4);
    ctx.fillStyle = '#65983f';
    ctx.fillRect(9, 9, 5, 2);
    ctx.fillRect(19, 6, 5, 2);
    ctx.fillRect(6, 15, 6, 2);
    ctx.fillRect(20, 13, 6, 2);
    ctx.fillRect(10, 20, 5, 2);
    ctx.fillRect(19, 19, 5, 2);
    ctx.fillStyle = '#8bb654';
    ctx.fillRect(16, 7, 1, 20);
    ctx.fillRect(12, 11, 3, 2);
    ctx.fillRect(22, 15, 3, 2);
  } else if (flower === 'wheat') {
    ctx.fillStyle = '#b69b43';
    ctx.fillRect(14, 7, 3, 25);
    for (let y = 9; y < 28; y += 5) {
      ctx.fillRect(9, y, 6, 3);
      ctx.fillRect(17, y - 2, 6, 3);
      ctx.fillStyle = '#dfc764';
      ctx.fillRect(9, y, 5, 1);
      ctx.fillRect(17, y - 2, 5, 1);
      ctx.fillStyle = '#b69b43';
    }
  } else if (flower === 'seedling') {
    ctx.fillStyle = '#69a844';
    ctx.fillRect(13, 14, 4, 16);
    ctx.fillRect(8, 17, 6, 4);
    ctx.fillRect(18, 14, 5, 4);
  } else if (flower) {
    ctx.fillStyle = '#f1c74d';
    ctx.fillRect(11, 6, 9, 9);
    ctx.fillStyle = '#f8f1c2';
    ctx.fillRect(14, 9, 3, 3);
    ctx.fillStyle = '#e47c61';
    ctx.fillRect(8, 9, 3, 3);
    ctx.fillRect(20, 9, 3, 3);
  } else {
    ctx.fillStyle = '#3f7634';
    ctx.fillRect(5, 25, 7, 6);
    ctx.fillRect(12, 27, 9, 4);
    ctx.fillRect(21, 24, 7, 7);
    ctx.fillRect(8, 20, 4, 8);
    ctx.fillRect(15, 18, 4, 10);
    ctx.fillRect(22, 19, 4, 7);
    ctx.fillStyle = '#669d43';
    ctx.fillRect(7, 17, 4, 10);
    ctx.fillRect(11, 13, 4, 12);
    ctx.fillRect(16, 10, 4, 15);
    ctx.fillRect(21, 14, 4, 11);
    ctx.fillRect(25, 18, 3, 8);
    ctx.fillStyle = '#91b955';
    ctx.fillRect(8, 15, 2, 7);
    ctx.fillRect(17, 9, 2, 9);
    ctx.fillRect(22, 13, 2, 7);
    ctx.fillRect(26, 18, 1, 5);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  return texture;
}

export class VoxelWorld {
  constructor(scene, seed, day = 1) {
    this.scene = scene;
    this.seed = seed;
    this.day = Math.max(1, Math.floor(day) || 1);
    this.chunks = new Map();
    this.edits = new Map();
    this.editsByChunk = new Map();
    this.doorStates = new Map();
    this.blockStates = new Map();
    this.activeWater = new Map();
    this.waterTimer = 0;
    this.cropGrowth = new Map();
    this.caneGrowth = new Map();
    this.saplingGrowth = new Map();
    this.chunkCenter = null;
    this.desiredChunks = [];
    this.pendingChunks = [];
    this.villageCache = new Map();
    this.group = new THREE.Group();
    this.group.name = 'voxel-world';
    this.scene.add(this.group);
    this.atlas = createAtlasTexture();
    this.opaqueMaterial = new THREE.MeshStandardMaterial({ map: this.atlas, vertexColors: true, roughness: 0.94, metalness: 0, alphaTest: 0.45 });
    this.transparentMaterial = new THREE.MeshStandardMaterial({ map: this.atlas, vertexColors: true, roughness: 0.45, transparent: true, opacity: 0.82, depthWrite: false, alphaTest: 0.02, side: THREE.DoubleSide });
    this.decorationGeometry = this.createDecorationGeometry();
    this.caneGeometry = this.createDecorationGeometry(0.72, 1);
    this.decorationMaterials = [false, true, 'wheat', 'seedling', 'brown_mushroom', 'red_mushroom', 'sugarcane', 'potato', 'potato_sprout', 'potato_leaf'].map((flower) => new THREE.MeshLambertMaterial({
      map: createDecorationTexture(flower),
      alphaTest: 0.5,
      side: THREE.DoubleSide,
    }));
    this.doorMaterial = new THREE.MeshStandardMaterial({ map: this.atlas, roughness: 0.9, metalness: 0, alphaTest: 0.45 });
    this.ladderMaterial = new THREE.MeshLambertMaterial({ map: this.atlas, alphaTest: 0.5, side: THREE.DoubleSide });
    this.doorGeometry = this.createDoorGeometry();
    this.ladderGeometry = this.createLadderGeometry();
    this.shapeMaterial = new THREE.MeshStandardMaterial({ map: this.atlas, roughness: 0.9, alphaTest: 0.45 });
    this.slabGeometries = new Map();
    this.stairsGeometries = new Map();
    for (const id of [BLOCK.SLAB, BLOCK.COBBLESTONE_SLAB, BLOCK.STONE_SLAB, BLOCK.STONE_BRICK_SLAB, BLOCK.SANDSTONE_SLAB]) {
      this.slabGeometries.set(id, this.createBoxShapeGeometry([[0, 0.25, 0, 1, 0.5, 1]], BLOCKS[id].tiles[0]));
    }
    const fenceParts = [];
    for (const [x, z] of [[0.125, 0.125], [0.625, 0.125], [0.125, 0.625], [0.625, 0.625]]) fenceParts.push([x, 0.75, z, 0.25, 1.5, 0.25]);
    for (const y of [0.5, 1]) fenceParts.push([0.125, y, 0.125, 0.75, 0.25, 0.75]);
    this.fenceGeometry = this.createBoxShapeGeometry(fenceParts);
    this.fenceGateGeometry = this.createBoxShapeGeometry([[-0.4375, 0.6875, -0.0625, 0.875, 1.375, 0.125]]);
    for (const id of [BLOCK.STAIRS, BLOCK.COBBLESTONE_STAIRS, BLOCK.STONE_STAIRS, BLOCK.STONE_BRICK_STAIRS, BLOCK.SANDSTONE_STAIRS]) {
      this.stairsGeometries.set(id, [0, 1, 2, 3].map((facing) => this.createBoxShapeGeometry([
        [0, 0.25, 0, 1, 0.5, 1],
        ...(facing === 0 ? [[0, 0.75, 0, 1, 0.5, 0.5]] : facing === 1 ? [[0.5, 0.75, 0, 0.5, 0.5, 1]] : facing === 2 ? [[0, 0.75, 0.5, 1, 0.5, 0.5]] : [[0, 0.75, 0, 0.5, 0.5, 1]]),
      ], BLOCKS[id].tiles[0])));
    }
    this.trapdoorGeometry = this.createBoxShapeGeometry([[0, 0.0625, 0, 1, 0.125, 1]], 10);
    this.railGeometry = this.createBoxShapeGeometry([[0, 0.03125, 0, 1, 0.0625, 1]], 42);
    this.brokenRailGeometry = this.createBoxShapeGeometry([[0, 0.03125, 0, 1, 0.0625, 1]], 43);
    this.hopperMarkerGeometry = new THREE.BoxGeometry(0.12, 0.045, 0.46);
    this.hopperDownMarkerGeometry = new THREE.BoxGeometry(0.22, 0.045, 0.22);
    this.hopperMarkerMaterial = new THREE.MeshLambertMaterial({ color: '#20282a' });
    this.sharedGeometries = new Set([
      this.decorationGeometry, this.caneGeometry, this.doorGeometry, this.ladderGeometry, this.fenceGeometry, this.fenceGateGeometry, this.trapdoorGeometry, this.railGeometry, this.brokenRailGeometry, this.hopperMarkerGeometry, this.hopperDownMarkerGeometry,
      ...this.slabGeometries.values(), ...this.stairsGeometries.values().flatMap((list) => list),
    ]);
    this.villagerGroup = new THREE.Group();
    this.villagerGroup.name = 'villagers';
    this.group.add(this.villagerGroup);
    this.villagers = new Map();
    this.villagerStates = new Map();
    this.quest = createVillageQuest();
    this.constructionPreview = null;
    this.constructionConflict = null;
    this.villagerGeometries = {
      head: new THREE.BoxGeometry(0.58, 0.58, 0.58),
      body: new THREE.BoxGeometry(0.62, 0.78, 0.38),
      arm: new THREE.BoxGeometry(0.18, 0.72, 0.2),
      leg: new THREE.BoxGeometry(0.22, 0.48, 0.24),
      nose: new THREE.BoxGeometry(0.16, 0.18, 0.2),
    };
    this.villagerMaterials = {
      skin: new THREE.MeshLambertMaterial({ color: '#b98468' }),
      robe: new THREE.MeshLambertMaterial({ color: '#6a4936' }),
      sleeve: new THREE.MeshLambertMaterial({ color: '#7b5741' }),
      pants: new THREE.MeshLambertMaterial({ color: '#3e3530' }),
    };
  }

  chunkKey(cx, cz) {
    return `${cx},${cz}`;
  }

  chunkCoords(x, z) {
    return [Math.floor(x / CHUNK_SIZE), Math.floor(z / CHUNK_SIZE)];
  }

  index(lx, y, lz) {
    return (y * CHUNK_SIZE + lz) * CHUNK_SIZE + lx;
  }

  inBounds(x, y, z) {
    return Number.isFinite(x) && Number.isFinite(z) && Number.isInteger(y) && y >= 0 && y < WORLD_HEIGHT;
  }

  isChunkLoaded(x, z) {
    const [cx, cz] = this.chunkCoords(x, z);
    return this.chunks.has(this.chunkKey(cx, cz));
  }

  getBlock(x, y, z) {
    x = Math.floor(x); y = Math.floor(y); z = Math.floor(z);
    if (y < 0 || y >= WORLD_HEIGHT) return BLOCK.AIR;
    const [cx, cz] = this.chunkCoords(x, z);
    const chunk = this.chunks.get(this.chunkKey(cx, cz));
    if (!chunk) return BLOCK.AIR;
    return chunk.data[this.index(x - cx * CHUNK_SIZE, y, z - cz * CHUNK_SIZE)];
  }

  setRawBlock(x, y, z, id) {
    x = Math.floor(x); y = Math.floor(y); z = Math.floor(z);
    if (!this.inBounds(x, y, z)) return;
    const [cx, cz] = this.chunkCoords(x, z);
    const chunk = this.chunks.get(this.chunkKey(cx, cz));
    if (chunk) chunk.data[this.index(x - cx * CHUNK_SIZE, y, z - cz * CHUNK_SIZE)] = id;
  }

  inferDoorFacing(x, y, z) {
    const hasFrame = (dx, dz) => {
      const id = this.getBlock(x + dx, y, z + dz);
      return Boolean(id && BLOCKS[id]?.solid !== false);
    };
    if (hasFrame(-1, 0)) return 0;
    if (hasFrame(1, 0)) return 2;
    if (hasFrame(0, -1)) return 1;
    if (hasFrame(0, 1)) return 3;
    return Math.floor(hash2(x, y, z, this.seed + 2801) * 4) % 4;
  }

  doorBaseKey(x, y, z) {
    if (this.getBlock(x, y - 1, z) === BLOCK.DOOR) return `${x},${y - 1},${z}`;
    if (this.getBlock(x, y + 1, z) === BLOCK.DOOR) return `${x},${y},${z}`;
    return `${x},${y},${z}`;
  }

  getDoorPair(x, y, z) {
    if (this.getBlock(x, y + 1, z) === BLOCK.DOOR) return [{ x, y, z }, { x, y: y + 1, z }];
    if (this.getBlock(x, y - 1, z) === BLOCK.DOOR) return [{ x, y: y - 1, z }, { x, y, z }];
    return [{ x, y, z }];
  }

  getDoorState(x, y, z, overrideDoor = null) {
    if (overrideDoor !== null && overrideDoor !== undefined) {
      if (typeof overrideDoor === 'boolean') return { open: overrideDoor, facing: 0 };
      if (typeof overrideDoor.open === 'boolean') {
        const facing = Number.isInteger(overrideDoor.facing) && overrideDoor.facing >= 0 && overrideDoor.facing <= 3 ? overrideDoor.facing : 0;
        return { open: overrideDoor.open, facing };
      }
    }
    x = Math.floor(x); y = Math.floor(y); z = Math.floor(z);
    const key = this.doorBaseKey(x, y, z);
    let state = this.doorStates.get(key);
    if (!state) {
      state = { open: false, facing: this.inferDoorFacing(x, y, z) };
      this.doorStates.set(key, state);
    }
    return state;
  }

  isDoorClosed(x, y, z, overrideDoor = null) {
    x = Math.floor(x); y = Math.floor(y); z = Math.floor(z);
    return this.getBlock(x, y, z) === BLOCK.DOOR && !this.getDoorState(x, y, z, overrideDoor).open;
  }

  getBlockState(x, y, z, overrideState = null) {
    if (overrideState) {
      return { facing: Number.isInteger(overrideState.facing) ? overrideState.facing & 3 : 0, open: overrideState.open === true, output: overrideState.output === 'horizontal' ? 'horizontal' : 'down' };
    }
    const key = `${x},${y},${z}`;
    if (!this.blockStates.has(key)) this.blockStates.set(key, { facing: Math.floor(hash2(x, z, this.seed + 920) * 4), open: false, output: 'down' });
    return this.blockStates.get(key);
  }

  toggleBlockState(x, y, z) {
    if (![BLOCK.FENCE_GATE, BLOCK.STAIRS, BLOCK.TRAPDOOR].includes(this.getBlock(x, y, z))) return null;
    const state = this.getBlockState(x, y, z);
    if (this.getBlock(x, y, z) === BLOCK.FENCE_GATE) state.open = !state.open;
    else if (this.getBlock(x, y, z) === BLOCK.TRAPDOOR) state.open = !state.open;
    else state.facing = (state.facing + 1) & 3;
    this.rebuildChunksAroundBlock(x, z);
    return state;
  }

  getFenceGatePose(x, y, z, state = this.getBlockState(x, y, z)) {
    const hinges = [[1, 0.125], [0.875, 1], [0, 0.875], [0.125, 0]];
    const [hx, hz] = hinges[state.facing & 3];
    return { x: x + hx, y, z: z + hz, rotation: -(state.facing * Math.PI / 2) + (state.open ? Math.PI / 2 : 0) };
  }

  getBlockBoxes(x, y, z, id = this.getBlock(x, y, z), overrideState = null) {
    const shape = BLOCKS[id]?.shape;
    if (shape === 'rail' || shape === 'broken_rail') return [{ minX: x + 0.0625, minY: y, minZ: z + 0.0625, maxX: x + 0.9375, maxY: y + 0.0625, maxZ: z + 0.9375 }];
    if (shape === 'slab') return [{ minX: x, minY: y, minZ: z, maxX: x + 1, maxY: y + 0.5, maxZ: z + 1 }];
    if (shape === 'stairs') {
      const { facing } = this.getBlockState(x, y, z, overrideState);
      const boxes = [{ minX: x, minY: y, minZ: z, maxX: x + 1, maxY: y + 0.5, maxZ: z + 1 }];
      boxes.push(facing === 0 ? { minX: x, minY: y + 0.5, minZ: z, maxX: x + 1, maxY: y + 1, maxZ: z + 0.5 }
        : facing === 1 ? { minX: x + 0.5, minY: y + 0.5, minZ: z, maxX: x + 1, maxY: y + 1, maxZ: z + 1 }
          : facing === 2 ? { minX: x, minY: y + 0.5, minZ: z + 0.5, maxX: x + 1, maxY: y + 1, maxZ: z + 1 }
            : { minX: x, minY: y + 0.5, minZ: z, maxX: x + 0.5, maxY: y + 1, maxZ: z + 1 });
      return boxes;
    }
    if (shape === 'trapdoor') {
      const { facing, open } = this.getBlockState(x, y, z, overrideState);
      if (open) return [{ minX: x + 0.0625, minY: y, minZ: z + 0.0625, maxX: x + 0.9375, maxY: y + 0.125, maxZ: z + 0.9375 }];
      const alongX = facing === 0 || facing === 2;
      return [{ minX: alongX ? x + 0.0625 : x, minY: y, minZ: alongX ? z : z + 0.0625, maxX: alongX ? x + 0.9375 : x + 0.125, maxY: y + 1, maxZ: alongX ? z + 0.125 : z + 0.9375 }];
    }
    if (id === BLOCK.FENCE) {
      const boxes = [];
      for (const [minX, minZ] of [[0, 0], [0.75, 0], [0, 0.75], [0.75, 0.75]]) boxes.push({ minX: x + minX, minY: y, minZ: z + minZ, maxX: x + minX + 0.25, maxY: y + 1.5, maxZ: z + minZ + 0.25 });
      for (const minY of [0.375, 0.875]) boxes.push({ minX: x + 0.125, minY: y + minY, minZ: z + 0.125, maxX: x + 0.875, maxY: y + minY + 0.25, maxZ: z + 0.875 });
      return boxes;
    }
    if (id === BLOCK.FENCE_GATE) {
      const state = this.getBlockState(x, y, z, overrideState);
      const pose = this.getFenceGatePose(x, y, z, state);
      const corners = [[-0.875, -0.125], [0, -0.125], [0, 0], [-0.875, 0]].map(([lx, lz]) => ({
        x: pose.x + Math.cos(pose.rotation) * lx + Math.sin(pose.rotation) * lz,
        z: pose.z - Math.sin(pose.rotation) * lx + Math.cos(pose.rotation) * lz,
      }));
      return [{
        minX: Math.min(...corners.map((corner) => corner.x)), minY: y, minZ: Math.min(...corners.map((corner) => corner.z)),
        maxX: Math.max(...corners.map((corner) => corner.x)), maxY: y + 1.375, maxZ: Math.max(...corners.map((corner) => corner.z)),
      }];
    }
    return [{ minX: x, minY: y, minZ: z, maxX: x + 1, maxY: y + 1, maxZ: z + 1 }];
  }

  shapeIntersectsEntity(x, y, z, px, py, pz, radius, height, overrideState = null) {
    const id = this.getBlock(x, y, z);
    if (!BLOCKS[id]?.shape) return false;
    return this.blockBoxesIntersectEntity(x, y, z, id, px, py, pz, radius, height, overrideState);
  }

  blockBoxesIntersectEntity(x, y, z, id, px, py, pz, radius, height, overrideState = null) {
    if (BLOCKS[id]?.solid === false && id !== BLOCK.DOOR) return false;
    return this.getBlockBoxes(x, y, z, id, overrideState).some((box) =>
      px + radius > box.minX && px - radius < box.maxX && py + height > box.minY && py < box.maxY && pz + radius > box.minZ && pz - radius < box.maxZ,
    );
  }

  isClimbable(x, y, z) {
    return BLOCKS[this.getBlock(x, y, z)]?.climbable === true;
  }

  blockIdBlocksMovement(id, x, y, z, overrideDoor = null) {
    if (id === BLOCK.DOOR) return !this.getDoorState(x, y, z, overrideDoor).open;
    if (id === BLOCK.LADDER) return false;
    return Boolean(id && BLOCKS[id] && BLOCKS[id].solid !== false);
  }

  blocksMovement(x, y, z, overrideDoor = null) {
    x = Math.floor(x); y = Math.floor(y); z = Math.floor(z);
    if (y < 0 || y >= WORLD_HEIGHT) return true;
    return this.blockIdBlocksMovement(this.getBlock(x, y, z), x, y, z, overrideDoor);
  }

  isSolid(x, y, z) {
    x = Math.floor(x); y = Math.floor(y); z = Math.floor(z);
    if (y < 0 || y >= WORLD_HEIGHT) return true;
    const [cx, cz] = this.chunkCoords(x, z);
    if (!this.chunks.has(this.chunkKey(cx, cz))) return true;
    return this.blocksMovement(x, y, z);
  }

  canEntityFit(x, y, z, radius, height, overrideDoor = null, overrides = null) {
    if (![x, y, z, radius, height].every(Number.isFinite) || radius < 0 || height < 0) return false;
    const minX = Math.floor(x - radius);
    const maxX = Math.floor(x + radius);
    const minY = Math.floor(y);
    const maxY = Math.floor(y + height);
    const minZ = Math.floor(z - radius);
    const maxZ = Math.floor(z + radius);
    for (let by = minY; by <= maxY; by++) {
      if (by < 0 || by >= WORLD_HEIGHT) return false;
      for (let bz = minZ; bz <= maxZ; bz++) {
        for (let bx = minX; bx <= maxX; bx++) {
          const key = `${bx},${by},${bz}`;
          const id = overrides?.has(key) ? overrides.get(key) : this.getBlock(bx, by, bz);
          if (BLOCKS[id]?.shape) {
            if (this.shapeIntersectsEntity(bx, by, bz, x, y, z, radius, height, overrideDoor)) return false;
          } else if (overrides?.has(key)) {
            if (this.blockIdBlocksMovement(id, bx, by, bz, overrideDoor)) return false;
          } else if (this.blocksMovement(bx, by, bz, overrideDoor)) return false;
        }
      }
    }
    return true;
  }

  canPlayerFit(x, y, z, overrides = null, overrideDoor = null) {
    return this.canEntityFit(x, y + 0.02, z, 0.29, 1.72, overrideDoor, overrides);
  }

  rebuildChunksAroundBlock(x, z) {
    const [cx, cz] = this.chunkCoords(x, z);
    this.rebuildChunk(cx, cz);
    const localX = x - cx * CHUNK_SIZE;
    const localZ = z - cz * CHUNK_SIZE;
    if (localX === 0) this.rebuildChunk(cx - 1, cz);
    if (localX === CHUNK_SIZE - 1) this.rebuildChunk(cx + 1, cz);
    if (localZ === 0) this.rebuildChunk(cx, cz - 1);
    if (localZ === CHUNK_SIZE - 1) this.rebuildChunk(cx, cz + 1);
  }

  toggleDoor(x, y, z) {
    x = Math.floor(x); y = Math.floor(y); z = Math.floor(z);
    if (!this.inBounds(x, y, z) || this.getBlock(x, y, z) !== BLOCK.DOOR) return null;
    const state = this.getDoorState(x, y, z);
    state.open = !state.open;
    this.rebuildChunksAroundBlock(x, z);
    return state;
  }

  isOpaque(x, y, z) {
    const id = this.getBlock(x, y, z);
    if (!id) return false;
    const block = BLOCKS[id];
    return !block.transparent && id !== BLOCK.TORCH;
  }

  terrainHeight(x, z) {
    const broad = fbm2((x + 200) / 48, (z - 140) / 48, this.seed);
    const detail = fbm2((x - 70) / 18, (z + 90) / 18, this.seed + 7919);
    const rawHeight = SEA_LEVEL + 3 + (broad - 0.5) * 13 + (detail - 0.5) * 5;
    const distance = Math.hypot(x, z);
    const flatten = smoothstep(7, 24, distance);
    return clamp(Math.floor(lerp(TERRAIN_OFFSET + 10, rawHeight, flatten)), TERRAIN_OFFSET + 3, TERRAIN_OFFSET + 22);
  }

  getVillage(cellX, cellZ) {
    const key = this.chunkKey(cellX, cellZ);
    if (this.villageCache.has(key)) return this.villageCache.get(key);
    let village = null;
    for (let attempt = 0; attempt < 4 && !village; attempt++) {
      const x = cellX * VILLAGE_SPACING + VILLAGE_SPACING / 2 + Math.floor((hash2(cellX, cellZ, this.seed + 1201 + attempt) - 0.5) * 24);
      const z = cellZ * VILLAGE_SPACING + VILLAGE_SPACING / 2 + Math.floor((hash2(cellX, cellZ, this.seed + 1301 + attempt) - 0.5) * 24);
      if (Math.hypot(x, z) < 24) continue;
      let min = WORLD_HEIGHT;
      let max = 0;
      for (let dz = -24; dz <= 24; dz += 8) {
        for (let dx = -24; dx <= 24; dx += 8) {
          const height = this.terrainHeight(x + dx, z + dz);
          min = Math.min(min, height);
          max = Math.max(max, height);
        }
      }
      if (min <= SEA_LEVEL + 1 || max - min > 5) continue;
      const layouts = [
        { x: -20, z: -15, width: 7, depth: 9, rotation: 0 },
        { x: 15, z: -16, width: 7, depth: 9, rotation: 2 },
        { x: -20, z: 15, width: 7, depth: 9, rotation: 2 },
        { x: 16, z: 14, width: 9, depth: 7, rotation: 3 },
      ];
      const houses = layouts.map((layout) => {
        const [du, dv] = rotateHousePoint(Math.floor(layout.width / 2), layout.depth - 1, layout.width, layout.depth, layout.rotation);
        return { ...layout, doorX: x + layout.x + du, doorZ: z + layout.z + dv };
      });
      const paths = houses.map((house) => [x, z, house.doorX, house.doorZ]);
      paths.push([x, z, x - VILLAGE_RADIUS, z], [x, z, x + VILLAGE_RADIUS, z], [x, z, x, z - VILLAGE_RADIUS], [x, z, x, z + VILLAGE_RADIUS]);
      village = { key, cellX, cellZ, x, z, base: max + 1, houses, paths };
    }
    if (!village && cellX === 0 && cellZ === 0) {
      const x = 40;
      const z = 40;
      let base = SEA_LEVEL + 3;
      for (let dz = -24; dz <= 24; dz += 8) {
        for (let dx = -24; dx <= 24; dx += 8) base = Math.max(base, this.terrainHeight(x + dx, z + dz) + 1);
      }
      const layouts = [
        { x: -20, z: -15, width: 7, depth: 9, rotation: 0 },
        { x: 15, z: -16, width: 7, depth: 9, rotation: 2 },
        { x: -20, z: 15, width: 7, depth: 9, rotation: 2 },
        { x: 16, z: 14, width: 9, depth: 7, rotation: 3 },
      ];
      const houses = layouts.map((layout) => {
        const [du, dv] = rotateHousePoint(Math.floor(layout.width / 2), layout.depth - 1, layout.width, layout.depth, layout.rotation);
        return { ...layout, doorX: x + layout.x + du, doorZ: z + layout.z + dv };
      });
      const paths = houses.map((house) => [x, z, house.doorX, house.doorZ]);
      paths.push([x, z, x - VILLAGE_RADIUS, z], [x, z, x + VILLAGE_RADIUS, z], [x, z, x, z - VILLAGE_RADIUS], [x, z, x, z + VILLAGE_RADIUS]);
      village = { key, cellX, cellZ, x, z, base, houses, paths };
    }
    this.villageCache.set(key, village);
    return village;
  }

  villagesNearChunk(cx, cz) {
    const startX = cx * CHUNK_SIZE;
    const startZ = cz * CHUNK_SIZE;
    const minX = Math.floor((startX - VILLAGE_RADIUS) / VILLAGE_SPACING);
    const maxX = Math.floor((startX + CHUNK_SIZE + VILLAGE_RADIUS) / VILLAGE_SPACING);
    const minZ = Math.floor((startZ - VILLAGE_RADIUS) / VILLAGE_SPACING);
    const maxZ = Math.floor((startZ + CHUNK_SIZE + VILLAGE_RADIUS) / VILLAGE_SPACING);
    const villages = [];
    for (let cellZ = minZ; cellZ <= maxZ; cellZ++) {
      for (let cellX = minX; cellX <= maxX; cellX++) {
        const village = this.getVillage(cellX, cellZ);
        if (village) villages.push(village);
      }
    }
    return villages;
  }

  findNearestVillage(x, z, maxDistance = VILLAGE_SPACING * 2) {
    const centerX = Math.floor(x / VILLAGE_SPACING);
    const centerZ = Math.floor(z / VILLAGE_SPACING);
    const range = Math.ceil(maxDistance / VILLAGE_SPACING);
    let nearest = null;
    let nearestDistance = maxDistance;
    for (let cellZ = centerZ - range; cellZ <= centerZ + range; cellZ++) {
      for (let cellX = centerX - range; cellX <= centerX + range; cellX++) {
        const village = this.getVillage(cellX, cellZ);
        if (!village) continue;
        const distance = Math.hypot(village.x - x, village.z - z);
        if (distance < nearestDistance) {
          nearest = village;
          nearestDistance = distance;
        }
      }
    }
    return nearest;
  }

  stampVillage(data, startX, startZ, village) {
    const { base } = village;
    const put = (x, y, z, id) => {
      if (x < startX || x >= startX + CHUNK_SIZE || z < startZ || z >= startZ + CHUNK_SIZE || y < 0 || y >= WORLD_HEIGHT) return;
      data[this.index(x - startX, y, z - startZ)] = id;
    };
    const flatten = (x, z, floorId, clearTop = base + 9) => {
      const ground = this.terrainHeight(x, z);
      if (ground < base - 1) {
        for (let y = ground + 1; y < base - 1; y++) put(x, y, z, BLOCK.COBBLESTONE);
      }
      for (let y = base; y <= Math.max(ground, clearTop); y++) put(x, y, z, BLOCK.AIR);
      put(x, base - 1, z, floorId);
    };
    const minX = Math.max(startX, village.x - VILLAGE_RADIUS);
    const maxX = Math.min(startX + CHUNK_SIZE - 1, village.x + VILLAGE_RADIUS);
    const minZ = Math.max(startZ, village.z - VILLAGE_RADIUS);
    const maxZ = Math.min(startZ + CHUNK_SIZE - 1, village.z + VILLAGE_RADIUS);
    for (let z = minZ; z <= maxZ; z++) {
      for (let x = minX; x <= maxX; x++) {
        if (!village.paths.some(([ax, az, bx, bz]) => distanceToSegment(x + 0.5, z + 0.5, ax + 0.5, az + 0.5, bx + 0.5, bz + 0.5) < 1.45)) continue;
        const ground = this.terrainHeight(x, z);
        if (ground <= SEA_LEVEL) continue;
        put(x, ground, z, BLOCK.PATH);
        put(x, ground + 1, z, BLOCK.AIR);
        put(x, ground + 2, z, BLOCK.AIR);
      }
    }

    const farms = [
      { x: 7, z: -4, width: 7, depth: 6, crop: BLOCK.WHEAT },
      { x: -14, z: 2, width: 7, depth: 6, crop: BLOCK.POTATO },
    ];
    for (const farm of farms) {
      for (let v = 0; v < farm.depth; v++) {
        for (let u = 0; u < farm.width; u++) {
          const x = village.x + farm.x + u;
          const z = village.z + farm.z + v;
          flatten(x, z, BLOCK.FARMLAND, base + 1);
          if (u === 3) {
            put(x, base - 1, z, BLOCK.WATER);
            put(x, base, z, BLOCK.AIR);
          } else put(x, base, z, farm.crop);
        }
      }
    }

    for (const house of village.houses) {
      const { width, depth, rotation } = house;
      for (let v = 0; v < depth; v++) {
        for (let u = 0; u < width; u++) {
          const [ru, rv] = rotateHousePoint(u, v, width, depth, rotation);
          flatten(village.x + house.x + ru, village.z + house.z + rv, BLOCK.PLANKS);
        }
      }
      for (let y = base; y < base + 4; y++) {
        for (let v = 0; v < depth; v++) {
          for (let u = 0; u < width; u++) {
            const edge = u === 0 || u === width - 1 || v === 0 || v === depth - 1;
            if (!edge) continue;
            const [ru, rv] = rotateHousePoint(u, v, width, depth, rotation);
            const x = village.x + house.x + ru;
            const z = village.z + house.z + rv;
            const corner = (u === 0 || u === width - 1) && (v === 0 || v === depth - 1);
            const window = y === base + 2 && !corner && (u + v) % 3 === 0;
            const door = u === Math.floor(width / 2) && v === depth - 1 && y < base + 2;
            put(x, y, z, door ? BLOCK.DOOR : corner ? BLOCK.LOG : window ? BLOCK.GLASS : BLOCK.PLANKS);
          }
        }
      }
      for (let layer = 0; layer < 4; layer++) {
        for (let v = -1; v <= depth; v++) {
          for (let u = layer - 1; u <= width - layer; u++) {
            const [ru, rv] = rotateHousePoint(u, v, width, depth, rotation);
            put(village.x + house.x + ru, base + 4 + layer, village.z + house.z + rv, BLOCK.PLANKS);
          }
        }
      }
      const furniture = [[1, 1, BLOCK.CRAFTING_TABLE], [width - 2, 1, BLOCK.FURNACE]];
      for (const [u, v, id] of furniture) {
        const [ru, rv] = rotateHousePoint(u, v, width, depth, rotation);
        put(village.x + house.x + ru, base, village.z + house.z + rv, id);
      }
      const [tu, tv] = rotateHousePoint(Math.floor(width / 2), Math.floor(depth / 2), width, depth, rotation);
      put(village.x + house.x + tu, base + 3, village.z + house.z + tv, BLOCK.TORCH);
    }

    for (let dz = -2; dz <= 2; dz++) {
      for (let dx = -2; dx <= 2; dx++) {
        const x = village.x + dx;
        const z = village.z + dz;
        flatten(x, z, BLOCK.COBBLESTONE, base + 4);
        if (Math.abs(dx) === 2 || Math.abs(dz) === 2) {
          put(x, base, z, BLOCK.COBBLESTONE);
          put(x, base + 1, z, BLOCK.AIR);
        } else {
          put(x, base - 1, z, BLOCK.WATER);
          put(x, base, z, BLOCK.AIR);
        }
      }
    }
    for (const [dx, dz] of [[-2, -2], [-2, 2], [2, -2], [2, 2]]) {
      for (let y = base; y <= base + 3; y++) put(village.x + dx, y, village.z + dz, BLOCK.LOG);
    }
    for (let dz = -3; dz <= 3; dz++) {
      for (let dx = -3; dx <= 3; dx++) put(village.x + dx, base + 4, village.z + dz, BLOCK.PLANKS);
    }
    for (const [dx, dz] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) {
      flatten(village.x + dx, village.z + dz, BLOCK.COBBLESTONE, base + 2);
      put(village.x + dx, base, village.z + dz, BLOCK.TORCH);
    }
  }

  isRuinSiteValid(site) {
    if (this.terrainHeight(site.x, site.z) <= SEA_LEVEL + 1) return false;
    const village = this.findNearestVillage(site.x, site.z);
    return !village || Math.hypot(village.x - site.x, village.z - site.z) >= VILLAGE_RADIUS + 12;
  }

  stampRuin(data, startX, startZ, site) {
    if (!this.isRuinSiteValid(site)) return;
    const base = this.terrainHeight(site.x, site.z);
    const put = (x, y, z, id) => {
      if (x < startX || x >= startX + CHUNK_SIZE || z < startZ || z >= startZ + CHUNK_SIZE || y < 0 || y >= WORLD_HEIGHT) return;
      data[this.index(x - startX, y, z - startZ)] = id;
    };
    for (let dz = -4; dz <= 4; dz++) {
      for (let dx = -4; dx <= 4; dx++) {
        const x = site.x + dx;
        const z = site.z + dz;
        const ground = this.terrainHeight(x, z);
        for (let y = base; y <= Math.max(ground, base + 8); y++) put(x, y, z, BLOCK.AIR);
        put(x, base - 1, z, (dx + dz) % 3 === 0 ? BLOCK.COBBLESTONE : BLOCK.STONE_BRICKS);
      }
    }
    for (let dz = -4; dz <= 4; dz++) {
      for (let dx = -4; dx <= 4; dx++) {
        const edge = Math.abs(dx) === 4 || Math.abs(dz) === 4;
        if (!edge) continue;
        const entrance = dz === 4 && dx === 0;
        for (let y = base; y <= base + 3; y++) {
          if (entrance && y <= base + 2) continue;
          if (!entrance && y === base + 2 && (dx + dz) % 3 === 0) continue;
          put(site.x + dx, y, site.z + dz, BLOCK.STONE_BRICKS);
        }
      }
    }
    for (const [dx, dz] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) {
      for (let y = base; y <= base + 6; y++) put(site.x + dx, y, site.z + dz, BLOCK.COBBLESTONE);
    }
    for (let dz = -3; dz <= 3; dz++) {
      for (let dx = -3; dx <= 3; dx++) {
        if (Math.abs(dx) === 3 && Math.abs(dz) === 3) continue;
        if ((dx + dz) % 2 === 0) put(site.x + dx, base + 5, site.z + dz, BLOCK.STONE_BRICKS);
      }
    }
    put(site.x, base, site.z, BLOCK.CHEST);
    for (const [dx, dz] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) put(site.x + dx, base + 4, site.z + dz, BLOCK.TORCH);
  }

  generateChunkData(cx, cz, heights = new Int16Array(CHUNK_SIZE * CHUNK_SIZE)) {
    const data = new Uint8Array(CHUNK_SIZE * CHUNK_SIZE * WORLD_HEIGHT);
    const startX = cx * CHUNK_SIZE;
    const startZ = cz * CHUNK_SIZE;
    const terrainWidth = CHUNK_SIZE + 6;
    const terrain = new Int16Array(terrainWidth * terrainWidth);
    const cavernField = createNoiseField(startX, startZ, this.seed + 4001, 25, 15, 25);
    const tunnelField = createNoiseField(startX, startZ, this.seed + 9001, 19, 12, 19);
    for (let tz = 0; tz < terrainWidth; tz++) {
      for (let tx = 0; tx < terrainWidth; tx++) {
        terrain[tz * terrainWidth + tx] = this.terrainHeight(startX + tx - 3, startZ + tz - 3);
      }
    }
    for (let lz = 0; lz < CHUNK_SIZE; lz++) {
      for (let lx = 0; lx < CHUNK_SIZE; lx++) {
        const x = startX + lx;
        const z = startZ + lz;
        const height = terrain[(lz + 3) * terrainWidth + lx + 3];
        heights[lz * CHUNK_SIZE + lx] = height;
        for (let y = 0; y <= height; y++) {
          let id = BLOCK.STONE;
          if (y === 0 || (y < 4 && hash3(x, y, z, this.seed + 71) > 0.52)) id = BLOCK.BEDROCK;
          else if (y >= height - 3) id = BLOCK.DIRT;
          else {
            const ore = hash3(x, y, z, this.seed + 313);
            if (y < TERRAIN_OFFSET + 18 && ore > 0.994) id = BLOCK.DIAMOND_ORE;
            else if (y < TERRAIN_OFFSET + 14 && ore > 0.986) id = BLOCK.EMERALD_ORE;
            else if (y > TERRAIN_OFFSET + 5 && y < TERRAIN_OFFSET + 60 && ore > 0.982) id = BLOCK.IRON_ORE;
            else if (ore > 0.963) id = BLOCK.COAL_ORE;
          }
          const cavern = sampleNoiseField(cavernField, x, y, z);
          const tunnel = Math.abs(sampleNoiseField(tunnelField, x, y, z) - 0.5);
          const isCave = y > 3 && y < height - 1 && (cavern > 0.665 || (y > 6 && tunnel < 0.036));
          if (isCave) id = y <= SEA_LEVEL + 1 && cavern > 0.74 ? BLOCK.WATER : BLOCK.AIR;
          if (isCave && y > 3 && data[this.index(lx, y - 1, lz)] === BLOCK.STONE && hash2(x, z, this.seed + y + 1200) < 0.004) {
            id = hash2(x, z, this.seed + y + 1201) < 0.5 ? BLOCK.BROWN_MUSHROOM : BLOCK.RED_MUSHROOM;
          }
          data[this.index(lx, y, lz)] = id;
        }
        const beach = height <= SEA_LEVEL + 1;
        data[this.index(lx, height, lz)] = beach ? BLOCK.SAND : hash2(x, z, this.seed + 1204) < 0.055 ? BLOCK.GRAVEL : BLOCK.GRASS;
        if (!beach && height + 1 < WORLD_HEIGHT && hash2(x, z, this.seed + 1202) < 0.018) {
          data[this.index(lx, height + 1, lz)] = hash2(x, z, this.seed + 1203) < 0.5 ? BLOCK.BROWN_MUSHROOM : BLOCK.RED_MUSHROOM;
        }
        if (height < SEA_LEVEL) {
          for (let y = height + 1; y <= SEA_LEVEL; y++) data[this.index(lx, y, lz)] = BLOCK.WATER;
        }
      }
    }

    const terrainBlock = (x, y, z) => {
      if (x < startX || x >= startX + CHUNK_SIZE || z < startZ || z >= startZ + CHUNK_SIZE || y < 0 || y >= WORLD_HEIGHT) return BLOCK.AIR;
      return data[this.index(x - startX, y, z - startZ)];
    };
    for (let lz = 0; lz < CHUNK_SIZE; lz++) {
      for (let lx = 0; lx < CHUNK_SIZE; lx++) {
        const x = startX + lx;
        const z = startZ + lz;
        const height = heights[lz * CHUNK_SIZE + lx];
        const ground = terrainBlock(x, height, z);
        if (![BLOCK.GRASS, BLOCK.SAND, BLOCK.DIRT].includes(ground) || hash2(x, z, this.seed + 1205) > 0.16) continue;
        const nearWater = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) =>
          terrainBlock(x + dx, height, z + dz) === BLOCK.WATER || terrainBlock(x + dx, height + 1, z + dz) === BLOCK.WATER,
        );
        if (!nearWater) continue;
        const caneHeight = 1 + Math.floor(hash2(x, z, this.seed + 1206) * 3);
        for (let dy = 1; dy <= caneHeight; dy++) {
          if (terrainBlock(x, height + dy, z) !== BLOCK.AIR) break;
          data[this.index(lx, height + dy, lz)] = BLOCK.SUGARCANE;
        }
      }
    }

    const setTreeBlock = (x, y, z, id, leaves) => {
      if (y < 1 || y >= WORLD_HEIGHT || x < startX || x >= startX + CHUNK_SIZE || z < startZ || z >= startZ + CHUNK_SIZE) return;
      const index = this.index(x - startX, y, z - startZ);
      if (leaves && data[index] !== BLOCK.AIR) return;
      data[index] = id;
    };
    const villages = this.villagesNearChunk(cx, cz);
    for (let z = startZ - 3; z < startZ + CHUNK_SIZE + 3; z++) {
      for (let x = startX - 3; x < startX + CHUNK_SIZE + 3; x++) {
        const h = terrain[(z - startZ + 3) * terrainWidth + x - startX + 3];
        const birch = fbm2(x / 70, z / 70, this.seed + 8200) > 0.62;
        if (h <= SEA_LEVEL + 1 || Math.hypot(x, z) < 7 || hash2(x, z, this.seed + 991) > (birch ? 0.11 : 0.019)) continue;
        if (villages.some((village) => Math.hypot(x - village.x, z - village.z) < VILLAGE_RADIUS + 3)) continue;
        const trunkHeight = 4 + Math.floor(hash2(x, z, this.seed + 992) * 3);
        for (let y = h + 1; y <= h + trunkHeight; y++) setTreeBlock(x, y, z, birch ? BLOCK.BIRCH_LOG : BLOCK.LOG, false);
        for (let dy = trunkHeight - 2; dy <= trunkHeight + 1; dy++) {
          const radius = dy >= trunkHeight ? 1 : 2;
          for (let dz = -radius; dz <= radius; dz++) {
            for (let dx = -radius; dx <= radius; dx++) {
              if (Math.abs(dx) === radius && Math.abs(dz) === radius && hash3(x + dx, dy, z + dz, this.seed) > 0.45) continue;
              setTreeBlock(x + dx, h + dy, z + dz, birch ? BLOCK.BIRCH_LEAVES : BLOCK.LEAVES, true);
            }
          }
        }
      }
    }

    for (const site of getRuinSitesNear(this.seed, cx, cz, 1)) {
      if (this.isRuinSiteValid(site)) this.stampRuin(data, startX, startZ, site);
    }
    for (const village of villages) this.stampVillage(data, startX, startZ, village);

    const key = this.chunkKey(cx, cz);
    for (const [x, y, z, id] of this.editsByChunk.get(key) || []) {
      data[this.index(x - startX, y, z - startZ)] = id;
    }
    return data;
  }

  getSurfaceY(x, z) {
    const [cx, cz] = this.chunkCoords(x, z);
    if (this.chunks.has(this.chunkKey(cx, cz))) {
      for (let y = WORLD_HEIGHT - 1; y >= 0; y--) {
        const id = this.getBlock(x, y, z);
        if (id && id !== BLOCK.WATER && id !== BLOCK.TORCH && id !== BLOCK.WHEAT && id !== BLOCK.POTATO) return y;
      }
    }
    return this.terrainHeight(x, z);
  }

  getSpawn() {
    return new THREE.Vector3(0.5, this.getSurfaceY(0, 0) + 1.01, 0.5);
  }

  getRuinChestId(x, y, z) {
    const cx = Math.floor(x / CHUNK_SIZE);
    const cz = Math.floor(z / CHUNK_SIZE);
    const site = getRuinSitesNear(this.seed, cx, cz, 1).find((candidate) =>
      candidate.x === x && candidate.z === z && this.terrainHeight(candidate.x, candidate.z) === y,
    );
    return site && this.isRuinSiteValid(site) ? site.id : null;
  }

  isRuinChest(x, y, z) {
    return this.getRuinChestId(x, y, z) !== null;
  }

  createVillager(village, index) {
    const key = `${village.key}:${index}`;
    const professionSeed = Math.floor(hash2(village.cellX, village.cellZ, this.seed + 733) * 100000);
    const profession = PROFESSION_KEYS[Math.floor(hash2(index, professionSeed, this.seed + 734) * PROFESSION_KEYS.length) % PROFESSION_KEYS.length];
    if (!this.villagerStates.has(key)) this.villagerStates.set(key, createVillagerTradeState(profession, this.day));
    const tradeState = this.villagerStates.get(key);
    restockVillager(tradeState, this.day);
    const definition = VILLAGER_PROFESSIONS[tradeState.profession];
    const group = new THREE.Group();
    const part = (geometry, material, x, y, z) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
      return mesh;
    };
    const robe = this.villagerMaterials.robe.clone();
    robe.color.set(definition.color);
    part(this.villagerGeometries.head, this.villagerMaterials.skin, 0, 1.62, 0);
    part(this.villagerGeometries.nose, this.villagerMaterials.skin, 0, 1.57, -0.37);
    part(this.villagerGeometries.body, robe, 0, 0.94, 0);
    const leftArm = part(this.villagerGeometries.arm, robe, -0.4, 0.96, -0.08);
    const rightArm = part(this.villagerGeometries.arm, robe, 0.4, 0.96, -0.08);
    leftArm.rotation.z = -0.18;
    rightArm.rotation.z = 0.18;
    part(this.villagerGeometries.leg, this.villagerMaterials.pants, -0.16, 0.3, 0);
    part(this.villagerGeometries.leg, this.villagerMaterials.pants, 0.16, 0.3, 0);
    const offsets = [[5, 0], [-4, 4], [3, -5]];
    const [dx, dz] = offsets[index % offsets.length];
    const x = village.x + dx + 0.5;
    const z = village.z + dz + 0.5;
    const y = this.getSurfaceY(Math.floor(x), Math.floor(z)) + 1;
    group.position.set(x, y, z);
    this.villagerGroup.add(group);
    return {
      key,
      group,
      village,
      index,
      x, y, z,
      name: definition.name,
      profession: tradeState.profession,
      tradeState,
      targetX: x,
      targetZ: z,
      timer: index * 0.7,
      step: index * 17,
      phase: index * 2.1,
    };
  }

  setDay(day) {
    this.day = Math.max(1, Math.floor(day) || 1);
    for (const tradeState of this.villagerStates.values()) restockVillager(tradeState, this.day);
  }

  clearVillagers() {
    for (const villager of this.villagers.values()) villager.group.removeFromParent();
    this.villagers.clear();
  }

  updateVillagers(delta, position, active = true) {
    const visibleDistance = (VIEW_DISTANCE + 0.5) * CHUNK_SIZE;
    const activeVillages = new Set();
    if (active) {
      for (const village of this.villageCache.values()) {
        if (!village || Math.hypot(village.x - position.x, village.z - position.z) > visibleDistance) continue;
        const [cx, cz] = this.chunkCoords(village.x, village.z);
        if (!this.chunks.has(this.chunkKey(cx, cz))) continue;
        activeVillages.add(village.key);
        for (let index = 0; index < 3; index++) {
          const key = `${village.key}:${index}`;
          if (!this.villagers.has(key)) this.villagers.set(key, this.createVillager(village, index));
        }
      }
    }
    for (const [key, villager] of this.villagers) {
      if (!activeVillages.has(villager.village.key)) {
        villager.group.removeFromParent();
        this.villagers.delete(key);
        continue;
      }
      if (Math.hypot(villager.x - position.x, villager.z - position.z) < 3.2) {
        villager.group.rotation.y = Math.atan2(-(position.x - villager.x), -(position.z - villager.z));
        villager.group.position.set(villager.x, villager.y, villager.z);
        continue;
      }
      villager.timer -= delta;
      if (villager.timer <= 0) {
        villager.step++;
        const pathIndex = Math.floor(hash2(villager.index, villager.step, this.seed + 1500) * villager.village.paths.length);
        const [ax, az, bx, bz] = villager.village.paths[pathIndex];
        const t = 0.15 + hash2(villager.index, villager.step, this.seed + 1600) * 0.7;
        villager.targetX = lerp(ax, bx, t) + 0.5;
        villager.targetZ = lerp(az, bz, t) + 0.5;
        villager.timer = 2.5 + hash2(villager.index, villager.step, this.seed + 1700) * 4;
      }
      const dx = villager.targetX - villager.x;
      const dz = villager.targetZ - villager.z;
      const distance = Math.hypot(dx, dz);
      if (distance > 0.12) {
        const amount = Math.min(distance, delta * 0.72);
        const nextX = villager.x + dx / distance * amount;
        const nextZ = villager.z + dz / distance * amount;
        const ground = this.getSurfaceY(Math.floor(nextX), Math.floor(nextZ));
        if (Math.abs(ground + 1 - villager.y) <= 1.05 && !this.isSolid(nextX, ground + 1, nextZ) && !this.isSolid(nextX, ground + 2, nextZ)) {
          villager.x = nextX;
          villager.z = nextZ;
          villager.y = ground + 1;
          villager.group.rotation.y = Math.atan2(-dx, -dz);
          villager.phase += delta * 7;
        } else villager.timer = 0;
      }
      villager.group.position.set(villager.x, villager.y + (distance > 0.12 ? Math.sin(villager.phase) * 0.025 : 0), villager.z);
    }
  }

  updateChunks(position, immediate = false) {
    const centerX = Math.floor(position.x / CHUNK_SIZE);
    const centerZ = Math.floor(position.z / CHUNK_SIZE);
    if (!immediate && this.chunkCenter && centerX === this.chunkCenter.x && centerZ === this.chunkCenter.z) {
      for (let index = 0; index < 2 && this.pendingChunks.length; index++) {
        const { cx, cz } = this.pendingChunks.shift();
        this.loadChunk(cx, cz);
      }
      return;
    }
    this.chunkCenter = { x: centerX, z: centerZ };
    const desired = [];
    for (let dz = -VIEW_DISTANCE; dz <= VIEW_DISTANCE; dz++) {
      for (let dx = -VIEW_DISTANCE; dx <= VIEW_DISTANCE; dx++) {
        desired.push({ cx: centerX + dx, cz: centerZ + dz, distance: dx * dx + dz * dz });
      }
    }
    desired.sort((a, b) => a.distance - b.distance);
    this.desiredChunks = desired;

    for (const [key, chunk] of this.chunks) {
      if (Math.abs(chunk.cx - centerX) > VIEW_DISTANCE + 1 || Math.abs(chunk.cz - centerZ) > VIEW_DISTANCE + 1) {
        this.disposeChunk(chunk);
        this.chunks.delete(key);
      }
    }

    this.pendingChunks = desired.filter(({ cx, cz }) => !this.chunks.has(this.chunkKey(cx, cz)));
    if (!immediate) {
      for (let index = 0; index < 2 && this.pendingChunks.length; index++) {
        const { cx, cz } = this.pendingChunks.shift();
        this.loadChunk(cx, cz);
      }
      return;
    }

    for (const { cx, cz } of this.pendingChunks) {
      const key = this.chunkKey(cx, cz);
      const heights = new Int16Array(CHUNK_SIZE * CHUNK_SIZE);
      const data = this.generateChunkData(cx, cz, heights);
      this.chunks.set(key, { cx, cz, data, heights, group: null });
    }
    this.pendingChunks = [];
    for (const { cx, cz } of desired) this.rebuildChunk(cx, cz);
  }

  loadChunk(cx, cz) {
    const key = this.chunkKey(cx, cz);
    const heights = new Int16Array(CHUNK_SIZE * CHUNK_SIZE);
    const data = this.generateChunkData(cx, cz, heights);
    const chunk = { cx, cz, data, heights, group: null };
    this.chunks.set(key, chunk);
    this.rebuildChunk(cx, cz);
  }

  disposeChunk(chunk) {
    if (!chunk?.group) return;
    chunk.group.traverse((object) => {
      if (object.geometry && !this.sharedGeometries.has(object.geometry)) object.geometry.dispose();
    });
    this.group.remove(chunk.group);
    chunk.group = null;
  }

  rebuildChunk(cx, cz) {
    const key = this.chunkKey(cx, cz);
    const chunk = this.chunks.get(key);
    if (!chunk) return;
    this.disposeChunk(chunk);
    chunk.group = this.buildChunk(chunk);
    this.group.add(chunk.group);
  }

  recordEdit(x, y, z, id) {
    const key = `${x},${y},${z}`;
    this.edits.set(key, id);
    const [cx, cz] = this.chunkCoords(x, z);
    const chunkKey = this.chunkKey(cx, cz);
    if (!this.editsByChunk.has(chunkKey)) this.editsByChunk.set(chunkKey, []);
    this.editsByChunk.get(chunkKey).push([x, y, z, id]);
  }

  syncDoorState(x, y, z, id) {
    if (id === BLOCK.DOOR) {
      this.getDoorState(x, y, z);
      return;
    }
    for (const offset of [-1, 0, 1]) {
      if (this.getBlock(x, y + offset, z) === BLOCK.DOOR) return;
    }
    this.doorStates.delete(`${x},${y},${z}`);
    this.doorStates.delete(`${x},${y - 1},${z}`);
    this.doorStates.delete(`${x},${y + 1},${z}`);
  }

  setBlock(x, y, z, id, options = {}) {
    x = Math.floor(x); y = Math.floor(y); z = Math.floor(z);
    if (!this.inBounds(x, y, z)) return false;
    const [cx, cz] = this.chunkCoords(x, z);
    if (!this.chunks.has(this.chunkKey(cx, cz))) return false;
    this.setRawBlock(x, y, z, id);
    this.syncDoorState(x, y, z, id);
    const stateKey = `${x},${y},${z}`;
    if ([BLOCK.FENCE_GATE, BLOCK.STAIRS, BLOCK.TRAPDOOR, BLOCK.HOPPER].includes(id) || BLOCKS[id]?.shape === 'stairs') {
      if (options.blockState) this.blockStates.set(stateKey, { facing: (options.blockState.facing || 0) & 3, open: options.blockState.open === true, output: options.blockState.output === 'horizontal' ? 'horizontal' : 'down' });
      else if (!this.blockStates.has(stateKey)) this.blockStates.set(stateKey, { facing: Math.floor(hash2(x, z, this.seed + 920) * 4), open: false });
    } else this.blockStates.delete(stateKey);
    if (id === BLOCK.WATER && options.activeFluid) {
      this.activeWater.set(stateKey, clamp(Math.floor(options.waterLevel ?? 7), 1, 7));
    } else if (id !== BLOCK.WATER) this.activeWater.delete(stateKey);
    this.recordEdit(x, y, z, id);
    const cropKey = `${x},${y},${z}`;
    if (id === BLOCK.WHEAT || id === BLOCK.POTATO) {
      if (Number.isFinite(options.cropGrowth)) this.cropGrowth.set(cropKey, clamp(options.cropGrowth, 0, CROP_GROWTH_SECONDS));
      else if (!this.cropGrowth.has(cropKey)) this.cropGrowth.set(cropKey, CROP_GROWTH_SECONDS);
    } else {
      this.cropGrowth.delete(cropKey);
    }
    if (id === BLOCK.SUGARCANE && this.getBlock(x, y - 1, z) !== BLOCK.SUGARCANE) {
      if (Number.isFinite(options.caneGrowth)) this.caneGrowth.set(cropKey, clamp(options.caneGrowth, 0, CANE_GROWTH_SECONDS));
      else if (!this.caneGrowth.has(cropKey)) this.caneGrowth.set(cropKey, 0);
    } else {
      this.caneGrowth.delete(cropKey);
    }
    const saplingKey = `${x},${y},${z}`;
    if (isSaplingBlock(id)) {
      if (Number.isFinite(options.saplingGrowth)) this.saplingGrowth.set(saplingKey, clamp(options.saplingGrowth, 0, SAPLING_GROWTH_SECONDS));
      else if (!this.saplingGrowth.has(saplingKey)) this.saplingGrowth.set(saplingKey, 0);
    } else {
      this.saplingGrowth.delete(saplingKey);
    }
    this.rebuildChunksAroundBlock(x, z);
    return true;
  }

  updateFluids(delta) {
    this.waterTimer += delta;
    if (this.waterTimer < 0.25) return false;
    this.waterTimer = 0;
    let changed = false;
    let spread = 0;
    const connectedWater = new Set();
    const waterQueue = [];
    for (const [key, level] of this.activeWater) {
      if (level !== 7) continue;
      connectedWater.add(key);
      waterQueue.push(key);
    }
    for (let index = 0; index < waterQueue.length; index++) {
      const [x, y, z] = waterQueue[index].split(',').map(Number);
      for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
        const key = `${x + dx},${y + dy},${z + dz}`;
        if (!this.activeWater.has(key) || connectedWater.has(key)) continue;
        connectedWater.add(key);
        waterQueue.push(key);
      }
    }
    for (const [key] of [...this.activeWater]) {
      const [x, y, z] = key.split(',').map(Number);
      if (!this.isChunkLoaded(x, z)) continue;
      if (this.getBlock(x, y, z) !== BLOCK.WATER) {
        this.activeWater.delete(key);
        continue;
      }
      if (connectedWater.has(key)) continue;
      this.setBlock(x, y, z, BLOCK.AIR);
      changed = true;
    }
    for (const [key, level] of [...this.activeWater]) {
      const [x, y, z] = key.split(',').map(Number);
      if (!this.isChunkLoaded(x, z)) continue;
      if (this.getBlock(x, y, z) !== BLOCK.WATER) {
        this.activeWater.delete(key);
        continue;
      }
      const candidates = [];
      if (y > 0 && this.getBlock(x, y - 1, z) === BLOCK.AIR) candidates.push([x, y - 1, z, Math.max(1, level - 1)]);
      if (level > 1) {
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx;
          const nz = z + dz;
          if (this.getBlock(nx, y, nz) !== BLOCK.AIR || !this.blocksMovement(nx, y - 1, nz)) continue;
          candidates.push([nx, y, nz, level - 1]);
        }
      }
      for (const [nx, ny, nz, nextLevel] of candidates) {
        if (spread >= 32) break;
        const [ncx, ncz] = this.chunkCoords(nx, nz);
        if (!this.chunks.has(this.chunkKey(ncx, ncz)) || this.getBlock(nx, ny, nz) !== BLOCK.AIR) continue;
        if (!this.setBlock(nx, ny, nz, BLOCK.WATER, { activeFluid: true, waterLevel: nextLevel })) continue;
        spread++;
        changed = true;
      }
    }
    return changed;
  }

  plantWheat(x, y, z) {
    return this.setBlock(x, y, z, BLOCK.WHEAT, { cropGrowth: 0 });
  }

  plantPotato(x, y, z) {
    return this.setBlock(x, y, z, BLOCK.POTATO, { cropGrowth: 0 });
  }

  getCropGrowth(x, y, z) {
    return this.cropGrowth.get(`${x},${y},${z}`) ?? CROP_GROWTH_SECONDS;
  }

  isCropMature(x, y, z) {
    return this.getCropGrowth(x, y, z) >= CROP_GROWTH_SECONDS;
  }

  fertilizeCrop(x, y, z) {
    const id = this.getBlock(x, y, z);
    if (id !== BLOCK.WHEAT && id !== BLOCK.POTATO) return { ok: false, reason: 'target' };
    if (this.isCropMature(x, y, z)) return { ok: false, reason: 'mature' };
    this.cropGrowth.set(`${x},${y},${z}`, CROP_GROWTH_SECONDS);
    const [cx, cz] = this.chunkCoords(x, z);
    if (this.chunks.has(this.chunkKey(cx, cz))) this.rebuildChunk(cx, cz);
    return { ok: true };
  }

  getCropStage(x, y, z) {
    const growth = this.getCropGrowth(x, y, z) / CROP_GROWTH_SECONDS;
    if (this.getBlock(x, y, z) === BLOCK.POTATO) return growth < 0.33 ? 0 : growth < 0.72 ? 1 : 2;
    return this.isCropMature(x, y, z) ? 1 : 0;
  }

  getCropScale(x, y, z) {
    return this.isCropMature(x, y, z)
      ? 0.9 + hash2(x, y, this.seed + 605) * 0.25
      : 0.55 + hash2(x, y, this.seed + 605) * 0.15;
  }

  isFarmlandHydrated(x, y, z) {
    if (this.getBlock(x, y, z) !== BLOCK.FARMLAND) return false;
    for (let dz = -4; dz <= 4; dz++) {
      for (let dx = -4; dx <= 4; dx++) {
        if (this.getBlock(x + dx, y, z + dz) === BLOCK.WATER || this.getBlock(x + dx, y - 1, z + dz) === BLOCK.WATER) return true;
      }
    }
    return false;
  }

  updateCrops(delta) {
    if (!Number.isFinite(delta) || delta <= 0) return 0;
    const changedChunks = new Set();
    let matured = 0;
    for (const [key, growth] of this.cropGrowth) {
      if (growth >= CROP_GROWTH_SECONDS) continue;
      const [x, y, z] = key.split(',').map(Number);
      const previousStage = this.getCropStage(x, y, z);
      const growthRate = this.isFarmlandHydrated(x, y - 1, z) ? 1 : 0.25;
      const next = Math.min(CROP_GROWTH_SECONDS, growth + delta * growthRate);
      this.cropGrowth.set(key, next);
      if (next >= CROP_GROWTH_SECONDS) matured++;
      if (previousStage === this.getCropStage(x, y, z)) continue;
      const chunkKey = this.chunkKey(...this.chunkCoords(x, z));
      if (this.chunks.has(chunkKey)) changedChunks.add(chunkKey);
    }
    for (const chunkKey of changedChunks) {
      const [cx, cz] = chunkKey.split(',').map(Number);
      this.rebuildChunk(cx, cz);
    }
    return matured;
  }

  getCaneScale(x, y, z) {
    let baseY = y;
    while (baseY > 0 && this.getBlock(x, baseY - 1, z) === BLOCK.SUGARCANE) baseY--;
    const growth = this.caneGrowth.get(`${x},${baseY},${z}`) ?? CANE_GROWTH_SECONDS;
    return 0.5 + clamp(growth / CANE_GROWTH_SECONDS, 0, 1) * 0.5;
  }

  updateCane(delta) {
    if (!Number.isFinite(delta) || delta <= 0) return 0;
    let grown = 0;
    for (const [key, growth] of [...this.caneGrowth]) {
      const [x, y, z] = key.split(',').map(Number);
      if (!this.isChunkLoaded(x, z)) continue;
      if (this.getBlock(x, y, z) !== BLOCK.SUGARCANE || this.getBlock(x, y - 1, z) === BLOCK.SUGARCANE) {
        this.caneGrowth.delete(key);
        continue;
      }
      let height = 1;
      while (height < CANE_MAX_HEIGHT && this.getBlock(x, y + height, z) === BLOCK.SUGARCANE) height++;
      if (height >= CANE_MAX_HEIGHT) {
        this.caneGrowth.set(key, CANE_GROWTH_SECONDS);
        continue;
      }
      const next = Math.min(CANE_GROWTH_SECONDS, growth + delta);
      this.caneGrowth.set(key, next);
      if (next < CANE_GROWTH_SECONDS || this.getBlock(x, y + height, z) !== BLOCK.AIR) continue;
      if (!this.setBlock(x, y + height, z, BLOCK.SUGARCANE)) continue;
      this.caneGrowth.set(key, 0);
      grown++;
    }
    return grown;
  }

  canGrowSapling(x, y, z) {
    if (!this.inBounds(x, y, z) || !isSaplingBlock(this.getBlock(x, y, z))) return false;
    if (![BLOCK.GRASS, BLOCK.DIRT].includes(this.getBlock(x, y - 1, z))) return false;
    for (let dy = 1; dy <= 7; dy++) {
      if (!this.inBounds(x, y + dy, z) || this.getBlock(x, y + dy, z) !== BLOCK.AIR) return false;
    }
    for (let dy = 3; dy <= 6; dy++) {
      const radius = dy >= 5 ? 1 : 2;
      for (let dz = -radius; dz <= radius; dz++) {
        for (let dx = -radius; dx <= radius; dx++) {
          if (Math.abs(dx) === radius && Math.abs(dz) === radius && hash2(x + dx, z + dz, this.seed + dy) > 0.5) continue;
          if (!this.inBounds(x + dx, y + dy, z + dz)) return false;
          const id = this.getBlock(x + dx, y + dy, z + dz);
          if (id !== BLOCK.AIR && id !== BLOCK.LEAVES && id !== BLOCK.BIRCH_LEAVES) return false;
        }
      }
    }
    return true;
  }

  growSapling(x, y, z) {
    if (!this.canGrowSapling(x, y, z)) return false;
    const birch = this.getBlock(x, y, z) === BLOCK.BIRCH_SAPLING;
    const height = 4 + Math.floor(hash2(x, z, this.seed + 710) * 2);
    for (let dy = 1; dy <= height; dy++) this.setBlock(x, y + dy, z, birch ? BLOCK.BIRCH_LOG : BLOCK.LOG);
    for (let dy = height - 2; dy <= height + 1; dy++) {
      const radius = dy >= height ? 1 : 2;
      for (let dz = -radius; dz <= radius; dz++) {
        for (let dx = -radius; dx <= radius; dx++) {
          if (Math.abs(dx) === radius && Math.abs(dz) === radius && hash2(x + dx, z + dz, this.seed + dy) > 0.5) continue;
          if (this.getBlock(x + dx, y + dy, z + dz) === BLOCK.AIR) this.setBlock(x + dx, y + dy, z + dz, birch ? BLOCK.BIRCH_LEAVES : BLOCK.LEAVES);
        }
      }
    }
    this.setBlock(x, y, z, BLOCK.AIR);
    return true;
  }

  updateSaplings(delta) {
    if (!Number.isFinite(delta) || delta <= 0) return 0;
    let grown = 0;
    for (const [key, growth] of this.saplingGrowth) {
      const next = Math.min(SAPLING_GROWTH_SECONDS, growth + delta);
      this.saplingGrowth.set(key, next);
      if (next < SAPLING_GROWTH_SECONDS) continue;
      const [x, y, z] = key.split(',').map(Number);
      const [cx, cz] = this.chunkCoords(x, z);
      if (this.chunks.has(this.chunkKey(cx, cz)) && this.growSapling(x, y, z)) grown++;
    }
    return grown;
  }

  buildChunk(chunk) {
    const { cx, cz, data } = chunk;
    const group = new THREE.Group();
    group.name = `chunk-${cx}-${cz}`;
    const buffers = this.createBuffers();
    const startX = cx * CHUNK_SIZE;
    const startZ = cz * CHUNK_SIZE;
    for (let y = 0; y < WORLD_HEIGHT; y++) {
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        for (let lx = 0; lx < CHUNK_SIZE; lx++) {
          const x = startX + lx;
          const z = startZ + lz;
          const id = data[this.index(lx, y, lz)];
          if (!id || id === BLOCK.WHEAT || id === BLOCK.POTATO || id === BLOCK.DOOR || id === BLOCK.LADDER || id === BLOCK.BROWN_MUSHROOM || id === BLOCK.RED_MUSHROOM || id === BLOCK.SUGARCANE || BLOCKS[id]?.shape) continue;
          const definition = BLOCKS[id];
          for (let faceIndex = 0; faceIndex < FACES.length; faceIndex++) {
            const face = FACES[faceIndex];
            const nx = x + face.normal[0];
            const ny = y + face.normal[1];
            const nz = z + face.normal[2];
            const neighbor = nx >= startX && nx < startX + CHUNK_SIZE && nz >= startZ && nz < startZ + CHUNK_SIZE && ny >= 0 && ny < WORLD_HEIGHT
              ? data[this.index(nx - startX, ny, nz - startZ)]
              : this.getBlock(nx, ny, nz);
            if (neighbor === id) continue;
            if (definition.transparent && neighbor && !BLOCKS[neighbor].transparent) continue;
            if (id === BLOCK.TORCH && faceIndex === 3) continue;
            const buffer = buffers[definition.transparent ? 'transparent' : 'opaque'];
            this.addFace(buffer, x, y, z, id, faceIndex);
          }
        }
      }
    }
    const opaque = this.makeMesh(buffers.opaque, this.opaqueMaterial, false);
    const transparent = this.makeMesh(buffers.transparent, this.transparentMaterial, true);
    if (opaque) group.add(opaque);
    if (transparent) group.add(transparent);
    this.buildChunkDecorations(cx, cz, group);
    return group;
  }

  createBuffers() {
    return {
      opaque: { positions: [], normals: [], uvs: [], colors: [], indices: [] },
      transparent: { positions: [], normals: [], uvs: [], colors: [], indices: [] },
    };
  }

  addFace(buffer, x, y, z, id, faceIndex) {
    const definition = BLOCKS[id];
    const face = FACES[faceIndex];
    const base = buffer.positions.length / 3;
    const tile = definition.tiles[faceIndex];
    const tx = tile % ATLAS_COLUMNS;
    const ty = Math.floor(tile / ATLAS_COLUMNS);
    const epsilon = 0.001;
    const u0 = tx / ATLAS_COLUMNS + epsilon;
    const u1 = (tx + 1) / ATLAS_COLUMNS - epsilon;
    const v0 = 1 - (ty + 1) / ATLAS_ROWS + epsilon;
    const v1 = 1 - ty / ATLAS_ROWS - epsilon;
    const uv = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
    const isTorch = id === BLOCK.TORCH;
    const isSapling = isSaplingBlock(id);
    const variation = 0.96 + hash3(x, y, z, this.seed + 77) * 0.08;
    const depthShade = isTorch || definition.emissive ? 1 : 1 / (1 + Math.max(0, TERRAIN_OFFSET + 18 - y) * 0.035);

    face.corners.forEach((corner, cornerIndex) => {
      let px = corner[0];
      let py = corner[1];
      let pz = corner[2];
      if (isTorch) {
        px = 0.42 + px * 0.16;
        pz = 0.42 + pz * 0.16;
        py *= 0.78;
      }
      if (isSapling) {
        px = 0.18 + px * 0.64;
        pz = 0.18 + pz * 0.64;
        py *= 0.82;
      }
      buffer.positions.push(x + px, y + py, z + pz);
      buffer.normals.push(...face.normal);
      buffer.uvs.push(...uv[cornerIndex]);
      const ao = isTorch || definition.transparent ? 1 : this.vertexAO(x, y, z, faceIndex, corner);
      const shade = face.shade * ao * variation * depthShade;
      buffer.colors.push(shade, shade, shade);
    });
    buffer.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  vertexAO(x, y, z, faceIndex, corner) {
    const normal = FACES[faceIndex].normal;
    const axes = [0, 1, 2].filter((axis) => normal[axis] === 0);
    const base = [x + normal[0], y + normal[1], z + normal[2]];
    const offsetA = [0, 0, 0];
    const offsetB = [0, 0, 0];
    offsetA[axes[0]] = corner[axes[0]] > 0.5 ? 1 : -1;
    offsetB[axes[1]] = corner[axes[1]] > 0.5 ? 1 : -1;
    const sideA = this.isOpaque(base[0] + offsetA[0], base[1] + offsetA[1], base[2] + offsetA[2]);
    const sideB = this.isOpaque(base[0] + offsetB[0], base[1] + offsetB[1], base[2] + offsetB[2]);
    const diagonal = this.isOpaque(base[0] + offsetA[0] + offsetB[0], base[1] + offsetA[1] + offsetB[1], base[2] + offsetA[2] + offsetB[2]);
    return sideA && sideB ? 0.6 : 1 - (Number(sideA) + Number(sideB) + Number(diagonal)) * 0.09;
  }

  makeMesh(buffer, material, transparent) {
    if (!buffer.indices.length) return null;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(buffer.positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(buffer.normals, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(buffer.uvs, 2));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(buffer.colors, 3));
    geometry.setIndex(buffer.indices);
    geometry.computeBoundingSphere();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = !transparent;
    mesh.receiveShadow = true;
    mesh.userData.transparent = transparent;
    return mesh;
  }

  raycast(origin, direction, maxDistance = 6, solidOnly = false) {
    let x = Math.floor(origin.x);
    let y = Math.floor(origin.y);
    let z = Math.floor(origin.z);
    const stepX = direction.x >= 0 ? 1 : -1;
    const stepY = direction.y >= 0 ? 1 : -1;
    const stepZ = direction.z >= 0 ? 1 : -1;
    const deltaX = Math.abs(1 / direction.x);
    const deltaY = Math.abs(1 / direction.y);
    const deltaZ = Math.abs(1 / direction.z);
    let maxX = direction.x === 0 ? Infinity : (direction.x > 0 ? x + 1 - origin.x : origin.x - x) * deltaX;
    let maxY = direction.y === 0 ? Infinity : (direction.y > 0 ? y + 1 - origin.y : origin.y - y) * deltaY;
    let maxZ = direction.z === 0 ? Infinity : (direction.z > 0 ? z + 1 - origin.z : origin.z - z) * deltaZ;
    let distance = 0;
    let previous = { x, y, z };

    for (let steps = 0; steps < 64 && distance <= maxDistance; steps++) {
      const id = this.getBlock(x, y, z);
      if (id === BLOCK.DOOR || id === BLOCK.LADDER || BLOCKS[id]?.shape) {
        const modelDistance = this.raycastBlockModel(x, y, z, id, origin, direction, distance, Math.min(maxDistance, maxX, maxY, maxZ), solidOnly);
        if (modelDistance !== null) return { type: 'block', x, y, z, id, previous, distance: modelDistance };
      } else if (isSaplingBlock(id) && !solidOnly) {
        const near = this.rayBoxDistance(origin, direction, { x: x + 0.5, y: y + 0.41, z: z + 0.5, halfX: 0.32, halfY: 0.41, halfZ: 0.32 }, distance, Math.min(maxDistance, maxX, maxY, maxZ));
        if (near !== null) return { type: 'block', x, y, z, id, previous, distance: near };
      } else if ((id === BLOCK.BROWN_MUSHROOM || id === BLOCK.RED_MUSHROOM) && !solidOnly) {
        const near = this.rayBoxDistance(origin, direction, { x: x + 0.5, y: y + 0.3, z: z + 0.5, halfX: 0.3, halfY: 0.3, halfZ: 0.3 }, distance, Math.min(maxDistance, maxX, maxY, maxZ));
        if (near !== null) return { type: 'block', x, y, z, id, previous, distance: near };
      } else if (id === BLOCK.SUGARCANE && !solidOnly) {
        const near = this.rayBoxDistance(origin, direction, { x: x + 0.5, y: y + 0.5, z: z + 0.5, halfX: 0.22, halfY: 0.5, halfZ: 0.22 }, distance, Math.min(maxDistance, maxX, maxY, maxZ));
        if (near !== null) return { type: 'block', x, y, z, id, previous, distance: near };
      } else if ((id === BLOCK.WHEAT || id === BLOCK.POTATO) && !solidOnly) {
        const cropScale = this.getCropScale(x, y, z);
        const halfWidth = 0.85 * Math.SQRT1_2 * cropScale;
        const halfHeight = 0.85 * cropScale;
        const min = { x: x + 0.5 - halfWidth, y, z: z + 0.5 - halfWidth };
        const max = { x: x + 0.5 + halfWidth, y: y + halfHeight, z: z + 0.5 + halfWidth };
        let near = distance;
        let far = Math.min(maxDistance, maxX, maxY, maxZ);
        for (const axis of ['x', 'y', 'z']) {
          if (direction[axis] === 0) {
            if (origin[axis] < min[axis] || origin[axis] > max[axis]) {
              near = Infinity;
              break;
            }
            continue;
          }
          const first = (min[axis] - origin[axis]) / direction[axis];
          const second = (max[axis] - origin[axis]) / direction[axis];
          near = Math.max(near, Math.min(first, second));
          far = Math.min(far, Math.max(first, second));
        }
        if (near <= far) return { type: 'block', x, y, z, id, previous, distance: near };
      } else if (id && id !== BLOCK.WATER && (!solidOnly || BLOCKS[id].solid !== false)) {
        return { type: 'block', x, y, z, id, previous, distance };
      }
      previous = { x, y, z };
      if (maxX < maxY && maxX < maxZ) {
        x += stepX; distance = maxX; maxX += deltaX;
      } else if (maxY < maxZ) {
        y += stepY; distance = maxY; maxY += deltaY;
      } else {
        z += stepZ; distance = maxZ; maxZ += deltaZ;
      }
    }
    return null;
  }

  raycastVillager(origin, direction, maxDistance = 6) {
    const ray = new THREE.Ray(origin, direction.clone().normalize());
    const hit = new THREE.Vector3();
    let nearest = null;
    for (const villager of this.villagers.values()) {
      const box = new THREE.Box3(
        new THREE.Vector3(villager.x - 0.46, villager.y, villager.z - 0.46),
        new THREE.Vector3(villager.x + 0.46, villager.y + 2.05, villager.z + 0.46),
      );
      if (!ray.intersectBox(box, hit)) continue;
      const distance = origin.distanceTo(hit);
      if (distance > maxDistance || (nearest && distance >= nearest.distance)) continue;
      nearest = { type: 'villager', key: villager.key, villager, distance };
    }
    return nearest;
  }

  mapGeometryToAtlas(geometry, tiles) {
    const uv = geometry.attributes.uv;
    for (let face = 0; face < tiles.length; face++) {
      const tile = tiles[face];
      const tx = tile % ATLAS_COLUMNS;
      const ty = Math.floor(tile / ATLAS_COLUMNS);
      const epsilon = 0.001;
      const u0 = tx / ATLAS_COLUMNS + epsilon;
      const u1 = (tx + 1) / ATLAS_COLUMNS - epsilon;
      const v0 = 1 - (ty + 1) / ATLAS_ROWS + epsilon;
      const v1 = 1 - ty / ATLAS_ROWS - epsilon;
      for (let corner = 0; corner < 4; corner++) {
        const index = face * 4 + corner;
        const su = uv.getX(index);
        const sv = uv.getY(index);
        uv.setXY(index, lerp(u0, u1, su), lerp(v0, v1, sv));
      }
    }
    uv.needsUpdate = true;
    return geometry;
  }

  createDoorGeometry() {
    const geometry = new THREE.BoxGeometry(DOOR_WIDTH, DOOR_HEIGHT, DOOR_THICKNESS);
    return this.mapGeometryToAtlas(geometry, [10, 10, 10, 10, DOOR_TILE, DOOR_TILE]);
  }

  createLadderGeometry() {
    const geometry = new THREE.PlaneGeometry(LADDER_WIDTH, LADDER_HEIGHT);
    geometry.translate(0, LADDER_HEIGHT / 2, 0);
    return this.mapGeometryToAtlas(geometry, [LADDER_TILE]);
  }

  createBoxShapeGeometry(parts, tile = 10) {
    const positions = [];
    const normals = [];
    const uvs = [];
    for (const part of parts) {
      const box = new THREE.BoxGeometry(part[3], part[4], part[5]);
      this.mapGeometryToAtlas(box, [tile, tile, tile, tile, tile, tile]);
      box.translate(part[0], part[1], part[2]);
      const geometry = box.toNonIndexed();
      positions.push(...geometry.attributes.position.array);
      normals.push(...geometry.attributes.normal.array);
      uvs.push(...geometry.attributes.uv.array);
      geometry.dispose();
      box.dispose();
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.computeBoundingSphere();
    return geometry;
  }

  getDoorPose(x, y, z, overrideDoor = null) {
    const state = this.getDoorState(x, y, z, overrideDoor);
    const rotation = DOOR_ROTATIONS[state.facing] + (state.open ? Math.PI / 2 : 0);
    const cos = Math.abs(Math.cos(rotation));
    const sin = Math.abs(Math.sin(rotation));
    return {
      x: x + 0.5,
      y: y + 0.5,
      z: z + 0.5,
      rotation,
      halfX: cos * DOOR_WIDTH / 2 + sin * DOOR_THICKNESS / 2,
      halfY: DOOR_HEIGHT / 2,
      halfZ: sin * DOOR_WIDTH / 2 + cos * DOOR_THICKNESS / 2,
    };
  }

  getLadderPose(x, y, z) {
    const supported = (dx, dz) => {
      const id = this.getBlock(x + dx, y, z + dz);
      return Boolean(id && BLOCKS[id]?.solid !== false);
    };
    let rotation = 0;
    let px = x + 0.5;
    let pz = z + 0.04;
    if (supported(0, 1)) {
      rotation = Math.PI;
      pz = z + 0.96;
    } else if (supported(-1, 0)) {
      rotation = Math.PI / 2;
      px = x + 0.04;
      pz = z + 0.5;
    } else if (supported(1, 0)) {
      rotation = -Math.PI / 2;
      px = x + 0.96;
      pz = z + 0.5;
    }
    const cos = Math.abs(Math.cos(rotation));
    const sin = Math.abs(Math.sin(rotation));
    return {
      x: px,
      y: y + LADDER_HEIGHT / 2 + 0.02,
      z: pz,
      rotation,
      halfX: cos * LADDER_WIDTH / 2 + sin * 0.02,
      halfY: LADDER_HEIGHT / 2,
      halfZ: sin * LADDER_WIDTH / 2 + cos * 0.02,
    };
  }

  rayBoxDistance(origin, direction, pose, near, far) {
    const min = { x: pose.x - pose.halfX, y: pose.y - pose.halfY, z: pose.z - pose.halfZ };
    const max = { x: pose.x + pose.halfX, y: pose.y + pose.halfY, z: pose.z + pose.halfZ };
    for (const axis of ['x', 'y', 'z']) {
      if (direction[axis] === 0) {
        if (origin[axis] < min[axis] || origin[axis] > max[axis]) return null;
        continue;
      }
      const first = (min[axis] - origin[axis]) / direction[axis];
      const second = (max[axis] - origin[axis]) / direction[axis];
      near = Math.max(near, Math.min(first, second));
      far = Math.min(far, Math.max(first, second));
      if (near > far) return null;
    }
    return near <= far ? near : null;
  }

  raycastBlockModel(x, y, z, id, origin, direction, distance, far, solidOnly) {
    if (BLOCKS[id]?.shape) {
      let nearest = null;
      for (const box of this.getBlockBoxes(x, y, z, id)) {
        const hit = this.rayBoxDistance(origin, direction, {
          x: (box.minX + box.maxX) / 2, y: (box.minY + box.maxY) / 2, z: (box.minZ + box.maxZ) / 2,
          halfX: (box.maxX - box.minX) / 2, halfY: (box.maxY - box.minY) / 2, halfZ: (box.maxZ - box.minZ) / 2,
        }, distance, far);
        if (hit !== null && (nearest === null || hit < nearest)) nearest = hit;
      }
      return nearest;
    }
    if (id === BLOCK.DOOR) {
      if (solidOnly) return null;
      return this.rayBoxDistance(origin, direction, this.getDoorPose(x, y, z), distance, far);
    }
    if (id === BLOCK.LADDER) {
      if (solidOnly) return null;
      return this.rayBoxDistance(origin, direction, this.getLadderPose(x, y, z), distance, far);
    }
    return null;
  }

  createDecorationGeometry(width = 0.85, height = 0.85) {
    const plane = (rotation) => {
      const geometry = new THREE.PlaneGeometry(width, height);
      geometry.translate(0, height / 2, 0);
      geometry.rotateY(rotation);
      return geometry;
    };
    const geometryA = plane(Math.PI / 4);
    const geometryB = plane(-Math.PI / 4);
    const positions = [...geometryA.attributes.position.array, ...geometryB.attributes.position.array];
    const normals = [...geometryA.attributes.normal.array, ...geometryB.attributes.normal.array];
    const uvs = [...geometryA.attributes.uv.array, ...geometryB.attributes.uv.array];
    const indices = [...geometryA.index.array, ...geometryB.index.array.map((index) => index + geometryA.attributes.position.count)];
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometryA.dispose();
    geometryB.dispose();
    return geometry;
  }

  buildChunkDecorations(cx, cz, group) {
    const placements = [[], [], [], [], [], [], [], [], [], []];
    const doors = [];
    const ladders = [];
    const hoppers = [];
    const shapes = [];
    const startX = cx * CHUNK_SIZE;
    const startZ = cz * CHUNK_SIZE;
    const { heights } = this.chunks.get(this.chunkKey(cx, cz));
    for (let z = startZ; z < startZ + CHUNK_SIZE; z++) {
      for (let x = startX; x < startX + CHUNK_SIZE; x++) {
        const y = heights[(z - startZ) * CHUNK_SIZE + x - startX];
        for (let cropY = 0; cropY < WORLD_HEIGHT; cropY++) {
          const id = this.getBlock(x, cropY, z);
          if (id === BLOCK.DOOR) {
            doors.push({ x, y: cropY, z, state: this.getDoorState(x, cropY, z) });
            continue;
          }
          if (id === BLOCK.LADDER) {
            ladders.push({ x, y: cropY, z });
            continue;
          }
          if (id === BLOCK.HOPPER) {
            hoppers.push({ x, y: cropY, z, state: this.getBlockState(x, cropY, z) });
            continue;
          }
          if (BLOCKS[id]?.shape) {
            shapes.push({ x, y: cropY, z, id, state: this.getBlockState(x, cropY, z) });
            continue;
          }
          if (id === BLOCK.SUGARCANE) {
            placements[6].push({ x, y: cropY, z, rotation: 0, scale: 1 });
            continue;
          }
          if (id === BLOCK.BROWN_MUSHROOM || id === BLOCK.RED_MUSHROOM) {
            placements[id === BLOCK.BROWN_MUSHROOM ? 4 : 5].push({ x, y: cropY, z, rotation: hash2(x, cropY, this.seed + 605) * Math.PI, scale: 0.75 });
            continue;
          }
          if ((id !== BLOCK.WHEAT && id !== BLOCK.POTATO) || this.getBlock(x, cropY - 1, z) !== BLOCK.FARMLAND) continue;
          const mature = this.isCropMature(x, cropY, z);
          const growth = clamp(this.getCropGrowth(x, cropY, z) / CROP_GROWTH_SECONDS, 0, 1);
          const type = id === BLOCK.POTATO ? growth < 0.33 ? 8 : growth < 0.72 ? 9 : 7 : mature ? 2 : 3;
          const scale = id === BLOCK.POTATO ? 0.55 + growth * 0.55 : this.getCropScale(x, cropY, z);
          placements[type].push({ x, y: cropY, z, rotation: hash2(x, cropY, this.seed + 604) * Math.PI, scale });
        }
        if (this.getBlock(x, y, z) !== BLOCK.GRASS || this.getBlock(x, y + 1, z)) continue;
        if (Math.hypot(x, z) < 3 || hash2(x, z, this.seed + 600) > 0.105) continue;
        const flower = hash2(x, z, this.seed + 601) > 0.79;
        placements[flower ? 1 : 0].push({ x, y, z, rotation: hash2(x, z, this.seed + 602) * Math.PI, scale: 0.7 + hash2(x, z, this.seed + 603) * 0.45 });
      }
    }
    const matrix = new THREE.Matrix4();
    const quaternion = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    placements.forEach((list, type) => {
      if (!list.length) return;
      const mesh = new THREE.InstancedMesh(type === 6 ? this.caneGeometry : this.decorationGeometry, this.decorationMaterials[type], list.length);
      list.forEach((placement, index) => {
        quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), placement.rotation);
        scale.setScalar(placement.scale);
        const baseY = type === 2 || type === 3 ? placement.y : type >= 4 ? placement.y : placement.y + 0.98;
        matrix.compose(new THREE.Vector3(placement.x + 0.5, baseY, placement.z + 0.5), quaternion, scale);
        mesh.setMatrixAt(index, matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.frustumCulled = false;
      group.add(mesh);
    });
    for (const { x, y, z, state } of doors) {
      const pose = this.getDoorPose(x, y, z, state);
      const mesh = new THREE.Mesh(this.doorGeometry, this.doorMaterial);
      mesh.position.set(pose.x, pose.y, pose.z);
      mesh.rotation.y = pose.rotation;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData.block = { x, y, z, id: BLOCK.DOOR };
      group.add(mesh);
    }
    for (const { x, y, z } of ladders) {
      const pose = this.getLadderPose(x, y, z);
      const mesh = new THREE.Mesh(this.ladderGeometry, this.ladderMaterial);
      mesh.position.set(pose.x, pose.y, pose.z);
      mesh.rotation.y = pose.rotation;
      mesh.receiveShadow = true;
      mesh.userData.block = { x, y, z, id: BLOCK.LADDER };
      group.add(mesh);
    }
    for (const { x, y, z, state } of hoppers) {
      const horizontal = state.output === 'horizontal';
      const [dx, dz] = [[0, -1], [1, 0], [0, 1], [-1, 0]][state.facing & 3];
      const mesh = new THREE.Mesh(horizontal ? this.hopperMarkerGeometry : this.hopperDownMarkerGeometry, this.hopperMarkerMaterial);
      mesh.position.set(x + 0.5 + (horizontal ? dx * 0.16 : 0), y + 1.025, z + 0.5 + (horizontal ? dz * 0.16 : 0));
      mesh.rotation.y = horizontal ? state.facing * Math.PI / 2 : 0;
      group.add(mesh);
    }
    for (const { x, y, z, id, state } of shapes) {
      const geometry = BLOCKS[id]?.shape === 'slab' ? this.slabGeometries.get(id)
        : BLOCKS[id]?.shape === 'stairs' ? this.stairsGeometries.get(id)?.[state.facing]
          : id === BLOCK.RAIL ? this.railGeometry
            : id === BLOCK.BROKEN_RAIL ? this.brokenRailGeometry
              : id === BLOCK.FENCE ? this.fenceGeometry : id === BLOCK.FENCE_GATE ? this.fenceGateGeometry : this.trapdoorGeometry;
      const mesh = new THREE.Mesh(geometry, this.shapeMaterial);
      mesh.position.set(x, y, z);
      if (id === BLOCK.FENCE_GATE) {
        const pose = this.getFenceGatePose(x, y, z, state);
        mesh.position.set(pose.x, pose.y, pose.z);
        mesh.rotation.y = pose.rotation;
      }
      if (id === BLOCK.TRAPDOOR) {
        mesh.position.set(x + 0.5, y + (state.open ? 0.0625 : 0.5), z + 0.5);
        mesh.rotation.x = state.open ? 0 : Math.PI / 2;
        mesh.rotation.y = state.facing * Math.PI / 2;
      }
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData.block = { x, y, z, id };
      group.add(mesh);
    }
  }

  showConstructionPreview(minX, minY, minZ, maxX, maxY, maxZ) {
    this.clearConstructionPreview();
    const box = new THREE.Box3(new THREE.Vector3(minX, minY, minZ), new THREE.Vector3(maxX, maxY, maxZ));
    const helper = new THREE.Box3Helper(box, 0xd4e68b);
    helper.material.transparent = true;
    helper.material.opacity = 0.8;
    helper.material.depthTest = false;
    helper.renderOrder = 999;
    this.constructionPreview = helper;
    this.group.add(helper);
  }

  showConstructionPlanPreview(plan) {
    const box = new THREE.Box3();
    for (const { x, y, z } of plan.values()) {
      box.expandByPoint(new THREE.Vector3(x, y, z));
      box.expandByPoint(new THREE.Vector3(x + 1, y + 1, z + 1));
    }
    this.showConstructionPreview(box.min.x, box.min.y, box.min.z, box.max.x, box.max.y, box.max.z);
  }

  showConstructionConflict(block) {
    this.clearConstructionConflict();
    const box = new THREE.Box3(
      new THREE.Vector3(block.x + 0.02, block.y + 0.02, block.z + 0.02),
      new THREE.Vector3(block.x + 0.98, block.y + 0.98, block.z + 0.98),
    );
    const helper = new THREE.Box3Helper(box, 0xff4d4d);
    helper.material.transparent = true;
    helper.material.opacity = 1;
    helper.material.depthTest = false;
    helper.renderOrder = 1000;
    this.constructionConflict = helper;
    this.group.add(helper);
  }

  clearConstructionConflict() {
    if (!this.constructionConflict) return;
    this.group.remove(this.constructionConflict);
    this.constructionConflict.geometry?.dispose();
    this.constructionConflict.material?.dispose();
    this.constructionConflict = null;
  }

  clearConstructionPreview() {
    this.clearConstructionConflict();
    if (!this.constructionPreview) return;
    this.group.remove(this.constructionPreview);
    this.constructionPreview.geometry?.dispose();
    this.constructionPreview.material?.dispose();
    this.constructionPreview = null;
  }

  setPlanBlock(plan, x, y, z, id) {
    const key = `${x},${y},${z}`;
    if (plan.has(key)) plan.delete(key);
    plan.set(key, { x, y, z, id });
  }

  findConstructionConflict(plan, ownedKeys = new Set(), editBlocks = {}) {
    for (const [key, block] of plan) {
      if (!this.edits.has(key)) continue;
      const current = this.getBlock(block.x, block.y, block.z);
      if (current === BLOCK.AIR || current === block.id) continue;
      if (ownedKeys.has(key)) {
        const original = editBlocks[key];
        if (original !== undefined && current === original) continue;
      }
      this.showConstructionConflict(block);
      return block;
    }
    return null;
  }

  applyConstructionPlan(plan) {
    for (const { x, y, z, id } of plan.values()) {
      this.setRawBlock(x, y, z, id);
      this.syncDoorState(x, y, z, id);
      this.recordEdit(x, y, z, id);
    }
  }

  villageMineEntrancePlan(mine) {
    const plan = new Map();
    const { x, y, z } = getVillageMineEntrance(mine);
    this.setPlanBlock(plan, x - 1, y, z, BLOCK.BRICK);
    this.setPlanBlock(plan, x - 1, y + 1, z, BLOCK.BRICK);
    this.setPlanBlock(plan, x + 1, y, z, BLOCK.BRICK);
    this.setPlanBlock(plan, x + 1, y + 1, z, BLOCK.BRICK);
    this.setPlanBlock(plan, x, y + 2, z, BLOCK.BRICK);
    this.setPlanBlock(plan, x, y, z, BLOCK.COBBLESTONE);
    this.setPlanBlock(plan, x, y + 1, z, BLOCK.COBBLESTONE);
    this.setPlanBlock(plan, x - 1, y + 2, z, BLOCK.TORCH);
    this.setPlanBlock(plan, x + 1, y + 2, z, BLOCK.TORCH);
    return plan;
  }

  prepareVillageMine(village) {
    this.clearConstructionConflict();
    if (!village) return null;
    const entry = getQuestEntry(this.quest, 'repair_village_mine');
    if (!entry) return null;
    const existingMine = entry.worldChanges.mine;
    if (existingMine?.repaired || existingMine?.editKeys.length) return existingMine;
    const baseCx = Math.floor((village.x + 28) / CHUNK_SIZE);
    const baseCz = Math.floor(village.z / CHUNK_SIZE);
    let cx = baseCx;
    let cz = baseCz;
    let x = cx * CHUNK_SIZE + 8;
    let z = cz * CHUNK_SIZE + 8;
    let bestDistance = Infinity;
    for (let radius = 0; radius <= 3 && !Number.isFinite(bestDistance); radius++) {
      for (let dz = -radius; dz <= radius; dz++) {
        for (let dx = -radius; dx <= radius; dx++) {
          const candidateCx = baseCx + dx;
          const candidateCz = baseCz + dz;
          const centerX = candidateCx * CHUNK_SIZE + 8;
          const centerZ = candidateCz * CHUNK_SIZE + 8;
          for (let oz = -1; oz <= 1; oz++) {
            for (let ox = -1; ox <= 1; ox++) {
              const candidateX = centerX + ox;
              const candidateZ = centerZ + oz;
              const distance = (candidateX - village.x - 28) ** 2 + (candidateZ - village.z) ** 2 + (dx * dx + dz * dz) * 64;
              if (this.terrainHeight(candidateX, candidateZ) > SEA_LEVEL + 1 && distance < bestDistance) {
                bestDistance = distance;
                cx = candidateCx;
                cz = candidateCz;
                x = candidateX;
                z = candidateZ;
              }
            }
          }
        }
      }
    }
    const y = this.terrainHeight(x, z) + 1;
    const mine = { x, y, z, repaired: false, oreRecovered: false, editKeys: [], editBlocks: {} };
    entry.worldChanges.mine = mine;
    if (!this.chunks.has(this.chunkKey(cx, cz))) this.loadChunk(cx, cz);
    const plan = this.villageMineEntrancePlan(mine);
    const conflict = this.findConstructionConflict(plan);
    if (conflict) return { ...mine, conflict: true, conflictAt: conflict };
    this.applyConstructionPlan(plan);
    mine.editKeys = [...plan.keys()];
    mine.editBlocks = Object.fromEntries([...plan].map(([key, block]) => [key, block.id]));
    this.rebuildChunk(cx, cz);
    this.showConstructionPreview(x - 1.5, y - 0.05, z + MINE_ENTRANCE_OFFSET - 0.5, x + 1.5, y + 2.5, z + MINE_ENTRANCE_OFFSET + 1);
    return mine;
  }

  validateVillageMineRoute(mine, plan) {
    const { x, y, z } = mine;
    const overrides = new Map([...plan].map(([key, block]) => [key, block.id]));
    const points = [];
    for (let step = 0; step <= 6; step++) points.push([x + 0.5, y - 1 - step, z + MINE_ENTRANCE_OFFSET + 0.5 - step]);
    for (let bz = -1; bz >= -4; bz--) points.push([x + 0.5, y - 7, z + bz + 0.5]);
    for (const offset of [-2, 0, 2]) points.push([x + offset + 0.5, y - 7, z - 3.5]);
    const samples = [];
    for (let index = 1; index < points.length; index++) {
      const from = points[index - 1];
      const to = points[index];
      if (Math.abs(to[1] - from[1]) > 0.01) {
        const horizontalSteps = Math.max(1, Math.ceil(Math.hypot(to[0] - from[0], to[2] - from[2]) / 0.25));
        for (let step = 0; step < horizontalSteps; step++) {
          const t = step / horizontalSteps;
          samples.push([lerp(from[0], to[0], t), from[1], lerp(from[2], to[2], t)]);
        }
        const verticalSteps = Math.max(1, Math.ceil(Math.abs(to[1] - from[1]) / 0.25));
        for (let step = 0; step < verticalSteps; step++) {
          const t = step / verticalSteps;
          samples.push([to[0], lerp(from[1], to[1], t), to[2]]);
        }
      } else {
        const steps = Math.max(1, Math.ceil(Math.hypot(to[0] - from[0], to[2] - from[2]) / 0.25));
        for (let step = 0; step < steps; step++) {
          const t = step / steps;
          samples.push([lerp(from[0], to[0], t), from[1], lerp(from[2], to[2], t)]);
        }
      }
    }
    samples.push(points.at(-1));
    return [...samples, ...samples.slice().reverse()].every(([px, py, pz]) => this.canPlayerFit(px, py, pz, overrides));
  }

  repairVillageMine(village) {
    this.clearConstructionConflict();
    const entry = getQuestEntry(this.quest, 'repair_village_mine');
    const mine = entry?.worldChanges.mine || this.prepareVillageMine(village);
    if (!mine || mine.repaired) return mine;
    const { x, z } = mine;
    const surface = mine.y - 1;
    const floor = surface - 7;
    const cx = Math.floor(x / CHUNK_SIZE);
    const cz = Math.floor(z / CHUNK_SIZE);
    if (!this.chunks.has(this.chunkKey(cx, cz))) this.loadChunk(cx, cz);
    const ownedKeys = new Set(mine.editKeys || []);
    if (!ownedKeys.size) {
      for (const [key, block] of this.villageMineEntrancePlan(mine)) {
        if (this.edits.get(key) === block.id) ownedKeys.add(key);
      }
    }
    mine.editBlocks ||= {};
    for (const [key, block] of this.villageMineEntrancePlan(mine)) {
      if (ownedKeys.has(key) && mine.editBlocks[key] === undefined) mine.editBlocks[key] = block.id;
    }
    const plan = new Map();
    const put = (bx, by, bz, id) => this.setPlanBlock(plan, bx, by, bz, id);
    for (let bz = z - 5; bz <= z + 2; bz++) {
      for (let bx = x - 4; bx <= x + 4; bx++) {
        for (let by = floor; by <= floor + 3; by++) put(bx, by, bz, BLOCK.AIR);
        put(bx, floor - 1, bz, BLOCK.STONE_BRICKS);
        put(bx, floor + 4, bz, BLOCK.STONE);
      }
    }
    for (let bz = z - 5; bz <= z + 2; bz++) {
      for (let by = floor; by <= floor + 3; by++) {
        put(x - 4, by, bz, BLOCK.STONE_BRICKS);
        put(x + 4, by, bz, BLOCK.STONE_BRICKS);
      }
    }
    for (let bx = x - 4; bx <= x + 4; bx++) {
      for (let by = floor; by <= floor + 3; by++) put(bx, by, z - 5, BLOCK.STONE_BRICKS);
    }
    for (const bx of [x - 2, x, x + 2]) put(bx, floor + 1, z - 5, BLOCK.IRON_ORE);
    put(x - 3, floor + 2, z - 4, BLOCK.TORCH);
    put(x + 3, floor + 2, z - 4, BLOCK.TORCH);
    put(x, floor + 2, z - 4, BLOCK.TORCH);
    for (let step = 0; step <= 6; step++) {
      const stepZ = z + MINE_ENTRANCE_OFFSET - step;
      const stepY = surface - step;
      put(x, stepY, stepZ, BLOCK.AIR);
      put(x, stepY + 1, stepZ, BLOCK.AIR);
      put(x, stepY + 2, stepZ, BLOCK.AIR);
      put(x, stepY - 1, stepZ, BLOCK.COBBLESTONE);
      if (step % 2 === 0) put(x + 1, stepY, stepZ, BLOCK.TORCH);
    }
    const entrance = getVillageMineEntrance(mine);
    put(entrance.x + 1, entrance.y + 2, entrance.z, BLOCK.TORCH);
    const conflict = this.findConstructionConflict(plan, ownedKeys, mine.editBlocks);
    if (conflict) return { ...mine, conflict: true, conflictAt: conflict };
    if (!this.validateVillageMineRoute(mine, plan)) return { ...mine, routeBlocked: true };
    this.applyConstructionPlan(plan);
    mine.editKeys = [...new Set([...ownedKeys, ...plan.keys()])];
    mine.repaired = true;
    this.rebuildChunk(cx, cz);
    this.clearConstructionPreview();
    return mine;
  }

  ensureVillageMineOre() {
    const entry = getQuestEntry(this.quest, 'repair_village_mine');
    const mine = entry?.worldChanges.mine;
    if (entry?.phase !== 'mining' || !mine?.repaired || mine.oreRecovered) return false;
    const floor = mine.y - 8;
    const positions = [mine.x, mine.x - 2, mine.x + 2].map((x) => ({ x, y: floor + 1, z: mine.z - 5 }));
    for (const { x, z } of positions) {
      const [cx, cz] = this.chunkCoords(x, z);
      if (!this.chunks.has(this.chunkKey(cx, cz))) this.loadChunk(cx, cz);
    }
    const blocks = positions.map(({ x, y, z }) => this.getBlock(x, y, z));
    if (blocks.includes(BLOCK.IRON_ORE)) return false;
    const restoredIndex = blocks.findIndex((id) => id === BLOCK.AIR);
    if (restoredIndex < 0) return false;
    const restored = positions[restoredIndex];
    if (!this.setBlock(restored.x, restored.y, restored.z, BLOCK.IRON_ORE)) return false;
    const key = `${restored.x},${restored.y},${restored.z}`;
    mine.editKeys = [...new Set([...(mine.editKeys || []), key])];
    mine.oreRecovered = true;
    return true;
  }

  prepareVillageFacility(village, type) {
    this.clearConstructionConflict();
    if (!village || !['blacksmith', 'warehouse'].includes(type)) return null;
    const entry = getQuestEntry(this.quest, REBUILD_QUEST_ID);
    if (!entry) return null;
    if (entry.worldChanges.facility) return entry.worldChanges.facility;
    const baseCx = Math.floor((village.x + 30) / CHUNK_SIZE);
    const baseCz = Math.floor((village.z - 28) / CHUNK_SIZE);
    let best = null;
    let bestDistance = Infinity;
    for (let radius = 0; radius <= 3 && !best; radius++) {
      for (let dz = -radius; dz <= radius; dz++) {
        for (let dx = -radius; dx <= radius; dx++) {
          const cx = baseCx + dx;
          const cz = baseCz + dz;
          for (let oz = -2; oz <= 2; oz++) {
            for (let ox = -2; ox <= 2; ox++) {
              const x = cx * CHUNK_SIZE + 8 + ox;
              const z = cz * CHUNK_SIZE + 8 + oz;
              const localX = x - cx * CHUNK_SIZE;
              const localZ = z - cz * CHUNK_SIZE;
              if (localX < 4 || localX > 11 || localZ < 4 || localZ > 11) continue;
              let min = WORLD_HEIGHT;
              let max = 0;
              for (let bz = -3; bz <= 3; bz++) {
                for (let bx = -3; bx <= 3; bx++) {
                  const height = this.terrainHeight(x + bx, z + bz);
                  min = Math.min(min, height);
                  max = Math.max(max, height);
                }
              }
              const distance = (x - village.x - 30) ** 2 + (z - village.z + 28) ** 2;
              if (min > SEA_LEVEL + 1 && max - min <= 2 && distance < bestDistance) {
                bestDistance = distance;
                best = { x, y: max + 1, z, type, repaired: false, commissionsCompleted: 0, ironPickaxeOrderClaimed: false, editKeys: [] };
              }
            }
          }
        }
      }
    }
    if (!best) return null;
    entry.worldChanges.facility = best;
    this.showConstructionPlanPreview(this.villageFacilityPlan(best));
    return best;
  }

  restoreVillageConstructionPreview() {
    const entry = getQuestEntry(this.quest, REBUILD_QUEST_ID);
    const facility = entry?.worldChanges.facility;
    if (entry?.phase !== 'active' || !facility || facility.repaired) {
      this.clearConstructionPreview();
      return false;
    }
    this.showConstructionPlanPreview(this.villageFacilityPlan(facility));
    return true;
  }

  validateVillageFacilityRoute(facility, plan) {
    const { x, y, z } = facility;
    const overrides = new Map([...plan].map(([key, block]) => [key, block.id]));
    const points = [
      [x + 0.5, y, z + 5.5],
      [x + 0.5, y, z + 4.5],
      [x + 0.5, y, z + 3.5],
      [x + 0.5, y, z + 2.5],
      [x + 0.5, y, z + 1.5],
    ];
    const samples = [];
    for (let index = 1; index < points.length; index++) {
      const from = points[index - 1];
      const to = points[index];
      for (let step = 0; step < 4; step++) {
        const t = step / 4;
        samples.push([lerp(from[0], to[0], t), lerp(from[1], to[1], t), lerp(from[2], to[2], t)]);
      }
    }
    samples.push(points.at(-1));
    return [...samples, ...samples.slice().reverse()].every(([px, py, pz]) => this.canPlayerFit(px, py, pz, overrides));
  }

  villageFacilityPlan(facility) {
    const { x, y, z, type } = facility;
    const plan = new Map();
    const put = (bx, by, bz, id) => this.setPlanBlock(plan, bx, by, bz, id);
    for (let bz = z - 3; bz <= z + 3; bz++) {
      for (let bx = x - 3; bx <= x + 3; bx++) {
        put(bx, y - 1, bz, BLOCK.PLANKS);
        for (let by = y; by <= y + 2; by++) put(bx, by, bz, BLOCK.AIR);
        put(bx, y + 3, bz, BLOCK.PLANKS);
      }
    }
    for (let bz = z - 3; bz <= z + 3; bz++) {
      for (let by = y; by <= y + 2; by++) {
        put(x - 3, by, bz, BLOCK.STONE_BRICKS);
        put(x + 3, by, bz, BLOCK.STONE_BRICKS);
      }
    }
    for (let bx = x - 3; bx <= x + 3; bx++) {
      for (let by = y; by <= y + 2; by++) {
        put(bx, by, z - 3, BLOCK.STONE_BRICKS);
        if (bx !== x || by > y + 1) put(bx, by, z + 3, BLOCK.STONE_BRICKS);
      }
    }
    put(x, y - 1, z + 4, BLOCK.COBBLESTONE);
    put(x, y, z + 4, BLOCK.AIR);
    put(x, y + 1, z + 4, BLOCK.AIR);
    put(x, y - 1, z + 5, BLOCK.COBBLESTONE);
    put(x, y, z + 5, BLOCK.AIR);
    put(x, y + 1, z + 5, BLOCK.AIR);
    put(x, y, z, type === 'blacksmith' ? BLOCK.ANVIL : BLOCK.CHEST);
    put(x - 2, y + 2, z - 2, BLOCK.TORCH);
    put(x + 2, y + 2, z - 2, BLOCK.TORCH);
    return plan;
  }

  repairVillageFacility(village) {
    this.clearConstructionConflict();
    const entry = getQuestEntry(this.quest, REBUILD_QUEST_ID);
    const facility = entry?.worldChanges.facility || this.prepareVillageFacility(village, entry?.choice);
    if (!facility || facility.repaired) return facility;
    const { x, z } = facility;
    const cx = Math.floor(x / CHUNK_SIZE);
    const cz = Math.floor(z / CHUNK_SIZE);
    if (!this.chunks.has(this.chunkKey(cx, cz))) this.loadChunk(cx, cz);
    const plan = this.villageFacilityPlan(facility);
    const conflict = this.findConstructionConflict(plan, new Set(facility.editKeys || []));
    if (conflict) return { ...facility, conflict: true, conflictAt: conflict };
    if (!this.validateVillageFacilityRoute(facility, plan)) return { ...facility, routeBlocked: true };
    this.applyConstructionPlan(plan);
    facility.editKeys = [...plan.keys()];
    facility.repaired = true;
    this.rebuildChunk(cx, cz);
    this.clearConstructionPreview();
    return facility;
  }

  encodeData() {
    return {
      version: 3,
      edits: [...this.edits].map(([key, id]) => [...key.split(',').map(Number), id]),
      doorStates: [...this.doorStates].map(([key, state]) => [...key.split(',').map(Number), state.open, state.facing]),
      blockStates: [...this.blockStates].map(([key, state]) => {
        const coordinates = [...key.split(',').map(Number)];
        return this.edits.get(key) === BLOCK.HOPPER
          ? [...coordinates, state.facing, state.open, state.output || 'down']
          : [...coordinates, state.facing, state.open];
      }),
      waterFlows: [...this.activeWater].map(([key, level]) => [...key.split(',').map(Number), level]),
      cropGrowth: [...this.cropGrowth].map(([key, growth]) => [...key.split(',').map(Number), growth]),
      caneGrowth: [...this.caneGrowth].map(([key, growth]) => [...key.split(',').map(Number), growth]),
      saplingGrowth: [...this.saplingGrowth].map(([key, growth]) => [...key.split(',').map(Number), growth]),
      villagers: [...this.villagerStates].map(([key, state]) => [key, state]),
      quest: this.quest,
    };
  }

  loadData(data) {
    for (const chunk of this.chunks.values()) this.disposeChunk(chunk);
    this.chunks.clear();
    this.edits.clear();
    this.editsByChunk.clear();
    this.doorStates.clear();
    this.blockStates.clear();
    this.activeWater.clear();
    this.waterTimer = 0;
    this.cropGrowth.clear();
    this.caneGrowth.clear();
    this.saplingGrowth.clear();
    this.villageCache.clear();
    this.clearVillagers();
    this.villagerStates.clear();
    this.clearConstructionPreview();
    this.quest = createVillageQuest();
    this.chunkCenter = null;
    this.pendingChunks = [];

    if (typeof data === 'string') {
      const binary = atob(data);
      const legacySize = 64 * 64 * LEGACY_WORLD_HEIGHT;
      if (binary.length !== legacySize) throw new Error('存档尺寸不匹配');
      const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
      for (let cz = -2; cz < 2; cz++) {
        for (let cx = -2; cx < 2; cx++) {
          const generated = this.generateChunkData(cx, cz);
          for (let y = 0; y < LEGACY_WORLD_HEIGHT; y++) {
            for (let lz = 0; lz < CHUNK_SIZE; lz++) {
              for (let lx = 0; lx < CHUNK_SIZE; lx++) {
                const x = cx * CHUNK_SIZE + lx;
                const z = cz * CHUNK_SIZE + lz;
                const legacyIndex = (y * 64 + z + 32) * 64 + x + 32;
                const index = this.index(lx, y + TERRAIN_OFFSET, lz);
                if (bytes[legacyIndex] !== generated[index]) this.recordEdit(x, y + TERRAIN_OFFSET, z, bytes[legacyIndex]);
              }
            }
          }
        }
      }
      return;
    }

    if (!data || ![2, 3].includes(data.version) || !Array.isArray(data.edits)) throw new Error('不支持的世界存档格式');
    if (data.edits.length > 1000000) throw new Error('存档修改记录过多');
    for (const edit of data.edits) {
      if (!Array.isArray(edit) || edit.length !== 4) continue;
      const [x, y, z, id] = edit;
      if (![x, y, z, id].every(Number.isInteger) || y < 0 || y >= (data.version === 2 ? LEGACY_WORLD_HEIGHT : WORLD_HEIGHT) || (id !== BLOCK.AIR && !BLOCKS[id])) continue;
      const migratedY = data.version === 2 ? y + TERRAIN_OFFSET : y;
      if (!this.inBounds(x, migratedY, z)) continue;
      this.recordEdit(x, migratedY, z, id);
    }
    if (Array.isArray(data.doorStates) && data.doorStates.length <= 100000) {
      for (const entry of data.doorStates) {
        if (!Array.isArray(entry) || entry.length !== 5) continue;
        const [x, y, z, open, facing] = entry;
        if (![x, y, z, facing].every(Number.isInteger) || typeof open !== 'boolean' || facing < 0 || facing > 3) continue;
        if (y < 0 || y >= (data.version === 2 ? LEGACY_WORLD_HEIGHT : WORLD_HEIGHT)) continue;
        const migratedY = data.version === 2 ? y + TERRAIN_OFFSET : y;
        if (!this.inBounds(x, migratedY, z)) continue;
        const key = `${x},${migratedY},${z}`;
        const editedId = this.edits.get(key);
        if (editedId !== undefined && editedId !== BLOCK.DOOR) continue;
        this.doorStates.set(key, { open, facing });
      }
    }
    if (Array.isArray(data.blockStates) && data.blockStates.length <= 100000) {
      for (const entry of data.blockStates) {
        if (!Array.isArray(entry) || ![5, 6].includes(entry.length)) continue;
        const [x, y, z, facing, open, output] = entry;
        if (![x, y, z, facing].every(Number.isInteger) || facing < 0 || facing > 3 || typeof open !== 'boolean' || !this.inBounds(x, y, z)) continue;
        if (output !== undefined && output !== 'down' && output !== 'horizontal') continue;
        const id = this.edits.get(`${x},${y},${z}`);
        if (id !== undefined && ![BLOCK.FENCE_GATE, BLOCK.STAIRS, BLOCK.TRAPDOOR, BLOCK.HOPPER].includes(id) && BLOCKS[id]?.shape !== 'stairs') continue;
        this.blockStates.set(`${x},${y},${z}`, { facing, open, output: output || 'down' });
      }
    }
    if (Array.isArray(data.waterFlows) && data.waterFlows.length <= 100000) {
      for (const entry of data.waterFlows) {
        if (!Array.isArray(entry) || entry.length !== 4) continue;
        const [x, y, z, level] = entry;
        if (![x, y, z, level].every(Number.isInteger) || !this.inBounds(x, y, z) || level < 1 || level > 7) continue;
        const id = this.edits.get(`${x},${y},${z}`);
        if (id !== BLOCK.WATER) continue;
        this.activeWater.set(`${x},${y},${z}`, level);
      }
    }
    if (Array.isArray(data.cropGrowth) && data.cropGrowth.length <= 100000) {
      for (const entry of data.cropGrowth) {
        if (!Array.isArray(entry) || entry.length !== 4) continue;
        const [x, y, z, growth] = entry;
        if (![x, y, z].every(Number.isInteger) || !this.inBounds(x, y, z) || !Number.isFinite(growth) || growth < 0) continue;
        const key = `${x},${y},${z}`;
        if (this.edits.has(key) && this.edits.get(key) !== BLOCK.WHEAT && this.edits.get(key) !== BLOCK.POTATO) continue;
        this.cropGrowth.set(key, clamp(growth, 0, CROP_GROWTH_SECONDS));
      }
    }
    if (Array.isArray(data.caneGrowth) && data.caneGrowth.length <= 100000) {
      for (const entry of data.caneGrowth) {
        if (!Array.isArray(entry) || entry.length !== 4) continue;
        const [x, y, z, growth] = entry;
        if (![x, y, z].every(Number.isInteger) || !this.inBounds(x, y, z) || !Number.isFinite(growth) || growth < 0) continue;
        const key = `${x},${y},${z}`;
        if (this.edits.has(key) && this.edits.get(key) !== BLOCK.SUGARCANE) continue;
        this.caneGrowth.set(key, clamp(growth, 0, CANE_GROWTH_SECONDS));
      }
    }
    if (Array.isArray(data.saplingGrowth) && data.saplingGrowth.length <= 100000) {
      for (const entry of data.saplingGrowth) {
        if (!Array.isArray(entry) || entry.length !== 4) continue;
        const [x, y, z, growth] = entry;
        if (![x, y, z].every(Number.isInteger) || !this.inBounds(x, y, z) || !Number.isFinite(growth) || growth < 0) continue;
        const key = `${x},${y},${z}`;
        if (this.edits.has(key) && !isSaplingBlock(this.edits.get(key))) continue;
        this.saplingGrowth.set(key, clamp(growth, 0, SAPLING_GROWTH_SECONDS));
      }
    }
    if (Array.isArray(data.villagers) && data.villagers.length <= 10000) {
      for (const entry of data.villagers) {
        if (!Array.isArray(entry) || entry.length !== 2 || typeof entry[0] !== 'string' || entry[0].length > 100) continue;
        const [key, saved] = entry;
        if (!/^-?\d+,-?\d+:\d+$/.test(key)) continue;
        this.villagerStates.set(key, restoreVillagerTradeState(saved, this.day));
      }
    }
    this.quest = restoreVillageQuest(data.quest);
  }
}
