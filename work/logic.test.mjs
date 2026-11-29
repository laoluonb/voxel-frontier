import assert from 'node:assert/strict';
import { ITEMS, Inventory, matchRecipe, consumeRecipeItems, createFurnaceState, tickFurnace, RECIPES, canFitRecipe, splitItemStack, mergeItemDrop, ITEM_DROP_MERGE_RADIUS, SMELTING, enchantStack, getEnchantLevel, canEnchantStack, getEnchantBookUpgrade, applyEnchantBook } from '../src/items.js';
import { createSurvivalState, damageSurvival, healSurvival, eatFood, fallDamage, tickSurvival, addPlayerXp, getPlayerLevel, spendPlayerLevels } from '../src/survival.js';
import { MonsterManager, MONSTER, SKELETON, findPath, hasTorchNearby, isDarkSpawnLocation } from '../src/monsters.js';
import { ArrowManager } from '../src/projectiles.js';
import { SheepManager, ChickenManager, CowManager } from '../src/animals.js';
import { BoatManager } from '../src/boats.js';
import { createFishingState, castFishing, updateFishing, reelFishing } from '../src/fishing.js';
import * as THREE from 'three';
import { BLOCK } from '../src/world.js';
import { createExplorationState, restoreExplorationState, recordExploredChunk, discoverNearbyRuins, buildMapView, getRuinSite } from '../src/exploration.js';

const inventory = new Inventory();
assert.equal(inventory.slots[0].id, 'wooden_pickaxe');
assert.equal(inventory.countItem('planks'), 16);
assert.equal(inventory.addItem('stone', 100), 0);
assert.equal(inventory.countItem('stone'), 100);
assert.equal(inventory.removeItem('stone', 90), 0);
assert.equal(inventory.countItem('stone'), 10);

const grid = (size, entries) => {
  const slots = Array(size * size).fill(null);
  for (const [index, id, count = 1] of entries) slots[index] = { id, count };
  return slots;
};

