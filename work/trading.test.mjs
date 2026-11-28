import assert from 'node:assert/strict';
import { Inventory } from '../src/items.js';
import {
  createVillagerTradeState,
  restoreVillagerTradeState,
  restockVillager,
  getTradeStatus,
  executeVillagerTrade,
  getVillagerOffers,
  getWarehouseIronPickaxeOrder,
  getWarehouseIronPickaxeOrderStatus,
  executeWarehouseIronPickaxeOrder,
  getTradeLevel,
} from '../src/trading.js';
import { createVillageQuest, restoreVillageQuest, acceptVillageQuest, completeVillageQuest, advanceVillageQuest, useExistingIronIngot, chooseVillageRebuild, getVillageQuestStatus, getVillageQuestObjective, getVillageMineEntrance, getVillageQuestVillage } from '../src/quest.js';

const state = createVillagerTradeState('farmer', 1);
assert.equal(state.profession, 'farmer');
assert.equal(state.stock.length, 5);
assert.equal(getTradeLevel(16), 5);

const inventory = new Inventory();
inventory.slots.fill(null);
inventory.addItem('wheat', 18);
const result = executeVillagerTrade(inventory, state, 0, 1);
assert.equal(result.ok, true);
assert.equal(inventory.countItem('wheat'), 0);
assert.equal(inventory.countItem('emerald'), 1);
assert.equal(state.stock[0], 5);
assert.equal(state.xp, 1);
assert.equal(getTradeStatus(inventory, state, 2, 1).ok, false);

inventory.addItem('wheat', 18);
assert.equal(executeVillagerTrade(inventory, state, 0, 1).leveledUp, true);
assert.equal(state.level, 2);
assert.equal(getTradeStatus(inventory, state, 2, 1).ok, false);
inventory.addItem('emerald', 3);
assert.equal(executeVillagerTrade(inventory, state, 2, 1).ok, true);
assert.equal(inventory.countItem('crafting_table'), 1);

const saved = JSON.parse(JSON.stringify(state));
const restored = restoreVillagerTradeState(saved, 1);
assert.deepEqual(restored, state);
assert.equal(restockVillager(restored, 1), false);
assert.equal(restockVillager(restored, 2), true);
assert.deepEqual(restored.stock, getVillagerOffers(restored).map((offer) => offer.stock));

const full = new Inventory();
full.slots = full.slots.map((_, index) => index === 0 ? { id: 'wheat', count: 64, durability: null } : { id: 'stone', count: 64, durability: null });
const fullTrade = createVillagerTradeState('farmer', 1);
const before = JSON.stringify(full.slots);
assert.equal(executeVillagerTrade(full, fullTrade, 0, 1).ok, false);
assert.equal(JSON.stringify(full.slots), before);
assert.equal(fullTrade.stock[0], 6);
assert.equal(fullTrade.xp, 0);

assert.equal(restoreVillagerTradeState({ profession: 'unknown', xp: -20 }, 3).profession, 'farmer');
assert.equal(restoreVillagerTradeState({ profession: 'toolsmith', xp: 999, stock: [99, -1] }, 3).stock[0], getVillagerOffers({ profession: 'toolsmith' })[0].stock);

const warehouse = { type: 'warehouse', repaired: true, commissionsCompleted: 0, ironPickaxeOrderClaimed: false };
assert.equal(getWarehouseIronPickaxeOrder(warehouse), null, 'the warehouse order is locked before the first commission');
assert.equal(executeWarehouseIronPickaxeOrder(new Inventory(), warehouse).ok, false);
warehouse.commissionsCompleted = 1;
assert.equal(getWarehouseIronPickaxeOrder(warehouse).cost, 4, 'the first warehouse order uses the introductory price');
const orderInventory = new Inventory();
orderInventory.slots.fill(null);
orderInventory.addItem('emerald', 12);
assert.equal(executeWarehouseIronPickaxeOrder(orderInventory, warehouse).ok, true);
assert.equal(orderInventory.countItem('iron_pickaxe'), 1);
assert.equal(orderInventory.countItem('emerald'), 8);
assert.equal(warehouse.ironPickaxeOrderClaimed, true);
assert.equal(getWarehouseIronPickaxeOrder(warehouse).cost, 8, 'the discount claim is owned by the warehouse');
assert.equal(executeWarehouseIronPickaxeOrder(orderInventory, warehouse).ok, true);
assert.equal(orderInventory.countItem('iron_pickaxe'), 2);
assert.equal(orderInventory.countItem('emerald'), 0, 'replacement orders remain repeatable at the regular price');
const failedOrderInventory = new Inventory();
assert.equal(executeWarehouseIronPickaxeOrder(failedOrderInventory, warehouse).ok, false, 'insufficient emeralds cannot create a tool');
assert.equal(warehouse.ironPickaxeOrderClaimed, true);
const toolsmith = createVillagerTradeState('toolsmith', 1);
const librarian = createVillagerTradeState('librarian', 1);
assert.equal(getVillagerOffers(toolsmith, warehouse).length, 5, 'toolsmiths cannot duplicate the warehouse order');
assert.equal(getVillagerOffers(librarian, warehouse).length, 6, 'warehouse ordering works regardless of villager profession');
const paperInventory = new Inventory();
paperInventory.slots.fill(null);
paperInventory.addItem('paper', 12);
const paperOffer = getVillagerOffers(librarian).findIndex((offer) => offer.input.id === 'paper');
assert.equal(executeVillagerTrade(paperInventory, librarian, paperOffer, 1).ok, true, 'librarians buy paper made from sugarcane');
assert.equal(paperInventory.countItem('emerald'), 1);

