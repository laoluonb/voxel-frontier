import assert from 'node:assert/strict';
import { BLOCK, CHUNK_SIZE } from '../src/world.js';
import { createFurnaceState, tickFurnace, ITEMS } from '../src/items.js';
import { createHopperState, sanitizeHopperState, transferHopper, updateHoppers, HOPPER_TRANSFER_SECONDS } from '../src/hoppers.js';

function createWorld(entries, loadedChunks) {
  const blocks = new Map(entries.map(([x, y, z, id]) => [`${x},${y},${z}`, id]));
  const loaded = new Set(loadedChunks);
  return {
    blocks,
    loaded,
    getBlock(x, y, z) {
      const chunk = `${Math.floor(x / CHUNK_SIZE)},${Math.floor(z / CHUNK_SIZE)}`;
      return loaded.has(chunk) ? blocks.get(`${x},${y},${z}`) ?? BLOCK.AIR : BLOCK.AIR;
    },
    getBlockState() { return { facing: 0, open: false }; },
    isChunkLoaded(x, z) { return loaded.has(`${Math.floor(x / CHUNK_SIZE)},${Math.floor(z / CHUNK_SIZE)}`); },
  };
}

const restored = sanitizeHopperState({
  facing: 7,
  cooldown: 4,
  slots: [{ id: 'diamond_pickaxe', count: 1, durability: 41, enchantments: { efficiency: 2, unbreaking: 1 } }],
});
assert.equal(restored.facing, 3);
assert.equal(restored.output, 'down', 'legacy hopper saves default to the existing vertical output');
assert.equal(sanitizeHopperState({ facing: 1, output: 'horizontal' }).output, 'horizontal');
assert.equal(restored.cooldown, HOPPER_TRANSFER_SECONDS);
assert.deepEqual(restored.slots[0], { id: 'diamond_pickaxe', count: 1, durability: 41, enchantments: { efficiency: 2, unbreaking: 1 } }, 'hopper saves preserve facing, durability and enchantments');

const world = createWorld([
  [0, 4, 0, BLOCK.CHEST], [0, 3, 0, BLOCK.HOPPER], [0, 2, 0, BLOCK.FURNACE], [0, 1, 0, BLOCK.HOPPER], [0, 0, 0, BLOCK.CHEST],
], ['0,0']);
const hoppers = new Map([['0,3,0', createHopperState()], ['0,1,0', createHopperState()]]);
const furnaces = new Map([['0,2,0', createFurnaceState()]]);
const chests = new Map([
  ['0,4,0', [{ id: 'iron_ore', count: 3, durability: null }, null, null]],
  ['0,0,0', Array(27).fill(null)],
]);
furnaces.get('0,2,0').slots[1] = { id: 'coal', count: 8, durability: null };
furnaces.get('0,2,0').burn = 80;
furnaces.get('0,2,0').burnMax = 80;
let xp = 0;
for (let frame = 0; frame < 600; frame++) {
  updateHoppers(0.25, world, hoppers, furnaces, chests);
  if (tickFurnace(furnaces.get('0,2,0'), 0.25) === 'iron_ingot') xp += 5;
}
assert.equal(chests.get('0,4,0')[0], null, 'the input chest supplies all three ores');
assert.equal(chests.get('0,0,0').filter((stack) => stack?.id === 'iron_ingot').reduce((sum, stack) => sum + stack.count, 0), 3, 'the output chest receives exactly three ingots');
assert.equal(furnaces.get('0,2,0').slots[2], null, 'the bottom hopper extracts furnace output');
assert.ok(furnaces.get('0,2,0').slots[1].count > 0, 'hoppers never consume furnace fuel');
assert.equal(xp, 15, 'three actual smelts grant exactly fifteen experience');
updateHoppers(10, world, hoppers, furnaces, chests);
assert.equal(xp, 15, 'moving ingots through hoppers grants no additional experience');

const fullWorld = createWorld([[0, 2, 0, BLOCK.FURNACE], [0, 1, 0, BLOCK.HOPPER], [0, 0, 0, BLOCK.CHEST]], ['0,0']);
const fullHoppers = new Map([['0,1,0', createHopperState()]]);
const fullFurnaces = new Map([['0,2,0', createFurnaceState()]]);
fullFurnaces.get('0,2,0').slots[2] = { id: 'iron_ingot', count: 1, durability: null };
const fullChests = new Map([['0,0,0', Array.from({ length: 27 }, () => ({ id: 'iron_ingot', count: 64, durability: null }))]]);
for (let frame = 0; frame < 20; frame++) updateHoppers(0.25, fullWorld, fullHoppers, fullFurnaces, fullChests);
assert.equal(fullFurnaces.get('0,2,0').slots[2].count, 1, 'a full output chest leaves the ingot in the furnace');
assert.ok(fullHoppers.get('0,1,0').slots.every((stack) => stack === null), 'a full destination does not duplicate or buffer the item');