assert.equal(matchRecipe(grid(1, [[0, 'log']]), 1)?.id, 'planks');
assert.equal(matchRecipe(grid(1, [[0, 'birch_log']]), 1)?.id, 'birch_planks');
assert.equal(matchRecipe(grid(2, [[0, 'log'], [3, 'diamond']]), 2), null, 'unrelated items in a shapeless grid do not create a recipe');
assert.equal(matchRecipe(grid(1, [[0, 'log', 2]]), 1)?.id, 'planks', 'a stack can satisfy a shapeless recipe without requiring its entire count');
assert.equal(matchRecipe(grid(2, [[0, 'planks'], [2, 'planks']]), 2)?.id, 'stick');
assert.equal(matchRecipe(grid(2, [[0, 'planks'], [1, 'planks'], [2, 'planks'], [3, 'planks']]), 2)?.id, 'crafting_table');
assert.equal(matchRecipe(grid(3, [[0, 'planks'], [1, 'planks'], [2, 'planks'], [4, 'stick'], [7, 'stick']]), 3)?.id, 'wooden_pickaxe');
assert.equal(matchRecipe(grid(3, [[0, 'cobblestone'], [1, 'cobblestone'], [2, 'cobblestone'], [3, 'cobblestone'], [5, 'cobblestone'], [6, 'cobblestone'], [7, 'cobblestone'], [8, 'cobblestone']]), 3)?.id, 'furnace');
assert.equal(matchRecipe(grid(3, [[0, 'planks'], [1, 'planks'], [4, 'stick'], [7, 'stick']]), 3)?.id, 'wooden_hoe');
assert.equal(matchRecipe(grid(3, [[0, 'cobblestone'], [1, 'cobblestone'], [4, 'stick'], [7, 'stick']]), 3)?.id, 'stone_hoe');
assert.equal(matchRecipe(grid(3, [[0, 'iron_ingot'], [1, 'iron_ingot'], [4, 'stick'], [7, 'stick']]), 3)?.id, 'iron_hoe');
assert.equal(matchRecipe(grid(3, [[0, 'wheat'], [1, 'wheat'], [2, 'wheat']]), 3)?.id, 'bread');
assert.equal(matchRecipe(grid(3, [[0, 'planks'], [3, 'planks'], [6, 'stick']]), 3)?.id, 'wooden_sword');
assert.equal(matchRecipe(grid(3, [[0, 'cobblestone'], [3, 'cobblestone'], [6, 'stick']]), 3)?.id, 'stone_sword');
assert.equal(matchRecipe(grid(3, [[0, 'planks'], [1, 'planks'], [3, 'planks'], [4, 'planks'], [6, 'planks'], [7, 'planks']]), 3)?.id, 'door');
assert.equal(matchRecipe(grid(3, [[0, 'stick'], [2, 'stick'], [3, 'stick'], [4, 'stick'], [5, 'stick'], [6, 'stick'], [8, 'stick']]), 3)?.id, 'ladder');
assert.equal(matchRecipe(grid(3, [[0, 'iron_ingot'], [1, 'iron_ingot'], [2, 'iron_ingot'], [3, 'iron_ingot'], [5, 'iron_ingot']]), 3)?.id, 'iron_helmet');
assert.equal(matchRecipe(grid(3, [[0, 'iron_ingot'], [2, 'iron_ingot'], [4, 'iron_ingot']]), 3)?.id, 'bucket');
assert.equal(matchRecipe(grid(3, [[0, 'iron_ingot'], [1, 'iron_ingot'], [2, 'iron_ingot'], [3, 'iron_ingot'], [4, 'stone_bricks'], [5, 'iron_ingot'], [6, 'iron_ingot'], [7, 'iron_ingot'], [8, 'iron_ingot']]), 3)?.id, 'anvil');
assert.equal(matchRecipe(grid(3, [[0, 'stone_bricks'], [1, 'diamond'], [2, 'stone_bricks'], [3, 'stone_bricks'], [4, 'book'], [5, 'stone_bricks'], [6, 'stone_bricks'], [7, 'stone_bricks'], [8, 'stone_bricks']]), 3)?.id, 'enchanting_table');
assert.equal(matchRecipe(grid(3, [[0, 'iron_ingot'], [3, 'iron_ingot'], [6, 'stick']]), 3)?.id, 'iron_sword');
assert.equal(matchRecipe(grid(3, [[0, 'diamond'], [3, 'diamond'], [6, 'stick']]), 3)?.id, 'diamond_sword');
assert.equal(matchRecipe(grid(3, [[0, 'diamond'], [1, 'diamond'], [2, 'diamond'], [3, 'diamond'], [5, 'diamond']]), 3)?.id, 'diamond_helmet');
assert.equal(matchRecipe(grid(3, [[0, 'diamond'], [2, 'diamond'], [3, 'diamond'], [4, 'diamond'], [5, 'diamond'], [6, 'diamond'], [7, 'diamond'], [8, 'diamond']]), 3)?.id, 'diamond_chestplate');
assert.equal(matchRecipe(grid(3, [[0, 'diamond'], [1, 'diamond'], [2, 'diamond'], [3, 'diamond'], [5, 'diamond'], [6, 'diamond'], [8, 'diamond']]), 3)?.id, 'diamond_leggings');
assert.equal(matchRecipe(grid(3, [[0, 'diamond'], [2, 'diamond'], [3, 'diamond'], [5, 'diamond']]), 3)?.id, 'diamond_boots');
assert.equal(matchRecipe(grid(3, [[0, 'wool'], [1, 'wool'], [2, 'wool'], [3, 'planks'], [4, 'planks'], [5, 'planks']]), 3)?.id, 'wool_bed');
assert.equal(matchRecipe(grid(3, [[0, 'planks'], [1, 'stick'], [2, 'planks'], [3, 'planks'], [4, 'stick'], [5, 'planks']]), 3)?.id, 'fence');
assert.equal(matchRecipe(grid(3, [[0, 'stick'], [1, 'planks'], [2, 'stick'], [3, 'stick'], [4, 'planks'], [5, 'stick']]), 3)?.id, 'fence_gate');
assert.equal(matchRecipe(grid(3, [[0, 'planks'], [3, 'planks'], [4, 'planks'], [6, 'planks'], [7, 'planks'], [8, 'planks']]), 3)?.id, 'stairs');
assert.equal(matchRecipe(grid(3, [[0, 'planks'], [1, 'planks'], [2, 'planks']]), 3)?.id, 'slab');
assert.equal(matchRecipe(grid(3, [[1, 'stick'], [2, 'string'], [3, 'stick'], [5, 'string'], [7, 'stick'], [8, 'string']]), 3)?.id, 'bow');
assert.equal(matchRecipe(grid(3, [[0, 'stick'], [1, 'flint'], [2, 'feather']]), 3)?.id, 'arrow');
assert.equal(matchRecipe(grid(3, [[0, 'stick'], [1, 'string'], [2, 'flint'], [3, 'feather']]), 3), null, 'arrows no longer require string');
const unrelatedCookieGrid = grid(3, [[0, 'wheat', 3], [1, 'sugar', 2], [2, 'stick'], [3, 'stone'], [4, 'diamond']]);
assert.equal(matchRecipe(unrelatedCookieGrid, 3), null, 'unrelated items cannot pad a shapeless cookie recipe');
const stackedCookieGrid = grid(3, [[0, 'wheat', 3], [1, 'sugar', 2]]);
const cookieRecipe = matchRecipe(stackedCookieGrid, 3);
assert.equal(cookieRecipe?.id, 'cookie', 'stacked ingredients can satisfy a shapeless recipe');
assert.equal(consumeRecipeItems(stackedCookieGrid, cookieRecipe), true, 'crafting consumes the full stacked ingredient counts');
assert.deepEqual(stackedCookieGrid, Array(9).fill(null), 'consumed ingredient stacks are cleared without partial deduction');
assert.equal(matchRecipe(grid(3, [[0, 'planks'], [1, 'iron_ingot'], [2, 'planks'], [3, 'iron_ingot'], [4, 'iron_ingot'], [5, 'iron_ingot'], [7, 'iron_ingot']]), 3)?.id, 'shield');
assert.equal(matchRecipe(grid(2, [[0, 'iron_ingot'], [3, 'iron_ingot']]), 2)?.id, 'shears');
assert.equal(matchRecipe(grid(3, [[0, 'planks'], [2, 'planks'], [4, 'planks']]), 3)?.id, 'bowl');
assert.equal(matchRecipe(grid(3, [[0, 'bowl'], [1, 'brown_mushroom'], [2, 'red_mushroom']]), 3)?.id, 'mushroom_stew');
assert.equal(matchRecipe(grid(1, [[0, 'sugarcane']]), 1)?.id, 'sugar');
assert.equal(matchRecipe(grid(3, [[0, 'sugar'], [1, 'sugar'], [2, 'sugar']]), 3)?.id, 'paper');
assert.equal(matchRecipe(grid(2, [[0, 'paper', 3], [1, 'leather']]), 2)?.id, 'book');
assert.equal(matchRecipe(grid(2, [[0, 'charcoal'], [2, 'stick']]), 2)?.id, 'charcoal_torch');
assert.equal(matchRecipe(grid(3, [[0, 'paper'], [1, 'paper'], [2, 'paper'], [3, 'paper'], [4, 'charcoal'], [5, 'paper'], [6, 'paper'], [7, 'paper'], [8, 'paper']]), 3)?.id, 'map');
assert.equal(matchRecipe(grid(3, [[0, 'planks'], [2, 'planks'], [3, 'planks'], [4, 'planks'], [5, 'planks']]), 3)?.id, 'boat');
assert.equal(matchRecipe(grid(3, [[1, 'stick'], [3, 'stick'], [4, 'string'], [6, 'string']]), 3)?.id, 'fishing_rod');
assert.equal(matchRecipe(grid(3, [[0, 'cobblestone'], [3, 'cobblestone'], [4, 'cobblestone'], [6, 'cobblestone'], [7, 'cobblestone'], [8, 'cobblestone']]), 3)?.id, 'cobblestone_stairs');
assert.equal(matchRecipe(grid(3, [[0, 'iron_ingot'], [1, 'iron_ingot'], [2, 'iron_ingot'], [3, 'iron_ingot'], [4, 'chest'], [5, 'iron_ingot']]), 3)?.id, 'hopper');
assert.equal(matchRecipe(grid(3, [[0, 'iron_ingot'], [1, 'iron_ingot'], [2, 'iron_ingot'], [3, 'iron_ingot'], [4, 'chest'], [5, 'iron_ingot'], [7, 'iron_ingot']]), 3)?.id, undefined, 'six iron ingots no longer match the hopper recipe');
assert.equal(matchRecipe(grid(1, [[0, 'bone']]), 1)?.id, 'bone_meal');
assert.equal(RECIPES.length, 73);
assert.equal(ITEMS.wooden_hoe.tool, 'hoe');
assert.equal(ITEMS.stone_hoe.tool, 'hoe');
assert.equal(ITEMS.iron_hoe.unlock, undefined);
assert.equal(ITEMS.iron_sword.damage, 8);
assert.equal(ITEMS.iron_sword.durability, 251);
assert.equal(ITEMS.cooked_mutton.hunger, 8);
assert.equal(SMELTING.raw_mutton.result, 'cooked_mutton');
assert.equal(ITEMS.cooked_chicken.hunger, 6);
assert.equal(SMELTING.raw_chicken.result, 'cooked_chicken');
assert.equal(SMELTING.raw_beef.result, 'cooked_beef');
assert.equal(SMELTING.raw_fish.result, 'cooked_fish');
assert.equal(SMELTING.potato.result, 'baked_potato');

