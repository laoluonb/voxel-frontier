import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { ITEMS, Inventory, enchantmentField, splitItemStack, mergeItemDrop } from '../src/items.js';
import { BLOCK, BLOCKS } from '../src/world.js';
import { animalCollider } from '../src/animals.js';

const source = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const transferSection = source.slice(source.indexOf('function canMergeStacks'), source.indexOf('function transferArmor'));
const transferState = {
  modal: 'inventory',
  activeChestKey: null,
  activeHopperKey: null,
  inventory: { slots: Array(36).fill(null) },
  chests: new Map(),
  hoppers: new Map(),
};
const transfer = new Function('state', 'ITEMS', 'enchantmentField', `${transferSection}; return { quickTransferInventorySlot, quickTransferContainerSlot };`)(
  transferState, ITEMS, enchantmentField,
);
transferState.inventory.slots.fill({ id: 'dirt', count: 64, durability: null });
transferState.inventory.slots[0] = { id: 'stone', count: 64, durability: null };
transferState.inventory.slots[9] = { id: 'stone', count: 60, durability: null };
assert.equal(transfer.quickTransferInventorySlot(0), 4, 'hotbar shift-click merges into the main inventory');
assert.equal(transferState.inventory.slots[0].count, 60, 'hotbar shift-click keeps the untransferred remainder');
assert.equal(transferState.inventory.slots[9].count, 64);
transferState.inventory.slots[10] = { id: 'dirt', count: 64, durability: null };
for (let index = 0; index < 9; index++) transferState.inventory.slots[index] = null;
transferState.inventory.slots[9] = { id: 'cobblestone', count: 8, durability: null };
assert.equal(transfer.quickTransferInventorySlot(9), 8, 'inventory shift-click moves items to an empty hotbar slot');
assert.equal(transferState.inventory.slots[9], null);
assert.equal(transferState.inventory.slots.slice(0, 9).find((stack) => stack?.id === 'cobblestone')?.count, 8);

transferState.modal = 'chest';
transferState.activeChestKey = '0,1,0';
const chest = Array(27).fill(null);
chest[0] = { id: 'diamond_pickaxe', count: 1, durability: 33, enchantments: { efficiency: 1 } };
chest[1] = { id: 'stone', count: 70, durability: null };
transferState.chests.set('0,1,0', chest);
transferState.inventory.slots.fill(null);
assert.equal(transfer.quickTransferContainerSlot('chest', 0), 1, 'chest shift-click moves equipment into the player inventory');
assert.deepEqual(transferState.inventory.slots[0], { id: 'diamond_pickaxe', count: 1, durability: 33, enchantments: { efficiency: 1 } });
assert.equal(chest[0], null);
transferState.inventory.slots.fill({ id: 'dirt', count: 64, durability: null });
transferState.inventory.slots[1] = null;
assert.equal(transfer.quickTransferContainerSlot('chest', 1), 64, 'chest shift-click fills available inventory stacks first');
assert.equal(chest[1].count, 6, 'a full destination preserves the remaining chest stack');
assert.equal(transferState.inventory.countItem, undefined, 'the transfer helper does not depend on inventory convenience methods');
assert.match(source, /event\.shiftKey && \['inventory', 'chest', 'hopper'\]\.includes\(container\)[\s\S]*?quickTransferInventorySlot/, 'inventory clicks route shift actions through scene-aware quick transfer');

const interactSection = source.slice(source.indexOf('function interactBlock'), source.indexOf('function toggleDoor'));
let placements = 0;
let chestOpens = 0;
let hopperOpens = 0;
const blockState = { facing: 0 };
const interactionState = {
  target: { type: 'block', id: BLOCK.CHEST, x: 1, y: 2, z: 3 },
  inventory: { heldItem: () => ({ type: 'block' }) },
  hoppers: new Map([['1,2,3', { facing: 0 }]]),
  world: { getBlockState: () => blockState, rebuildChunksAroundBlock() {} },
  saveDirty: false,
};
const interactionKeys = new Set(['ShiftLeft']);
const interactBlock = new Function('state', 'BLOCK', 'BLOCKS', 'keys', 'useHoe', 'usePotato', 'useWheatSeeds', 'useBoneMeal', 'searchTowerChest', 'interactSupplyLine', 'useBucket', 'placeBlock', 'openTrade', 'openInventory', 'openFurnace', 'openChest', 'openHopper', 'openAnvilEnchant', 'sleepInBed', 'toggleDoor', 'toast', 'playSound', 'refreshHotbar', `${interactSection}; return interactBlock;`)(
  interactionState, BLOCK, BLOCKS, interactionKeys, () => false, () => false, () => false, () => false, () => false, () => false, () => false,
  () => { placements++; }, () => {}, () => {}, () => {}, () => { chestOpens++; }, () => { hopperOpens++; }, () => {}, () => {}, () => {}, () => {}, () => {}, () => {},
);
assert.equal(interactBlock(), true);
assert.equal(placements, 1, 'shift right-click with a block places against a chest surface');
assert.equal(chestOpens, 0, 'shift placement does not open the chest');
interactionKeys.clear();
interactBlock();
assert.equal(chestOpens, 1, 'ordinary right-click still opens the chest');
interactionState.target.id = BLOCK.HOPPER;
interactionState.inventory.heldItem = () => null;
interactionKeys.add('ShiftLeft');
interactBlock();
assert.equal(interactionState.hoppers.get('1,2,3').facing, 1, 'empty-handed shift right-click still rotates a hopper');
assert.equal(blockState.facing, 1, 'hopper rotation persists to the block state');