const unloadWorld = createWorld([[15, 1, 0, BLOCK.HOPPER], [16, 1, 0, BLOCK.CHEST]], ['0,0']);
const unloadHoppers = new Map([['15,1,0', createHopperState(1, 'horizontal')]]);
unloadHoppers.get('15,1,0').slots[0] = { id: 'diamond_pickaxe', count: 1, durability: 33, enchantments: { efficiency: 1 } };
const unloadChests = new Map([['16,1,0', Array(27).fill(null)]]);
for (let frame = 0; frame < 8; frame++) updateHoppers(0.25, unloadWorld, unloadHoppers, new Map(), unloadChests);
assert.equal(unloadHoppers.get('15,1,0').slots[0].id, 'diamond_pickaxe', 'an unloaded destination chunk pauses transfer');
unloadWorld.loaded.add('1,0');
updateHoppers(0.25, unloadWorld, unloadHoppers, new Map(), unloadChests);
assert.equal(unloadHoppers.get('15,1,0').slots[0], null, 'transfer resumes after the destination chunk reloads');
assert.deepEqual(unloadChests.get('16,1,0')[0], { id: 'diamond_pickaxe', count: 1, durability: 33, enchantments: { efficiency: 1 } }, 'resumed transfer preserves durability and enchantments');

const directionWorld = createWorld([[1, 1, 0, BLOCK.CHEST], [0, 1, 0, BLOCK.HOPPER], [0, 0, 0, BLOCK.CHEST]], ['0,0']);
const directionHoppers = new Map([['0,1,0', createHopperState(1, 'down')]]);
directionHoppers.get('0,1,0').slots[0] = { id: 'stone', count: 1, durability: null };
const directionChests = new Map([['0,0,0', Array(27).fill(null)], ['1,1,0', Array(27).fill(null)]]);
assert.equal(transferHopper(directionWorld, directionHoppers, new Map(), directionChests, '0,1,0'), true);
assert.equal(directionChests.get('0,0,0')[0].id, 'stone');
assert.equal(directionChests.get('1,1,0')[0], null, 'a down output never diverts to the horizontal container');
directionChests.get('0,0,0').fill(null);
directionHoppers.get('0,1,0').slots[0] = { id: 'stone', count: 1, durability: null };
directionHoppers.get('0,1,0').output = 'horizontal';
assert.equal(transferHopper(directionWorld, directionHoppers, new Map(), directionChests, '0,1,0'), true);
assert.equal(directionChests.get('1,1,0')[0].id, 'stone');
assert.equal(directionChests.get('0,0,0')[0], null, 'a horizontal output never diverts downward');
directionChests.get('1,1,0').fill({ id: 'stone', count: 64, durability: null });
directionHoppers.get('0,1,0').slots[0] = { id: 'stone', count: 1, durability: null };
assert.equal(transferHopper(directionWorld, directionHoppers, new Map(), directionChests, '0,1,0'), false, 'a full specified output waits instead of changing direction');
assert.equal(directionHoppers.get('0,1,0').slots[0].count, 1);
assert.equal(directionChests.get('0,0,0')[0], null);

const invalidWorld = createWorld([[0, 2, 0, BLOCK.CHEST], [0, 1, 0, BLOCK.HOPPER], [0, 0, 0, BLOCK.FURNACE]], ['0,0']);
const invalidHoppers = new Map([['0,1,0', createHopperState()]]);
invalidHoppers.get('0,1,0').slots[0] = { id: 'coal', count: 2, durability: null };
const invalidFurnaces = new Map([['0,0,0', createFurnaceState()]]);
assert.equal(transferHopper(invalidWorld, invalidHoppers, invalidFurnaces, new Map([['0,2,0', Array(27).fill(null)]]), '0,1,0'), false, 'a hopper never inserts fuel or non-smeltable items into a furnace input');
assert.equal(invalidHoppers.get('0,1,0').slots[0].count, 2);
assert.equal(invalidFurnaces.get('0,0,0').slots[0], null);
assert.equal(ITEMS.hopper.blockId, BLOCK.HOPPER);
console.log('Hopper tests passed: save sanitization, three-ore smelting and XP, full output, chunk pause/resume, metadata preservation and fuel exclusion.');