const plankRecipe = RECIPES.find((recipe) => recipe.id === 'planks');
assert.equal(canFitRecipe(grid(1, [[0, 'log']]), plankRecipe), true, 'array inventories still satisfy recipe checks');
const offhandRecipeInventory = new Inventory();
offhandRecipeInventory.slots.fill(null);
offhandRecipeInventory.offhand = { id: 'log', count: 1, durability: null };
assert.equal(canFitRecipe(offhandRecipeInventory, plankRecipe), true, 'recipe hints and auto-fill accept offhand materials');
assert.equal(canFitRecipe(offhandRecipeInventory, RECIPES.find((recipe) => recipe.id === 'furnace')), false, 'offhand materials do not satisfy missing recipe ingredients');
assert.equal(ITEMS.wheat_seeds.name, '小麦种子');
assert.equal(ITEMS.wheat_seeds.maxStack, 64, 'wheat seeds stack for repeatable farming');
assert.equal(ITEMS.ruin_blade.damage, 9, 'the ruin blade is a unique exploration reward');
assert.equal(ITEMS.diamond_sword.damage, 10, 'the diamond sword upgrades late-game melee damage');
assert.equal(ITEMS.diamond_helmet.armor + ITEMS.diamond_chestplate.armor + ITEMS.diamond_leggings.armor + ITEMS.diamond_boots.armor, 20, 'full diamond armor provides twenty defense');
assert.equal(SMELTING.birch_log.result, 'charcoal', 'birch logs can be processed into charcoal');
const xpState = createSurvivalState();
assert.equal(addPlayerXp(xpState, 8), 2, 'mining and combat experience can raise multiple player levels');
assert.equal(getPlayerLevel(xpState.xp), 2);
assert.equal(spendPlayerLevels(xpState, 1), true, 'enchanting spends player levels');
assert.equal(getPlayerLevel(xpState.xp), 1);
const enchantedPickaxe = { id: 'diamond_pickaxe', count: 1, durability: ITEMS.diamond_pickaxe.durability, enchantments: {} };
assert.equal(canEnchantStack(enchantedPickaxe, 'efficiency'), true);
assert.equal(enchantStack(enchantedPickaxe, 'efficiency'), true);
assert.equal(getEnchantLevel(enchantedPickaxe, 'efficiency'), 1);
assert.equal(canEnchantStack(enchantedPickaxe, 'protection'), false, 'protection only applies to armor');
const enchantedArmor = { id: 'iron_chestplate', count: 1, durability: ITEMS.iron_chestplate.durability, enchantments: {} };
assert.equal(enchantStack(enchantedArmor, 'protection'), true);
const enchantInventory = new Inventory();
enchantInventory.slots.fill(null);
enchantInventory.slots[0] = enchantedPickaxe;
const originalRandom = Math.random;
Math.random = () => 0;
enchantStack(enchantedPickaxe, 'unbreaking');
assert.equal(enchantInventory.damageStack(enchantedPickaxe), false, 'unbreaking can avoid durability loss');
Math.random = originalRandom;
for (const [level, roll, avoided] of [[1, 0.4, true], [2, 0.6, true], [3, 0.7, true], [3, 0.8, false]]) {
  const tool = { id: 'iron_pickaxe', count: 1, durability: 100, enchantments: { unbreaking: level } };
  const testInventory = new Inventory();
  testInventory.slots.fill(null);
  testInventory.slots[0] = tool;
  Math.random = () => roll;
  const before = tool.durability;
  testInventory.damageStack(tool);
  assert.equal(tool.durability === before, avoided, `unbreaking ${level} uses its scaled avoidance chance at roll ${roll}`);
}
Math.random = originalRandom;
const restoredEnchantInventory = new Inventory();
restoredEnchantInventory.fromJSON(enchantInventory.toJSON());
assert.equal(getEnchantLevel(restoredEnchantInventory.slots[0], 'efficiency'), 1, 'enchantments survive inventory serialization');
const bookTarget = { id: 'iron_pickaxe', count: 1, durability: 100, enchantments: { efficiency: 1 } };
const unbreakingBook = { id: 'enchanted_book', count: 1, durability: null, enchantments: { unbreaking: 1 } };
assert.deepEqual(getEnchantBookUpgrade(bookTarget, unbreakingBook), { id: 'unbreaking', level: 1 });
assert.deepEqual(applyEnchantBook(bookTarget, unbreakingBook), { id: 'unbreaking', level: 1 });
assert.equal(getEnchantLevel(bookTarget, 'unbreaking'), 1, 'an anvil book applies its enchantment');
assert.equal(getEnchantLevel(bookTarget, 'efficiency'), 1, 'applying a book preserves existing enchantments');
assert.equal(applyEnchantBook(bookTarget, unbreakingBook), null, 'a book cannot downgrade or duplicate an existing enchantment');
const bookTradeInventory = new Inventory();
bookTradeInventory.slots.fill(null);
bookTradeInventory.addItem('emerald', 8);
assert.equal(bookTradeInventory.exchangeItems('emerald', 8, 'enchanted_book', 1, { unbreaking: 1 }), true);
assert.equal(getEnchantLevel(bookTradeInventory.slots[0], 'unbreaking'), 1, 'trading preserves enchanted book data');
const duplicateTools = new Inventory();
duplicateTools.slots.fill(null);
duplicateTools.slots[0] = { id: 'wooden_pickaxe', count: 1, durability: ITEMS.wooden_pickaxe.durability };
duplicateTools.slots[1] = { id: 'wooden_pickaxe', count: 1, durability: ITEMS.wooden_pickaxe.durability };
duplicateTools.selected = 0;
assert.equal(enchantStack(duplicateTools.heldStack(), 'efficiency'), true);
assert.equal(getEnchantLevel(duplicateTools.slots[0], 'efficiency'), 1, 'the selected pickaxe receives the enchantment');
assert.equal(getEnchantLevel(duplicateTools.slots[1], 'efficiency'), 0, 'an identical second pickaxe remains unenchanted');
assert.equal(ITEMS.wooden_pickaxe.enchantments, undefined, 'shared item definitions never receive enchantments');
duplicateTools.selected = 1;
assert.equal(getEnchantLevel(duplicateTools.heldItem(), 'efficiency'), 0, 'the second held pickaxe exposes its own unenchanted state');
const exploration = createExplorationState();
assert.equal(recordExploredChunk(exploration, 0, 0), true);
assert.equal(recordExploredChunk(exploration, 0, 0), false, 'revisiting a chunk does not duplicate map records');
const ruin = getRuinSite(12345, 0, 0);
assert.equal(discoverNearbyRuins(exploration, 12345, ruin.x, ruin.z), true, 'entering a ruin discovers it');
recordExploredChunk(exploration, Math.floor(ruin.x / 16), Math.floor(ruin.z / 16));
const mapView = buildMapView(exploration, 12345, ruin.x, ruin.z);
assert.equal(mapView.cells.length, 81, 'the exploration map renders a 9 by 9 chunk grid');
assert.ok(mapView.cells.some((cell) => cell.explored), 'the map shows explored chunks');
assert.ok(mapView.nearest, 'the map exposes a nearby ruin clue');
exploration.claimedRuins.push(ruin.id);
assert.deepEqual(restoreExplorationState(exploration).claimedRuins, [ruin.id], 'ruin reward claims survive save restoration');
const filteredMap = buildMapView(exploration, 12345, ruin.x, ruin.z, 4, () => false);
assert.equal(filteredMap.nearest, null, 'invalid or overwritten ruin sites never become map clues');