const movementSection = source.slice(source.indexOf('function collidesPlayer'), source.indexOf('function updateCamera'));
function createMovementState({ water = false, climbing = false } = {}) {
  const player = {
    position: new THREE.Vector3(0.5, 50, 0.5), velocityY: 0, grounded: true, wasGrounded: true,
    peakY: -Infinity, climbing: false, attackTimer: 0, yaw: 0, pitch: 0, bobPhase: 0, moving: false,
  };
  const state = {
    gameStarted: true, paused: false, modal: null, survival: { dead: false }, mode: 'survival', ridingBoat: null,
    bowCharging: false, bowCharge: 0, mining: false, jumpQueued: false, world: null,
  };
  state.world = {
    canPlayerFit(x, y) { return y >= 50 && y < 60; },
    blocksMovement(_x, y) { return y < 50; },
    isClimbable() { return climbing; },
    getBlock(_x, y) { return water && y === 50 ? 1 : 0; },
  };
  const keys = new Set();
  const update = new Function('state', 'player', 'keys', 'THREE', 'clamp', 'BLOCK', 'boatManager', 'tickSurvival', 'fallDamage', 'hurtPlayer', 'killPlayer', 'updateCamera', `${movementSection}; return updatePlayer;`)(
    state, player, keys, THREE, (value, min, max) => Math.max(min, Math.min(max, value)), { WATER: 1 },
    { entities: [] }, () => [], () => 0, () => {}, () => {}, () => {},
  );
  return { state, player, keys, update };
}

function jumpApex(secondJumpAt = null) {
  const scenario = createMovementState();
  scenario.state.jumpQueued = true;
  scenario.update(1 / 60);
  assert.equal(scenario.player.grounded, false, 'taking off clears grounded immediately');
  let apex = scenario.player.position.y;
  for (let frame = 1; frame <= 120; frame++) {
    if (secondJumpAt !== null && frame === secondJumpAt) scenario.state.jumpQueued = true;
    scenario.update(1 / 60);
    apex = Math.max(apex, scenario.player.position.y);
  }
  return { apex, scenario };
}
const single = jumpApex();
const doubleAttempt = jumpApex(11);
assert.ok(Math.abs(single.apex - doubleAttempt.apex) < 1e-9, 'a second space press about 180ms after takeoff does not increase apex');
assert.equal(doubleAttempt.scenario.player.grounded, true, 'normal falling restores grounded on a standable surface');
doubleAttempt.scenario.state.jumpQueued = true;
doubleAttempt.scenario.update(1 / 60);
assert.ok(doubleAttempt.scenario.player.velocityY > 7, 'jumping works again after landing');