const fullOrderInventory = new Inventory();
fullOrderInventory.slots = fullOrderInventory.slots.map((_, index) => index === 0 ? { id: 'emerald', count: 4, durability: null } : { id: 'stone', count: 64, durability: null });
const fullOrderWarehouse = { ...warehouse, ironPickaxeOrderClaimed: false };
const fullOrderBefore = JSON.stringify(fullOrderInventory.slots);
assert.equal(getWarehouseIronPickaxeOrderStatus(fullOrderInventory, fullOrderWarehouse).ok, true, 'payment freeing a stack slot makes the first order available');
assert.equal(executeWarehouseIronPickaxeOrder(fullOrderInventory, fullOrderWarehouse).ok, true, 'a full inventory can pay exactly four emeralds into the freed slot');
assert.equal(fullOrderInventory.countItem('emerald'), 0);
assert.equal(fullOrderInventory.countItem('iron_pickaxe'), 1);
assert.notEqual(JSON.stringify(fullOrderInventory.slots), fullOrderBefore);
const blockedExchange = new Inventory();
blockedExchange.slots = blockedExchange.slots.map(() => ({ id: 'stone', count: 64, durability: null }));
assert.equal(blockedExchange.canExchangeItems('stone', 1, 'brick', 1), false, 'exchange still fails when no input slot is emptied');
assert.equal(blockedExchange.exchangeItems('stone', 1, 'brick', 1), false);
assert.equal(blockedExchange.countItem('stone'), 36 * 64, 'failed exchanges preserve all payment stacks');
const questInventory = new Inventory();
assert.deepEqual(getVillageMineEntrance({ x: 71, y: 59, z: 40 }), { x: 71, y: 59, z: 46 }, 'quest navigation resolves the entrance six blocks south of the mine center');
assert.equal(getVillageMineEntrance(null), null);
questInventory.slots.fill(null);
const quest = createVillageQuest();
assert.equal(acceptVillageQuest(quest, { x: 73, z: 25 }).ok, true);
assert.deepEqual(quest.quests.repair_village_mine.village, { x: 73, z: 25 }, 'accepting the quest remembers its village');
assert.deepEqual(getVillageQuestVillage(quest, { x: 400, z: 700 }), { x: 73, z: 25 }, 'distant HUD updates retain the accepted village');
assert.deepEqual(getVillageQuestVillage(restoreVillageQuest(quest)), { x: 73, z: 25 }, 'the accepted village survives save restoration');
const oldVillageQuest = createVillageQuest();
oldVillageQuest.quests.repair_village_mine.phase = 'mining';
oldVillageQuest.quests.repair_village_mine.worldChanges.mine = { x: 68, y: 60, z: 40, repaired: true, oreRecovered: false, editKeys: [] };
const restoredOldVillageQuest = restoreVillageQuest(oldVillageQuest);
assert.deepEqual(restoredOldVillageQuest.quests.repair_village_mine.village, { x: 40, z: 40 }, 'restoring an older task infers and stores its original village from the mine');
assert.deepEqual(getVillageQuestVillage(restoredOldVillageQuest, { x: 149, z: 243 }), { x: 40, z: 40 }, 'a nearby second village cannot retarget an existing mine quest');
const unrecordedMineQuest = createVillageQuest();
unrecordedMineQuest.quests.repair_village_mine.worldChanges.mine = { x: 68, y: 60, z: 40 };
assert.deepEqual(getVillageQuestVillage(unrecordedMineQuest, { x: 149, z: 243 }), { x: 40, z: 40 }, 'navigation persists inferred coordinates even before the next save');
assert.deepEqual(unrecordedMineQuest.quests.repair_village_mine.village, { x: 40, z: 40 });
const objectiveInventory = new Inventory();
objectiveInventory.slots.fill(null);
objectiveInventory.addItem('cobblestone', 7);
objectiveInventory.addItem('torch', 2);
const objectiveQuest = createVillageQuest();
acceptVillageQuest(objectiveQuest, { x: 73, z: 25 }, 3);
assert.equal(objectiveQuest.log[0].day, 3, 'accepting a quest records the current game day');
const activeObjective = getVillageQuestObjective(objectiveInventory, objectiveQuest);
assert.equal(activeObjective.location, '任务村庄 X=73，Z=25');
assert.deepEqual(activeObjective.requirements.map(({ owned, count }) => [owned, count]), [[7, 8], [2, 2]], 'the current objective exposes live material counts');
objectiveQuest.quests.repair_village_mine.phase = 'mining';
objectiveQuest.quests.repair_village_mine.worldChanges.mine = { x: 71, y: 59, z: 40 };
const miningObjective = getVillageQuestObjective(objectiveInventory, objectiveQuest);
assert.equal(miningObjective.location, '矿道入口 X=71，Z=46');
assert.match(miningObjective.next, /拾入背包/);
objectiveQuest.quests.repair_village_mine.phase = 'smelting';
assert.equal(getVillageQuestObjective(objectiveInventory, objectiveQuest).location, '任务村庄 X=73，Z=25');
objectiveQuest.activeId = 'village_rebuild';
objectiveQuest.quests.village_rebuild.phase = 'choice';
assert.match(getVillageQuestObjective(objectiveInventory, objectiveQuest).next, /选择铁匠铺或仓库/);
chooseVillageRebuild(objectiveQuest, 'warehouse', 4);
assert.equal(objectiveQuest.log[0].day, 4, 'choosing a rebuild branch records the current game day');
objectiveQuest.quests.village_rebuild.worldChanges.facility = { type: 'warehouse', x: 90, y: 62, z: 70 };
const rebuildObjective = getVillageQuestObjective(objectiveInventory, objectiveQuest);
assert.equal(rebuildObjective.location, '重建工地 X=90，Z=70');
assert.deepEqual(rebuildObjective.requirements.map(({ count, owned }) => [count, owned]), [[2, 0], [12, 0], [16, 0]]);
objectiveInventory.addItem('iron_ingot', 2);
objectiveInventory.addItem('stone_bricks', 12);
objectiveInventory.addItem('planks', 16);
const readyRebuildObjective = getVillageQuestObjective(objectiveInventory, objectiveQuest);
assert.equal(readyRebuildObjective.ready, true);
assert.equal(readyRebuildObjective.location, '任务村庄 X=73，Z=25', 'a ready rebuild navigation returns to the quest village');
assert.match(readyRebuildObjective.next, /找村民交付重建/);
assert.equal(quest.quests.repair_village_mine.phase, 'active');
assert.equal(acceptVillageQuest(quest).ok, false);
questInventory.addItem('cobblestone', 7);
questInventory.addItem('torch', 2);
assert.equal(completeVillageQuest(questInventory, quest).ok, false);
assert.equal(questInventory.countItem('cobblestone'), 7, 'failed delivery does not consume partial materials');
questInventory.addItem('cobblestone', 1);
assert.equal(getVillageQuestStatus(questInventory, quest).ok, true);
assert.equal(completeVillageQuest(questInventory, quest).ok, true);
assert.equal(quest.quests.repair_village_mine.phase, 'mining', 'delivery now starts the mining objective instead of finishing the chapter');
assert.equal(questInventory.countItem('cobblestone'), 0);
assert.equal(questInventory.countItem('torch'), 0);
assert.equal(completeVillageQuest(questInventory, quest).ok, false, 'delivered quests cannot consume materials twice');
questInventory.addItem('iron_ore', 1);
questInventory.addItem('iron_ingot', 1);
assert.equal(advanceVillageQuest(quest, 1, null), null, 'pre-existing ore and ingots never advance the quest by inventory polling');
assert.equal(quest.quests.repair_village_mine.phase, 'mining');
assert.equal(advanceVillageQuest(quest, 2, 'iron_ore_picked_up'), 'mining', 'only an actual ore pickup advances mining');
assert.equal(quest.quests.repair_village_mine.phase, 'smelting');
assert.equal(advanceVillageQuest(quest, 2, 'iron_ingot_smelted'), 'smelting', 'only an actual furnace completion advances smelting');
assert.equal(quest.quests.repair_village_mine.phase, 'completed');
assert.equal(quest.quests.repair_village_mine.rewardClaimed, true);
assert.equal(quest.activeId, 'village_rebuild');
assert.equal(quest.quests.village_rebuild.phase, 'choice');
assert.equal(chooseVillageRebuild(quest, 'blacksmith').ok, true);
assert.equal(quest.quests.village_rebuild.choice, 'blacksmith');
questInventory.addItem('iron_ingot', 3);
questInventory.addItem('stone_bricks', 12);
questInventory.addItem('planks', 8);
assert.equal(completeVillageQuest(questInventory, quest, 5).ok, true);
assert.equal(quest.log[0].day, 5, 'completing a rebuild records the current game day');
assert.equal(quest.activeId, null);
assert.equal(completeVillageQuest(questInventory, quest).ok, false, 'completed rebuilds cannot consume rewards again');
const existingIronInventory = new Inventory();
existingIronInventory.slots.fill(null);
existingIronInventory.addItem('iron_ingot', 1);
const existingIronQuest = createVillageQuest();
acceptVillageQuest(existingIronQuest, null, 3);
existingIronInventory.addItem('cobblestone', 8);
existingIronInventory.addItem('torch', 2);
completeVillageQuest(existingIronInventory, existingIronQuest, 4);
assert.equal(existingIronQuest.log[0].day, 4, 'delivering mine materials records the current game day');
assert.equal(useExistingIronIngot(existingIronInventory, existingIronQuest, 3).ok, true, 'an existing ingot can complete the optional route explicitly');
assert.equal(existingIronInventory.countItem('iron_ingot'), 1, 'using an existing ingot as quest evidence does not consume sandbox materials');
assert.equal(existingIronQuest.activeId, 'village_rebuild');
assert.equal(existingIronQuest.quests.village_rebuild.phase, 'choice');
assert.equal(useExistingIronIngot(new Inventory(), existingIronQuest).ok, false, 'the alternative is unavailable without an ingot');
const restoredQuest = restoreVillageQuest({ phase: 'active', mine: { x: 72, y: 60, z: 72 } });
assert.equal(restoredQuest.version, 2);
assert.equal(restoredQuest.quests.repair_village_mine.phase, 'active');
assert.deepEqual(restoredQuest.quests.repair_village_mine.worldChanges.mine, { x: 72, y: 60, z: 72, repaired: false, oreRecovered: false, editKeys: [], editBlocks: {} });
const taskBlocksQuest = createVillageQuest();
taskBlocksQuest.quests.repair_village_mine.worldChanges.mine = {
  x: 72, y: 60, z: 72, repaired: false, editKeys: ['72,60,78'],
  editBlocks: { '72,60,78': 4, 'bad-key': 4, '73,60,78': 999, '__proto__': 4 },
};
assert.deepEqual(restoreVillageQuest(taskBlocksQuest).quests.repair_village_mine.worldChanges.mine.editBlocks, { '72,60,78': 4 }, 'task block identities restore with coordinate and block-id validation');
assert.deepEqual(restoreVillageQuest({}), createVillageQuest());
assert.equal(restoreVillageQuest({ phase: 'completed', mine: { x: 72, y: 60, z: 72 } }).quests.repair_village_mine.phase, 'mining', 'legacy completed delivery migrates to the new mining objective');
const claimed = createVillageQuest();
claimed.activeId = null;
claimed.quests.repair_village_mine.phase = 'completed';
claimed.quests.repair_village_mine.rewardClaimed = true;
assert.equal(restoreVillageQuest(claimed).quests.repair_village_mine.rewardClaimed, true, 'reload cannot reset claimed rewards');
const warehouseQuest = createVillageQuest();
warehouseQuest.quests.village_rebuild.worldChanges.facility = { type: 'warehouse', x: 1, y: 2, z: 3, repaired: true, commissionsCompleted: 2, ironPickaxeOrderClaimed: true, editKeys: [] };
const restoredFacility = restoreVillageQuest(warehouseQuest).quests.village_rebuild.worldChanges.facility;
assert.equal(restoredFacility.commissionsCompleted, 2, 'warehouse commission progress survives save restoration');
assert.equal(restoredFacility.ironPickaxeOrderClaimed, true, 'the warehouse-owned discount claim survives reloads');
delete warehouseQuest.quests.village_rebuild.worldChanges.facility.ironPickaxeOrderClaimed;
assert.equal(restoreVillageQuest(warehouseQuest).quests.village_rebuild.worldChanges.facility.ironPickaxeOrderClaimed, false, 'older warehouse saves receive a safe unclaimed default');
console.log('Trading tests passed: purchases, selling, levels, daily restock, save restore, atomic rollback, event-driven reusable quest phases, explicit existing-ingot completion, rebuild choice, claimed rewards, direct warehouse orders, shared discount claims, repeat replacement purchases, and legacy quest migration.');