const furnace = createFurnaceState();
furnace.slots[0] = { id: 'iron_ore', count: 2 };
furnace.slots[1] = { id: 'coal', count: 1 };
let smeltedIron = 0;
for (let i = 0; i < 160; i++) {
  if (tickFurnace(furnace, 0.05) === 'iron_ingot') smeltedIron++;
}
assert.equal(smeltedIron, 2, 'furnace completion events fire once per produced iron ingot');
assert.equal(furnace.slots[2].id, 'iron_ingot');
assert.equal(furnace.slots[2].count, 2);
assert.equal(furnace.slots[0], null);
assert.ok(furnace.burn > 30);

for (const fuelId of ['log', 'planks']) {
  const woodFurnace = createFurnaceState();
  woodFurnace.slots[0] = { id: 'iron_ore', count: 1, durability: null };
  woodFurnace.slots[1] = { id: fuelId, count: 1, durability: null };
  let result = null;
  for (let i = 0; i < 80; i++) result = tickFurnace(woodFurnace, 0.05) || result;
  assert.equal(result, 'iron_ingot', `${fuelId} can ignite the furnace as documented`);
  assert.equal(woodFurnace.slots[1], null, `${fuelId} is consumed as fuel`);
}

const changedInputFurnace = createFurnaceState();
changedInputFurnace.slots[0] = { id: 'log', count: 2, durability: null };
changedInputFurnace.slots[1] = { id: 'coal', count: 1, durability: null };
changedInputFurnace.burn = 10;
changedInputFurnace.burnMax = 10;
changedInputFurnace.progress = 3.9;
changedInputFurnace.inputId = 'log';
changedInputFurnace.slots[0] = { id: 'sand', count: 1, durability: null };
tickFurnace(changedInputFurnace, 0.01);
assert.equal(changedInputFurnace.inputId, 'sand');
assert.equal(changedInputFurnace.progress, 0.01, 'changing input type resets smelting progress');
assert.ok(changedInputFurnace.burn > 9.98 && changedInputFurnace.burn < 10, 'changing input type preserves remaining burn time');
assert.equal(changedInputFurnace.slots[2], null, 'a new input does not instantly finish using the previous recipe progress');

const sameInputFurnace = createFurnaceState();
sameInputFurnace.slots[0] = { id: 'log', count: 2, durability: null };
sameInputFurnace.slots[1] = { id: 'coal', count: 1, durability: null };
sameInputFurnace.burn = 10;
sameInputFurnace.burnMax = 10;
sameInputFurnace.progress = 3.9;
sameInputFurnace.inputId = 'log';
tickFurnace(sameInputFurnace, 0.01);
assert.ok(Math.abs(sameInputFurnace.progress - 3.91) < 1e-9, 'adding more of the same input keeps current smelting progress');

const pausedFurnace = createFurnaceState();
pausedFurnace.slots[0] = { id: 'iron_ore', count: 1, durability: null };
pausedFurnace.slots[1] = { id: 'coal', count: 1, durability: null };
pausedFurnace.inputId = 'iron_ore';
const pausedFurnaceSnapshot = structuredClone(pausedFurnace);
tickFurnace(pausedFurnace, 0);
assert.deepEqual(pausedFurnace, pausedFurnaceSnapshot, 'zero-time updates cannot ignite a furnace or consume fuel');
tickFurnace(pausedFurnace, -1);
assert.deepEqual(pausedFurnace, pausedFurnaceSnapshot, 'negative-time updates are ignored');
tickFurnace(pausedFurnace, Number.NaN);
assert.deepEqual(pausedFurnace, pausedFurnaceSnapshot, 'invalid-time updates are ignored');
tickFurnace(pausedFurnace, 0.01);
assert.equal(pausedFurnace.slots[1], null, 'normal updates can still consume fuel after resuming');
assert.equal(pausedFurnace.progress, 0.01, 'normal updates resume smelting after the pause');

const roundTrip = new Inventory();
roundTrip.fromJSON(inventory.toJSON());
assert.deepEqual(roundTrip.slots, inventory.slots);

const offhandInventory = new Inventory();
offhandInventory.offhand = { id: 'torch', count: 3, durability: null };
assert.equal(offhandInventory.countItem('torch'), 11, 'offhand stacks count toward owned materials');
const offhandReload = new Inventory();
offhandReload.fromJSON(offhandInventory.toJSON());
assert.deepEqual(offhandReload.offhand, { id: 'torch', count: 3, durability: null }, 'offhand contents survive save serialization');
offhandReload.slots.fill(null);
assert.equal(offhandReload.removeItem('torch', 2), 0);
assert.equal(offhandReload.offhand.count, 1, 'material consumption can use the offhand stack');

const fullInventory = new Inventory();
fullInventory.slots = Array.from({ length: 36 }, () => ({ id: 'stone', count: 64, durability: null }));
const overflow = fullInventory.addItem('diamond', 130);
assert.equal(overflow, 130);
const spilledStacks = splitItemStack('diamond', overflow);
assert.equal(spilledStacks.reduce((total, stack) => total + stack.count, 0), overflow);
assert.ok(spilledStacks.every((stack) => stack.count <= ITEMS.diamond.maxStack));
assert.deepEqual(splitItemStack('iron_ingot', 0), []);
assert.deepEqual(splitItemStack('missing_item', 5), []);

const damagedTool = new Inventory();
damagedTool.slots.fill(null);
assert.equal(damagedTool.addItem('wooden_pickaxe', 1, 2), 0);
assert.equal(damagedTool.slots[0].durability, 2);
const toolOverflow = fullInventory.addItem('wooden_pickaxe', 1, 2);
assert.equal(toolOverflow, 1);
const spilledTool = splitItemStack('wooden_pickaxe', toolOverflow, 2);
assert.equal(spilledTool[0].durability, 2, 'spilled tools keep their remaining durability');
const pickedUpTool = new Inventory();
pickedUpTool.slots.fill(null);
assert.equal(pickedUpTool.addItem(spilledTool[0].id, spilledTool[0].count, spilledTool[0].durability), 0);
assert.equal(pickedUpTool.slots[0].durability, 2, 'picked-up tools keep their remaining durability');