const water = createMovementState({ water: true });
water.player.grounded = false;
water.state.jumpQueued = true;
water.update(1 / 60);
assert.ok(water.player.velocityY > 4 && water.player.velocityY < 5, 'water movement keeps its swim-up impulse');
const climb = createMovementState({ climbing: true });
climb.keys.add('KeyW');
climb.state.jumpQueued = true;
climb.update(1 / 60);
assert.ok(Math.abs(climb.player.velocityY - 3.2) < 1e-9, 'climbing keeps its climb speed instead of jumping');
assert.equal(climb.state.jumpQueued, false);
assert.deepEqual(animalCollider({ species: 'sheep', baby: false }), { radius: 0.38, height: 1.2 });
assert.deepEqual(animalCollider({ species: 'cow', baby: true }), { radius: 0.42 * 0.55, height: 1.35 * 0.55 });
assert.deepEqual(animalCollider({ species: 'chicken', baby: false }), { radius: 0.28, height: 1 });
const rescueSection = source.slice(source.indexOf('function safeAnimalPosition'), source.indexOf('function placeBlock'));
const rescueEntity = {
  species: 'sheep', baby: true, health: 4, growth: 12, love: 7, sheared: true, woolRegrow: 9,
  position: new THREE.Vector3(0.5, 60, 0.5), group: new THREE.Group(),
};
rescueEntity.group.position.copy(rescueEntity.position);
const rescueState = {
  world: {
    canEntityFit(x) { return x > 1; },
    blocksMovement() { return true; },
    isChunkLoaded() { return true; },
  },
  saveDirty: false,
};
const rescueManagers = [{ entities: [rescueEntity] }, { entities: [] }, { entities: [] }];
const rescueStuckAnimals = new Function('state', 'THREE', 'animalCollider', 'sheepManager', 'chickenManager', 'cowManager', `${rescueSection}; return rescueStuckAnimals;`)(
  rescueState, THREE, animalCollider, ...rescueManagers,
);
rescueStuckAnimals();
assert.ok(rescueEntity.position.x > 1 && rescueEntity.position.y === 60, 'a stuck old-save animal moves only to a nearby supported empty position');
assert.equal(rescueEntity.health, 4);
assert.equal(rescueEntity.growth, 12);
assert.equal(rescueEntity.love, 7);
assert.equal(rescueEntity.sheared, true);
assert.equal(rescueEntity.woolRegrow, 9);
assert.equal(rescueState.saveDirty, true);
const boneMealSection = source.slice(source.indexOf('function useBoneMeal'), source.indexOf('function useBucket'));
const boneMealState = {
  mode: 'survival', saveDirty: false,
  inventory: { slots: [{ id: 'bone_meal', count: 3, durability: null }], selected: 0, consumeSelected() { this.slots[this.selected].count--; if (this.slots[this.selected].count <= 0) this.slots[this.selected] = null; } },
  target: { type: 'block', id: BLOCK.WHEAT, x: 1, y: 2, z: 3 },
  world: { fertilizeCrop: () => ({ ok: true }) },
};
const boneMealToasts = [];
const useBoneMeal = new Function('state', 'BLOCK', 'spawnParticles', 'playSound', 'toast', 'refreshHotbar', 'updateTarget', `${boneMealSection}; return useBoneMeal;`)(
  boneMealState, BLOCK, () => {}, () => {}, (message) => boneMealToasts.push(message), () => {}, () => {},
);
assert.equal(useBoneMeal(), true);
assert.equal(boneMealState.inventory.slots[0].count, 2, 'successful fertilization consumes exactly one bone meal');
assert.equal(boneMealState.saveDirty, true);
boneMealState.world.fertilizeCrop = () => ({ ok: false, reason: 'mature' });
assert.equal(useBoneMeal(), true);
assert.equal(boneMealState.inventory.slots[0].count, 2, 'already mature crops do not consume bone meal');
boneMealState.target.id = BLOCK.STONE;
assert.equal(useBoneMeal(), false, 'bone meal ignores non-crop targets');

const armorInventory = new Inventory();
armorInventory.slots.fill(null);
const damagedArmor = { id: 'iron_helmet', count: 1, durability: 12, enchantments: { protection: 1 } };
assert.equal(armorInventory.addItem(damagedArmor.id, 1, damagedArmor.durability, damagedArmor.enchantments), 0);
assert.deepEqual(armorInventory.slots[0], damagedArmor, 'armor pickup keeps its exact remaining durability and enchantment');
assert.equal(splitItemStack(damagedArmor.id, 1, 12, damagedArmor.enchantments)[0].durability, 12, 'armor splitting preserves durability');
const armorDrops = [];
assert.equal(mergeItemDrop(armorDrops, damagedArmor.id, 1, 12, new THREE.Vector3(), 0, null, null, damagedArmor.enchantments), null);
armorDrops.push({ ...damagedArmor, position: new THREE.Vector3(0.1, 0, 0) });
assert.equal(mergeItemDrop(armorDrops, damagedArmor.id, 1, 99, new THREE.Vector3(), 0, null, null, damagedArmor.enchantments), null, 'armor with different durability never merges into a full-damage stack');
const restoredArmor = new Inventory();
restoredArmor.fromJSON(JSON.parse(JSON.stringify(armorInventory.toJSON())));
assert.equal(restoredArmor.slots[0].durability, 12, 'armor durability survives a save round trip');
assert.deepEqual(restoredArmor.slots[0].enchantments, { protection: 1 }, 'armor enchantment survives a save round trip');

const lootSection = source.slice(source.indexOf('function dropMonsterLoot'), source.indexOf('function dropSheepLoot'));
const lootDrops = [];
const lootState = { saveDirty: false };
const dropMonsterLoot = new Function('state', 'grantPlayerXp', 'spawnItemDrop', `${lootSection}; return dropMonsterLoot;`)(
  lootState, () => {}, (id, count) => lootDrops.push([id, count]),
);
dropMonsterLoot({ ranged: true, position: { x: 1, y: 2, z: 3 } });
const boneDrop = lootDrops.find(([id]) => id === 'bone');
assert.ok(boneDrop && boneDrop[1] >= 1 && boneDrop[1] <= 2, 'skeleton archers drop bones');
assert.equal(lootState.saveDirty, true);
console.log('Control tests passed: shift transfer conservation, metadata, jump physics, animal collision/rescue, skeleton bones and success-only bone meal.');