const drops = [{ id: 'stone', count: 60, durability: null, position: { x: 0, y: 0, z: 0 } }];
assert.equal(mergeItemDrop(drops, 'stone', 4, null, { x: 1, y: 0, z: 0 }), drops[0]);
assert.equal(drops[0].count, 64);
assert.equal(mergeItemDrop(drops, 'stone', 1, null, { x: 1, y: 0, z: 0 }), null, 'full stacks are not overfilled');
assert.equal(mergeItemDrop(drops, 'stone', 1, null, { x: 20, y: 0, z: 0 }), null, 'distant drops never merge regardless of runtime pressure');

let wallPresent = true;
const wallLineOfSight = (from, to) => !wallPresent || (from.x - 1) * (to.x - 1) > 0;
const wallDrops = [{ id: 'stone', count: 8, durability: null, position: { x: 1.78, y: 0.5, z: 0.5 } }];
const incomingStonePosition = { x: 0.5, y: 0.5, z: 0.5 };
assert.equal(mergeItemDrop(wallDrops, 'stone', 1, null, incomingStonePosition, 0, null, wallLineOfSight), null, 'solid walls prevent nearby drops from merging');
assert.equal(wallDrops[0].count, 8, 'rejected wall-crossing merges conserve the target count');
wallPresent = false;
assert.equal(mergeItemDrop(wallDrops, 'stone', 1, null, incomingStonePosition, 0, null, wallLineOfSight), wallDrops[0], 'removing the wall restores normal merging');
assert.equal(wallDrops[0].count, 9, 'allowed merges transfer the full incoming count');
const blockedNearestDrop = { id: 'stone', count: 2, durability: null, position: { x: 1.2, y: 0.5, z: 0.5 } };
const clearFartherDrop = { id: 'stone', count: 3, durability: null, position: { x: 0.2, y: 0.5, z: 0.5 } };
wallPresent = true;
const candidateDrops = [blockedNearestDrop, clearFartherDrop];
assert.equal(mergeItemDrop(candidateDrops, 'stone', 1, null, incomingStonePosition, 0, null, wallLineOfSight), clearFartherDrop, 'a blocked nearest candidate does not hide a clear farther candidate');
assert.equal(candidateDrops.reduce((total, drop) => total + drop.count, 0), 6, 'candidate filtering conserves every drop count');

const partialDrops = [
  { id: 'stone', count: 10, durability: null, position: { x: 0, y: 0, z: 0 } },
  { id: 'stone', count: 20, durability: null, position: { x: 8, y: 0, z: 0 } },
];
assert.equal(mergeItemDrop(partialDrops, 'stone', 5, null, { x: 8.5, y: 0, z: 0 }), partialDrops[1]);
assert.equal(partialDrops[1].count, 25);
const toolDrops = [{ id: 'iron_pickaxe', count: 1, durability: 17, position: { x: 0, y: 0, z: 0 } }];
assert.equal(mergeItemDrop(toolDrops, 'iron_pickaxe', 1, 18, { x: 0, y: 0, z: 0 }), null, 'tools with different durability never merge');
const agingDrops = [{ id: 'stone', count: 10, age: 299, position: { x: 2, y: 3, z: 4 } }];
assert.equal(mergeItemDrop(agingDrops, 'stone', 5, null, { x: 2, y: 3, z: 4 }, 0), agingDrops[0]);
assert.equal(agingDrops[0].age, 0, 'runtime merging keeps the youngest lifetime so new items do not expire early');
assert.deepEqual(agingDrops[0].position, { x: 2, y: 3, z: 4 }, 'runtime merging keeps the target position');
assert.ok(Number.isFinite(ITEM_DROP_MERGE_RADIUS) && ITEM_DROP_MERGE_RADIUS > 0, 'all drop merging uses a finite positive radius');

const thrownStone = { id: 'stone', count: 1, durability: null, age: 1, position: { x: 2, y: 0, z: 2 } };
const groundPile = { id: 'stone', count: 1, durability: null, age: 2, position: { x: 2, y: 0, z: 2 } };
const landingDrops = [thrownStone, groundPile];
const startingTotal = landingDrops.reduce((total, drop) => total + drop.count, 0);
const landingTarget = mergeItemDrop(landingDrops, thrownStone.id, thrownStone.count, null, thrownStone.position, thrownStone.age, thrownStone);
assert.equal(landingTarget, groundPile, 'landing merges exclude the thrown drop itself');
assert.notEqual(landingTarget, thrownStone);
assert.equal(groundPile.count, 2);
landingDrops.splice(landingDrops.indexOf(thrownStone), 1);
assert.equal(landingDrops.reduce((total, drop) => total + drop.count, 0), startingTotal, 'landing transfer conserves item count');
const landingInventory = new Inventory();
landingInventory.slots.fill(null);
assert.equal(landingInventory.addItem(landingDrops[0].id, landingDrops[0].count, landingDrops[0].durability), 0);
assert.equal(landingInventory.countItem('stone'), startingTotal, 'pickup after landing conserves item count');
assert.equal(mergeItemDrop([thrownStone], thrownStone.id, thrownStone.count, null, thrownStone.position, thrownStone.age, thrownStone), null, 'a lone thrown drop cannot merge into itself');

const crowdedDrops = Array.from({ length: 512 }, (_, index) => ({
  id: 'stone', count: 1, durability: null, position: { x: index * 3, y: 0, z: 0 },
}));
const crowdedTotal = crowdedDrops.reduce((total, drop) => total + drop.count, 0);
assert.equal(mergeItemDrop(crowdedDrops, 'stone', 1, null, { x: 10000, y: 0, z: 0 }), null, 'mining and Q drops ignore crowded distant piles');
assert.equal(crowdedDrops.reduce((total, drop) => total + drop.count, 0), crowdedTotal, 'rejected distant drops conserve item count');
const nearbyOldPile = { id: 'stone', count: 1, durability: null, position: { x: 10000, y: 4, z: 10000 } };
assert.equal(mergeItemDrop([nearbyOldPile], 'stone', 1, null, { x: 10000, y: 4, z: 10000 }), nearbyOldPile);
assert.deepEqual(nearbyOldPile.position, { x: 10000, y: 4, z: 10000 }, 'nearby spill merges preserve the old pile position');
assert.equal(nearbyOldPile.count, 2);

const armoredInventory = new Inventory();
armoredInventory.armor = [
  { id: 'iron_helmet', count: 1, durability: 136 },
  { id: 'iron_chestplate', count: 1, durability: 241 },
  { id: 'iron_leggings', count: 1, durability: 226 },
  { id: 'iron_boots', count: 1, durability: 197 },
];
assert.equal(armoredInventory.armorDefense(), 15);
const armoredReload = new Inventory();
armoredReload.fromJSON(armoredInventory.toJSON());
assert.deepEqual(armoredReload.armor, armoredInventory.armor, 'all four armor slots and durability survive saves');
armoredReload.fromJSON({ slots: [], armor: [{ id: 'iron_boots', count: 1 }] });
assert.equal(armoredReload.armor[0], null, 'armor cannot be loaded into the wrong body slot');
armoredReload.armor[0] = { id: 'iron_helmet', count: 1, durability: 1 };
armoredReload.damageArmor();
assert.equal(armoredReload.armor[0], null, 'broken armor is removed instead of resetting durability');

const survivor = createSurvivalState({ health: 999, hunger: -4, oxygen: 8.5, deaths: 2 });
assert.equal(survivor.health, 20);
assert.equal(survivor.hunger, 0);
assert.equal(survivor.oxygen, 8.5);
assert.equal(survivor.deaths, 2);
assert.equal(fallDamage(2), 0);
assert.equal(fallDamage(3), 0);
assert.equal(fallDamage(7.9), 4);
assert.equal(damageSurvival(survivor, 2, { reason: '摔落' }).applied, 2);
assert.equal(survivor.health, 18);
assert.equal(damageSurvival(survivor, 2).applied, 0, 'damage invulnerability prevents same-frame burst damage');
assert.equal(damageSurvival(survivor, 30, { ignoreInvulnerability: true }).died, true);
assert.equal(survivor.dead, true);
assert.equal(damageSurvival(survivor, 1, { ignoreInvulnerability: true }).applied, 0, 'death is idempotent');

const eater = createSurvivalState();
eater.health = 12;
eater.hunger = 9;
assert.equal(eatFood(eater, ITEMS.bread), true);
assert.equal(eater.hunger, 15);
assert.ok(eater.saturation > 0);
assert.equal(eatFood(eater, ITEMS.bread), false, 'eating has a cooldown');
assert.equal(healSurvival(eater, 1), 1);
assert.equal(eater.health, 13);

const regenerating = createSurvivalState();
regenerating.health = 10;
for (let i = 0; i < 4; i++) tickSurvival(regenerating, 1);
assert.equal(regenerating.health, 11, 'well-fed players regenerate one health every four seconds');
const drowning = createSurvivalState();
for (let i = 0; i < 21 && !drowning.dead; i++) tickSurvival(drowning, 1, { headUnderwater: true });
assert.ok(drowning.oxygen === 0 && drowning.health < 20, 'submerged players exhaust oxygen and take drowning damage');
tickSurvival(drowning, 1);
assert.ok(drowning.oxygen > 0, 'surfacing restores oxygen');
const starving = createSurvivalState({ hunger: 0 });
for (let i = 0; i < 81 && !starving.dead; i++) tickSurvival(starving, 1);
assert.equal(starving.dead, true, 'zero hunger eventually kills the player');
assert.equal(tickSurvival(starving, 10).length, 0, 'dead players no longer accumulate survival damage');

const monsterBlocks = new Map();
const monsterWorld = {
  getBlock(x, y, z) {
    x = Math.floor(x); y = Math.floor(y); z = Math.floor(z);
    if (y === 0) return BLOCK.GRASS;
    return monsterBlocks.get(`${x},${y},${z}`) || BLOCK.AIR;
  },
  blocksMovement(x, y, z) {
    return y <= 0 || monsterBlocks.has(`${Math.floor(x)},${Math.floor(y)},${Math.floor(z)}`);
  },
  canEntityFit(x, y, z, radius, height) {
    for (let by = Math.floor(y); by <= Math.floor(y + height); by++) {
      for (let bz = Math.floor(z - radius); bz <= Math.floor(z + radius); bz++) {
        for (let bx = Math.floor(x - radius); bx <= Math.floor(x + radius); bx++) {
          if (this.blocksMovement(bx, by, bz)) return false;
        }
      }
    }
    return true;
  },
  raycast() { return monsterBlocks.has('0,4,0') ? { id: BLOCK.STONE } : null; },
  getSurfaceY() { return 3; },
};
assert.equal(isDarkSpawnLocation(monsterWorld, 0.5, 1, 0.5, true), true, 'open ground is eligible at night');
assert.equal(isDarkSpawnLocation(monsterWorld, 0.5, 1, 0.5, false), false, 'open ground does not spawn in daylight');
monsterBlocks.set('2,2,1', BLOCK.TORCH);
assert.equal(hasTorchNearby(monsterWorld, 0.5, 1, 0.5), true);
assert.equal(isDarkSpawnLocation(monsterWorld, 0.5, 1, 0.5, true), false, 'nearby torches suppress monster spawning');
monsterBlocks.clear();
monsterBlocks.set('0,4,0', BLOCK.STONE);
assert.equal(isDarkSpawnLocation(monsterWorld, 0.5, 1, 0.5, false), true, 'covered caves remain dark during daylight');
monsterBlocks.clear();
for (const y of [1, 2]) monsterBlocks.set(`2,${y},0`, BLOCK.STONE);
const monsterStart = new THREE.Vector3(0.5, 1, 0.5);
const monsterGoal = new THREE.Vector3(4.5, 1, 0.5);
const wallPath = findPath(monsterWorld, monsterStart, monsterGoal);
assert.ok(wallPath.length > 4, 'monsters find a route around a wall');
assert.ok(wallPath.every((point) => !(point.x === 2.5 && point.z === 0.5)), 'the route never enters the solid wall');
const deathEvents = [];
const manager = new MonsterManager(new THREE.Scene(), { onDeath: (entity) => deathEvents.push(entity.id) });
manager.spawnTimer = 999;
const monster = manager.spawnAt(monsterStart);
assert.ok(monster);
assert.equal(manager.raycast(new THREE.Vector3(0.5, 1.6, 2.5), new THREE.Vector3(0, 0, -1))?.entity, monster, 'crosshair raycasts can target monsters');
assert.equal(manager.hit(monster, 4, monsterGoal).applied, 4);
assert.equal(manager.hit(monster, 4, monsterGoal).applied, 4);
assert.equal(manager.hit(monster, 4, monsterGoal).died, true, 'three wooden-sword hits defeat a monster');
assert.deepEqual(deathEvents, [monster.id]);
assert.equal(manager.entities.length, 0);
const stoneTarget = manager.spawnAt(monsterStart);
assert.equal(manager.hit(stoneTarget, 6, monsterGoal).applied, 6);
assert.equal(manager.hit(stoneTarget, 6, monsterGoal).died, true, 'two stone-sword hits defeat a monster');
manager.clear();

const collisionManager = new MonsterManager(new THREE.Scene());
collisionManager.spawnTimer = 999;
const chasing = collisionManager.spawnAt(monsterStart);
const attacks = [];
for (let frame = 0; frame < 360; frame++) {
  collisionManager.update(1 / 60, monsterWorld, monsterGoal, { night: true, onAttack: (damage) => attacks.push(damage) });
  assert.ok(chasing.position.x < 2 || chasing.position.x > 2 || Math.abs(chasing.position.z - 0.5) > 0.35, 'chasing monsters cannot cross a solid wall');
}
assert.ok(chasing.position.distanceTo(monsterGoal) < 2.5, 'monsters navigate around walls and reach the player');
assert.ok(attacks.length > 0 && attacks.every((damage) => damage === MONSTER.damage));
monsterWorld.getSurfaceY = () => 3;
monsterBlocks.set('0,4,0', BLOCK.STONE);
const caveManager = new MonsterManager(new THREE.Scene());
caveManager.spawnAt(monsterStart);
caveManager.spawnTimer = 999;
caveManager.update(0.1, monsterWorld, monsterGoal, { night: false });
assert.equal(caveManager.entities.length, 1, 'covered cave monsters remain dangerous during daylight');
monsterBlocks.delete('0,4,0');
caveManager.update(0.1, monsterWorld, monsterGoal, { night: false });
assert.equal(caveManager.entities.length, 0, 'daylight removes exposed surface monsters');
const unloadedGuardManager = new MonsterManager(new THREE.Scene());
const unloadedGuard = unloadedGuardManager.spawnAt(monsterStart);
unloadedGuard.questEncounter = true;
monsterWorld.isChunkLoaded = () => false;
const guardPosition = unloadedGuard.position.clone();
unloadedGuardManager.spawnTimer = 999;
unloadedGuardManager.update(1, monsterWorld, new THREE.Vector3(100, 1, 100), { night: false });
assert.equal(unloadedGuardManager.entities[0], unloadedGuard, 'quest guards remain present when their chunk unloads');
assert.ok(unloadedGuard.position.equals(guardPosition), 'quest guards pause movement and gravity in unloaded chunks');
delete monsterWorld.isChunkLoaded;
unloadedGuardManager.clear();
caveManager.clear();
monsterBlocks.clear();
monsterBlocks.set('2,1,0', BLOCK.DOOR);
monsterBlocks.set('2,2,0', BLOCK.DOOR);
assert.ok(findPath(monsterWorld, monsterStart, monsterGoal).every((point) => !(point.x === 2.5 && point.z === 0.5)), 'closed doors block monster paths');
monsterBlocks.delete('2,1,0');
monsterBlocks.delete('2,2,0');
assert.ok(findPath(monsterWorld, monsterStart, monsterGoal).some((point) => point.x === 2.5 && point.z === 0.5), 'opening the door restores a direct route');

const sheepWorld = {
  getBlock: () => BLOCK.GRASS,
  getSurfaceY: () => 0,
  blocksMovement: () => false,
  canEntityFit: (x, y) => y >= 1,
};
const sheepDeaths = [];
const sheepManager = new SheepManager(new THREE.Scene(), { onDeath: (entity) => sheepDeaths.push(entity.id) });
const sheepA = sheepManager.spawnAt(new THREE.Vector3(0.5, 1, 0.5));
const sheepB = sheepManager.spawnAt(new THREE.Vector3(2.5, 1, 0.5));
assert.equal(sheepManager.feed(sheepA), true);
assert.equal(sheepManager.feed(sheepB), true);
sheepManager.update(31, sheepWorld, new THREE.Vector3(20, 1, 20), { daylight: true });
assert.equal(sheepManager.entities.filter((entity) => entity.baby).length, 1, 'two wheat-fed adult sheep produce a lamb');
const lamb = sheepManager.entities.find((entity) => entity.baby);
sheepManager.update(181, sheepWorld, new THREE.Vector3(20, 1, 20), { daylight: true });
assert.equal(lamb.baby, false, 'lambs grow into adults after three minutes');
const restoredSheep = new SheepManager(new THREE.Scene());
restoredSheep.restore(sheepManager.serialize());
assert.equal(restoredSheep.entities.length, sheepManager.entities.length, 'sheep positions and growth survive save restoration');
const savedLamb = sheepManager.spawnAt(new THREE.Vector3(5.5, 1, 5.5), true);
assert.equal(savedLamb.baby, true);
const woolCount = sheepManager.shear(sheepA);
assert.ok(woolCount >= 1 && woolCount <= 3, 'adult sheep shear into one to three wool');
assert.equal(sheepManager.shear(sheepA), 0, 'a sheep cannot be shared twice before regrowth');
sheepManager.update(181, sheepWorld, new THREE.Vector3(20, 1, 20), { daylight: true });
assert.equal(sheepA.sheared, false, 'shorn sheep regrow wool after three minutes');
const shearedSave = new SheepManager(new THREE.Scene());
sheepManager.shear(sheepA);
shearedSave.restore(sheepManager.serialize());
assert.equal(shearedSave.entities.find((entity) => Math.abs(entity.position.x - sheepA.position.x) < 0.01)?.sheared, true, 'sheared state survives restoration');
assert.equal(sheepManager.hit(savedLamb, 6, new THREE.Vector3()).died, true, 'sheep can be defeated for food and wool');
assert.deepEqual(sheepDeaths, [savedLamb.id]);
const sheepCountBeforeLeaving = sheepManager.entities.length;
sheepManager.update(1, sheepWorld, new THREE.Vector3(100, 1, 100), { daylight: true });
assert.equal(sheepManager.entities.length, sheepCountBeforeLeaving, 'sheep remain present when the player leaves their loaded area');
sheepManager.clear();
restoredSheep.clear();
shearedSave.clear();

const chickenDeaths = [];
const chickenManager = new ChickenManager(new THREE.Scene(), { onDeath: (entity) => chickenDeaths.push(entity.id) });
chickenManager.spawnTimer = 999;
const chickenA = chickenManager.spawnAt(new THREE.Vector3(0.5, 1, 0.5));
const chickenB = chickenManager.spawnAt(new THREE.Vector3(2.5, 1, 0.5));
assert.equal(chickenManager.feed(chickenA), true);
assert.equal(chickenManager.feed(chickenB), true);
chickenManager.update(21, sheepWorld, new THREE.Vector3(20, 1, 20), { daylight: true });
const chick = chickenManager.entities.find((entity) => entity.baby);
assert.ok(chick, 'two seed-fed adult chickens produce a chick');
chickenManager.update(121, sheepWorld, new THREE.Vector3(20, 1, 20), { daylight: true });
assert.equal(chick.baby, false, 'chicks grow into adults after two minutes');
const restoredChickens = new ChickenManager(new THREE.Scene());
restoredChickens.restore(chickenManager.serialize());
assert.equal(restoredChickens.entities.length, chickenManager.entities.length, 'chicken positions and growth survive save restoration');
chickenManager.update(1, sheepWorld, new THREE.Vector3(100, 1, 100), { daylight: true });
assert.equal(chickenManager.entities.length, 3, 'chickens remain present when the player leaves their loaded area');
assert.equal(chickenManager.hit(chickenA, 4, new THREE.Vector3()).died, true, 'chickens can be defeated for food and feathers');
assert.deepEqual(chickenDeaths, [chickenA.id]);
chickenManager.clear();
restoredChickens.clear();

const cowDeaths = [];
const cowManager = new CowManager(new THREE.Scene(), { onDeath: (entity) => cowDeaths.push(entity.id) });
cowManager.spawnTimer = 999;
const cowA = cowManager.spawnAt(new THREE.Vector3(0.5, 1, 0.5));
const cowB = cowManager.spawnAt(new THREE.Vector3(3.5, 1, 0.5));
assert.equal(cowManager.feed(cowA), true);
assert.equal(cowManager.feed(cowB), true);
cowManager.update(31, sheepWorld, new THREE.Vector3(20, 1, 20), { daylight: true });
const calf = cowManager.entities.find((entity) => entity.baby);
assert.ok(calf, 'two wheat-fed adult cows produce a calf');
cowManager.update(241, sheepWorld, new THREE.Vector3(20, 1, 20), { daylight: true });
assert.equal(calf.baby, false, 'calves grow into adults after four minutes');
const restoredCows = new CowManager(new THREE.Scene());
restoredCows.restore(cowManager.serialize());
assert.equal(restoredCows.entities.length, cowManager.entities.length, 'cow positions and growth survive save restoration');
cowManager.update(1, sheepWorld, new THREE.Vector3(100, 1, 100), { daylight: true });
assert.equal(cowManager.entities.length, 3, 'cows remain present when the player leaves their loaded area');
assert.equal(cowManager.hit(cowA, 10, new THREE.Vector3()).died, true, 'cows can be defeated for beef and leather');
assert.deepEqual(cowDeaths, [cowA.id]);
cowManager.clear();
restoredCows.clear();

const boats = new BoatManager(new THREE.Scene());
const boat = boats.spawnAt(new THREE.Vector3(0.5, 60.62, 0.5), 0);
boats.occupiedId = boat.id;
const boatWorld = { getBlock: () => BLOCK.WATER, canEntityFit: () => true };
boats.update(1, boatWorld, new Set(['KeyW']));
assert.ok(boat.position.z > 0.5, 'an occupied boat moves forward under player control');
const restoredBoats = new BoatManager(new THREE.Scene());
restoredBoats.restore(boats.serialize());
assert.equal(restoredBoats.entities.length, 1, 'boats survive save restoration');
assert.ok(restoredBoats.entities[0].position.z > 0.5, 'restored boats keep their position');
const unloadedBoatWorld = { isChunkLoaded: () => false, getBlock: () => BLOCK.AIR, canEntityFit: () => true };
const unloadedBoatY = boat.position.y;
boats.update(5, unloadedBoatWorld, new Set());
assert.equal(boats.entities.length, 1, 'boats are not deleted while their chunk is unloaded');
assert.equal(boat.position.y, unloadedBoatY, 'unloaded boats do not fall through air placeholders');
const groundedBoats = new BoatManager(new THREE.Scene());
const groundedBoat = groundedBoats.spawnAt(new THREE.Vector3(0.5, 5, 0.5), 0);
for (let frame = 0; frame < 100; frame++) groundedBoats.update(0.05, { getBlock: () => BLOCK.AIR, canEntityFit: (x, y) => y >= 1 }, new Set());
assert.equal(groundedBoats.entities.length, 1, 'boats do not sink through solid ground');
assert.ok(groundedBoat.position.y >= 1 && groundedBoat.position.y < 1.1, 'boats settle on the ground surface');
groundedBoats.clear();
boats.clear();
restoredBoats.clear();

const fishing = createFishingState();
castFishing(fishing, () => 0);
assert.deepEqual(updateFishing(fishing, 3), [], 'fishing waits before the first bite');
assert.deepEqual(updateFishing(fishing, 2), ['bite'], 'the bobber bites after the waiting period');
assert.deepEqual(reelFishing(fishing), { ok: true, caught: true }, 'reeling during the bite catches a fish');
const earlyFishing = createFishingState();
castFishing(earlyFishing, () => 0);
assert.deepEqual(reelFishing(earlyFishing), { ok: true, caught: false }, 'reeling before the bite catches nothing');

const rangedShots = [];
const skeletonManager = new MonsterManager(new THREE.Scene());
const skeleton = skeletonManager.spawnAt(new THREE.Vector3(0.5, 1, -7.5), true);
skeletonManager.spawnTimer = 999;
skeletonManager.update(0.1, monsterWorld, monsterStart, { night: true, onRangedAttack: (entity, direction) => rangedShots.push({ entity, direction }) });
assert.equal(rangedShots.length, 1, 'skeletons fire when they have line of sight');
assert.equal(rangedShots[0].entity.ranged, true);
skeletonManager.clear();

const arrowHits = [];
const recovered = [];
const arrows = new ArrowManager(new THREE.Scene(), { onPlayerHit: (damage) => arrowHits.push(damage), onRecover: (arrow) => recovered.push(arrow) });
const arrowWorld = { raycast: () => null };
const arrowPlayer = new THREE.Vector3(0.5, 1, 0.5);
arrows.shoot(new THREE.Vector3(0.5, 2.5, -5.5), new THREE.Vector3(0, 0, 1), 'skeleton');
arrows.update(0.2, arrowWorld, arrowPlayer, null, null);
arrows.update(0.2, arrowWorld, arrowPlayer, null, null);
arrows.update(0.2, arrowWorld, arrowPlayer, null, null);
assert.deepEqual(arrowHits, [4], 'skeleton arrows damage the player on contact');
const targetManager = new MonsterManager(new THREE.Scene());
const arrowTarget = targetManager.spawnAt(new THREE.Vector3(0.5, 1, -5.5));
arrows.shoot(new THREE.Vector3(0.5, 2, 0.5), new THREE.Vector3(0, 0, -1), 'player', { damage: 8, speed: 30 });
arrows.update(0.2, arrowWorld, arrowPlayer, targetManager, null);
assert.equal(arrowTarget.health, 2, 'charged player arrows apply their configured damage');
const blockedArrows = new ArrowManager(new THREE.Scene(), { onRecover: (arrow) => recovered.push(arrow) });
blockedArrows.shoot(new THREE.Vector3(0.5, 1, 0.5), new THREE.Vector3(0, 0, -1), 'player');
blockedArrows.update(0.1, { raycast: () => ({ distance: 0.5 }) }, arrowPlayer, targetManager, null);
assert.equal(recovered.length, 1, 'player arrows are recoverable after hitting a block');
targetManager.clear();
arrows.clear();
blockedArrows.clear();

console.log('Logic tests passed: inventory, exact crafting consumption, birch processing, diamond gear, cows and enchanted books, isolated enchantments, scaled unbreaking, player XP, grounded and unloaded boats, fishing, irrigation and potatoes, charcoal torches, exploration maps and single-claim ruins, persistent animals, arrows and skeletons, cave spawn rules, pathing, survival needs and item conservation.');
