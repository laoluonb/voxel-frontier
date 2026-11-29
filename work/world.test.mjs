import assert from 'node:assert/strict';
import * as THREE from 'three';

const context = new Proxy({}, {
  get: (_target, property) => property === 'canvas' ? {} : () => {},
  set: () => true,
});
globalThis.document = {
  createElement: () => ({ width: 0, height: 0, getContext: () => context }),
};

const { VoxelWorld, BLOCK, BLOCKS, CHUNK_SIZE, VIEW_DISTANCE, WORLD_HEIGHT, LEGACY_WORLD_HEIGHT, TERRAIN_OFFSET, SEA_LEVEL, CROP_GROWTH_SECONDS, CANE_GROWTH_SECONDS } = await import('../src/world.js');
const { getRuinSite } = await import('../src/exploration.js');
const { getVillageMineEntrance } = await import('../src/quest.js');
const scene = new THREE.Scene();
const seed = 12345;
const world = new VoxelWorld(scene, seed);
world.updateChunks(new THREE.Vector3(0.5, 12, 0.5), true);
assert.equal(world.chunks.size, (VIEW_DISTANCE * 2 + 1) ** 2);
assert.notEqual(world.getBlock(0, world.terrainHeight(0, 0), 0), BLOCK.AIR);
assert.equal(world.getBlock(-1, WORLD_HEIGHT - 1, -1), BLOCK.AIR);

world.setBlock(15, 80, 15, BLOCK.PLANKS);
assert.equal(world.getBlock(15, 80, 15), BLOCK.PLANKS);
assert.equal(world.getBlock(16, 80, 15), BLOCK.AIR);

const sightWorld = new VoxelWorld(new THREE.Scene(), seed);
sightWorld.updateChunks(new THREE.Vector3(0.5, 80, 0.5), true);
for (let x = 0; x <= 5; x++) {
  sightWorld.setBlock(x, 80, 0, BLOCK.AIR);
  sightWorld.setBlock(x, 80, x, BLOCK.AIR);
}
const sightOrigin = new THREE.Vector3(0.5, 80.5, 0.5);
assert.equal(sightWorld.raycast(sightOrigin, new THREE.Vector3(1, 0, 0), 4, true), null, 'clear voxel paths have no solid obstruction');
sightWorld.setBlock(2, 80, 0, BLOCK.TORCH);
assert.equal(sightWorld.raycast(sightOrigin, new THREE.Vector3(1, 0, 0), 4)?.id, BLOCK.TORCH, 'ordinary raycasts still target torches');
assert.equal(sightWorld.raycast(sightOrigin, new THREE.Vector3(1, 0, 0), 4, true), null, 'solid-only raycasts ignore torches');
sightWorld.setBlock(2, 80, 0, BLOCK.STONE);
assert.equal(sightWorld.raycast(sightOrigin, new THREE.Vector3(1, 0, 0), 4, true)?.id, BLOCK.STONE, 'solid-only raycasts stop at stone walls');
sightWorld.setBlock(2, 80, 2, BLOCK.BRICK);
const diagonal = new THREE.Vector3(1, 0, 1).normalize();
assert.equal(sightWorld.raycast(sightOrigin, diagonal, 4, true)?.id, BLOCK.BRICK, 'diagonal solid-only raycasts detect walls');
assert.equal(sightWorld.raycast(new THREE.Vector3(4.5, 80.5, 4.5), diagonal.clone().negate(), 4, true)?.id, BLOCK.BRICK, 'reverse diagonal raycasts detect the same wall');

const far = new THREE.Vector3(1000.5, 20, -1000.5);
world.updateChunks(far, true);
assert.equal(world.chunks.size, (VIEW_DISTANCE * 2 + 1) ** 2);
const farHeight = world.terrainHeight(1000, -1000);
assert.notEqual(world.getBlock(1000, farHeight, -1000), BLOCK.AIR);
assert.ok(Math.abs(1000) > 32 && Math.abs(-1000) > 32);
assert.equal(world.setBlock(1000, farHeight + 1, -1000, BLOCK.BRICK), true);
assert.equal(world.getBlock(1000, farHeight + 1, -1000), BLOCK.BRICK);
assert.equal(world.setBlock(1000, 80, -1000, BLOCK.DIAMOND_ORE), true);

world.updateChunks(new THREE.Vector3(5000.5, 20, 5000.5), true);
assert.equal(world.getBlock(1000, farHeight + 1, -1000), BLOCK.AIR);
world.updateChunks(far, true);
assert.equal(world.getBlock(1000, farHeight + 1, -1000), BLOCK.BRICK);

const saved = world.encodeData();
const restored = new VoxelWorld(new THREE.Scene(), seed);
restored.loadData(saved);
restored.updateChunks(far, true);
assert.equal(restored.getBlock(1000, farHeight + 1, -1000), BLOCK.BRICK);
assert.equal(restored.getBlock(1000, 80, -1000), BLOCK.DIAMOND_ORE);
assert.equal(restored.getBlock(15, 80, 15), BLOCK.AIR);

assert.equal(WORLD_HEIGHT, 96);
assert.equal(LEGACY_WORLD_HEIGHT, 40);
const deepData = world.generateChunkData(20, 20);
let deepAir = false;
let deepSolid = false;
let hasDiamond = false;
let hasIron = false;
for (let y = 4; y < world.terrainHeight(320, 320) - 2; y++) {
  for (let index = 0; index < CHUNK_SIZE * CHUNK_SIZE; index++) {
    const id = deepData[world.index(index % CHUNK_SIZE, y, Math.floor(index / CHUNK_SIZE))];
    if (!id) deepAir = true;
    else deepSolid = true;
  }
}
for (const id of deepData) {
  if (id === BLOCK.DIAMOND_ORE) hasDiamond = true;
  if (id === BLOCK.IRON_ORE) hasIron = true;
}
assert.ok(deepAir && deepSolid);
assert.ok(hasDiamond && hasIron);

const villageWorld = new VoxelWorld(new THREE.Scene(), seed);
const village = villageWorld.findNearestVillage(0, 0);
assert.ok(village);
villageWorld.updateChunks(new THREE.Vector3(village.x + 0.5, village.base + 2, village.z + 0.5), true);
const house = village.houses[0];
assert.equal(villageWorld.getBlock(village.x + house.x, village.base - 1, village.z + house.z), BLOCK.PLANKS);
assert.equal(villageWorld.getBlock(village.x + house.x, village.base + 4, village.z + house.z), BLOCK.PLANKS);
assert.equal(villageWorld.getBlock(house.doorX, village.base, house.doorZ), BLOCK.DOOR);
assert.equal(villageWorld.getBlock(house.doorX, village.base + 1, house.doorZ), BLOCK.DOOR);
assert.equal(villageWorld.getBlock(village.x, village.base - 1, village.z), BLOCK.WATER);
assert.equal(villageWorld.getBlock(village.x + 7, village.base, village.z - 4), BLOCK.WHEAT);
assert.equal(villageWorld.getBlock(village.x - 14, village.base, village.z + 2), BLOCK.POTATO, 'village farms provide the first potato crop');
villageWorld.updateVillagers(0.016, new THREE.Vector3(village.x, village.base, village.z), true);
assert.equal(villageWorld.villagers.size, 3);
for (const villager of villageWorld.villagers.values()) assert.ok(Number.isFinite(villager.group.position.y));
const firstVillager = villageWorld.villagers.values().next().value;
assert.ok(['farmer', 'toolsmith', 'librarian'].includes(firstVillager.profession));
assert.equal(firstVillager.tradeState, villageWorld.villagerStates.get(firstVillager.key));
const entityHit = villageWorld.raycastVillager(
  new THREE.Vector3(firstVillager.x, firstVillager.y + 1, firstVillager.z + 3),
  new THREE.Vector3(0, 0, -1),
  4,
);
assert.equal(entityHit?.type, 'villager');
assert.equal(entityHit?.key, firstVillager.key);
firstVillager.tradeState.xp = 2;
firstVillager.tradeState.level = 2;
firstVillager.tradeState.stock[0] = 0;
const savedTrades = villageWorld.encodeData();
const restoredVillage = new VoxelWorld(new THREE.Scene(), seed, 1);
restoredVillage.loadData(savedTrades);
restoredVillage.updateChunks(new THREE.Vector3(village.x + 0.5, village.base + 2, village.z + 0.5), true);
restoredVillage.updateVillagers(0.016, new THREE.Vector3(village.x, village.base, village.z), true);
const restoredTrade = restoredVillage.villagerStates.get(firstVillager.key);
assert.equal(restoredTrade.profession, firstVillager.profession);
assert.equal(restoredTrade.level, 2);
assert.equal(restoredTrade.xp, 2);
assert.equal(restoredTrade.stock[0], 0);
restoredVillage.setDay(2);
assert.ok(restoredTrade.stock[0] > 0);
villageWorld.updateVillagers(0.016, new THREE.Vector3(5000, 20, 5000), true);
assert.equal(villageWorld.villagers.size, 0);

const questSeedWorld = new VoxelWorld(new THREE.Scene(), 20261127);
const questVillage = questSeedWorld.findNearestVillage(0, 0);
assert.ok(questVillage, 'a new seed always has a discoverable village signpost destination');
assert.ok(questVillage.houses.length === 4, 'the guaranteed village includes normal houses');
questSeedWorld.updateChunks(new THREE.Vector3(questVillage.x + 0.5, questVillage.base + 2, questVillage.z + 0.5), true);
const questMine = questSeedWorld.prepareVillageMine(questVillage);
assert.ok(questMine && Number.isFinite(questMine.x));
assert.equal(questMine.conflict, undefined);
assert.equal(questSeedWorld.getBlock(questMine.x, questMine.y, questMine.z + 6), BLOCK.COBBLESTONE, 'the damaged mine entrance starts sealed');
assert.equal(questMine.repaired, false);
const repairedMine = questSeedWorld.repairVillageMine(questVillage);
assert.equal(repairedMine.repaired, true, 'a valid construction plan repairs the mine');
assert.equal(questSeedWorld.quest.quests.repair_village_mine.worldChanges.mine.repaired, true);
assert.equal(questSeedWorld.getBlock(questMine.x, questMine.y, questMine.z + 6), BLOCK.AIR, 'repairing opens the mine entrance');
const questFloor = questMine.y - 8;
assert.equal(questSeedWorld.getBlock(questMine.x, questFloor + 1, questMine.z - 5), BLOCK.IRON_ORE, 'the marked cave exposes iron ore');
assert.equal(questSeedWorld.getBlock(questMine.x, questFloor + 2, questMine.z - 4), BLOCK.TORCH, 'the cave has visible torch guidance');
assert.equal(questSeedWorld.validateVillageMineRoute(questMine, new Map()), true, 'the repaired entrance, stairs, chamber and ore approach all fit the player in both directions');
const reportedMineWorld = new VoxelWorld(new THREE.Scene(), 3021859089);
const reportedVillage = reportedMineWorld.findNearestVillage(73, 25);
const reportedMine = reportedMineWorld.prepareVillageMine(reportedVillage);
const reportedEntrance = getVillageMineEntrance(reportedMine);
assert.deepEqual(reportedEntrance, { x: 71, y: 59, z: 46 }, 'the reported save seed resolves to the visible entrance coordinates');
assert.equal(reportedMineWorld.getBlock(reportedEntrance.x, reportedEntrance.y, reportedEntrance.z), BLOCK.COBBLESTONE, 'the reported entrance has a visible cobblestone seal');
assert.equal(reportedMineWorld.getBlock(reportedEntrance.x - 1, reportedEntrance.y, reportedEntrance.z), BLOCK.BRICK, 'the reported entrance has its brick arch');
const screenshotSeedWorld = new VoxelWorld(new THREE.Scene(), 225711550);
const screenshotVillage = screenshotSeedWorld.findNearestVillage(73, 25);
const screenshotMine = screenshotSeedWorld.prepareVillageMine(screenshotVillage);
const screenshotEntrance = getVillageMineEntrance(screenshotMine);
assert.deepEqual(screenshotEntrance, { x: 71, y: 58, z: 31 }, 'seed 225711550 resolves to the reported entrance at X=71, Z=31');
assert.equal(screenshotSeedWorld.getBlock(screenshotEntrance.x - 1, screenshotEntrance.y + 2, screenshotEntrance.z), BLOCK.TORCH, 'the sealed entrance has a left doorframe torch before delivery');
assert.equal(screenshotSeedWorld.getBlock(screenshotEntrance.x + 1, screenshotEntrance.y + 2, screenshotEntrance.z), BLOCK.TORCH, 'the sealed entrance has a right doorframe torch before delivery');
const replacedSealKey = `${screenshotEntrance.x},${screenshotEntrance.y},${screenshotEntrance.z}`;
screenshotSeedWorld.setBlock(screenshotEntrance.x, screenshotEntrance.y, screenshotEntrance.z, BLOCK.PLANKS);
const replacedSealSave = screenshotSeedWorld.encodeData();
const replacedSealWorld = new VoxelWorld(new THREE.Scene(), 225711550, 1);
replacedSealWorld.loadData(replacedSealSave);
replacedSealWorld.updateChunks(new THREE.Vector3(screenshotMine.x, screenshotMine.y, screenshotMine.z), true);
const replacedSealEdits = replacedSealWorld.edits.size;
const replacedSealResult = replacedSealWorld.repairVillageMine(screenshotVillage);
assert.equal(replacedSealResult.conflict, true, 'a player replacement of a task-owned seal blocks mine construction');
assert.deepEqual(replacedSealResult.conflictAt, { x: screenshotEntrance.x, y: screenshotEntrance.y, z: screenshotEntrance.z, id: BLOCK.AIR });
assert.equal(replacedSealWorld.getBlock(screenshotEntrance.x, screenshotEntrance.y, screenshotEntrance.z), BLOCK.PLANKS, 'the replacement planks survive rejected construction');
assert.equal(replacedSealWorld.edits.size, replacedSealEdits, 'rejected task-block replacement writes no construction edits');
assert.equal(replacedSealWorld.quest.quests.repair_village_mine.worldChanges.mine.editBlocks[replacedSealKey], BLOCK.COBBLESTONE, 'the original task block identity survives save restoration');
assert.deepEqual(replacedSealWorld.constructionConflict.box.min.toArray(), [screenshotEntrance.x + 0.02, screenshotEntrance.y + 0.02, screenshotEntrance.z + 0.02]);
assert.deepEqual(replacedSealWorld.constructionConflict.box.max.toArray(), [screenshotEntrance.x + 0.98, screenshotEntrance.y + 0.98, screenshotEntrance.z + 0.98]);
delete replacedSealSave.quest.quests.repair_village_mine.worldChanges.mine.editBlocks;
const legacyReplacedSealWorld = new VoxelWorld(new THREE.Scene(), 225711550, 1);
legacyReplacedSealWorld.loadData(replacedSealSave);
legacyReplacedSealWorld.updateChunks(new THREE.Vector3(screenshotMine.x, screenshotMine.y, screenshotMine.z), true);
assert.equal(legacyReplacedSealWorld.repairVillageMine(screenshotVillage).conflict, true, 'older saves without original-block maps still detect replaced task seals');
assert.equal(legacyReplacedSealWorld.getBlock(screenshotEntrance.x, screenshotEntrance.y, screenshotEntrance.z), BLOCK.PLANKS);
replacedSealWorld.setBlock(screenshotEntrance.x, screenshotEntrance.y, screenshotEntrance.z, BLOCK.AIR);
assert.equal(replacedSealWorld.repairVillageMine(screenshotVillage).repaired, true, 'removing the replacement allows construction to retry');
assert.equal(replacedSealWorld.constructionConflict, null, 'a successful retry clears the red conflict marker');
assert.equal(replacedSealWorld.getBlock(screenshotEntrance.x - 1, screenshotEntrance.y + 2, screenshotEntrance.z), BLOCK.TORCH, 'the left torch remains after repair');
assert.equal(replacedSealWorld.getBlock(screenshotEntrance.x + 1, screenshotEntrance.y + 2, screenshotEntrance.z), BLOCK.TORCH, 'the right torch remains after repair');
const emptyTorchWorld = new VoxelWorld(new THREE.Scene(), 225711550, 1);
const emptyTorchVillage = emptyTorchWorld.findNearestVillage(73, 25);
const emptyTorchMine = emptyTorchWorld.prepareVillageMine(emptyTorchVillage);
const emptyTorch = getVillageMineEntrance(emptyTorchMine);
emptyTorchWorld.setBlock(emptyTorch.x + 1, emptyTorch.y + 2, emptyTorch.z, BLOCK.AIR);
const emptyTorchResult = emptyTorchWorld.repairVillageMine(emptyTorchVillage);
assert.equal(emptyTorchResult.conflict, undefined, 'an emptied task torch position is constructible');
assert.equal(emptyTorchResult.repaired, true, 'a missing task torch does not block mine construction');
assert.equal(emptyTorchWorld.getBlock(emptyTorch.x + 1, emptyTorch.y + 2, emptyTorch.z), BLOCK.TORCH, 'construction restores the missing task torch');
assert.equal(emptyTorchWorld.constructionConflict, null);
const questSave = questSeedWorld.encodeData();
const restoredQuestWorld = new VoxelWorld(new THREE.Scene(), 20261127, 1);
restoredQuestWorld.loadData(questSave);
restoredQuestWorld.updateChunks(new THREE.Vector3(questMine.x, questMine.y, questMine.z), true);
assert.equal(restoredQuestWorld.quest.quests.repair_village_mine.worldChanges.mine.repaired, true);
assert.equal(restoredQuestWorld.getBlock(questMine.x, questFloor + 1, questMine.z - 5), BLOCK.IRON_ORE, 'quest cave edits survive save restoration');
assert.equal(restoredQuestWorld.validateVillageMineRoute(questMine, new Map()), true, 'restored caves remain walkable');

const recoveryWorld = new VoxelWorld(new THREE.Scene(), 20261127);
const recoveryVillage = recoveryWorld.findNearestVillage(0, 0);
const recoveryMine = recoveryWorld.repairVillageMine(recoveryVillage);
recoveryWorld.quest.quests.repair_village_mine.phase = 'mining';
for (const offset of [-2, 0, 2]) recoveryWorld.setBlock(recoveryMine.x + offset, questFloor + 1, recoveryMine.z - 5, BLOCK.AIR);
assert.equal(recoveryWorld.ensureVillageMineOre(), true, 'an old save with an emptied task mine receives one replacement ore');
assert.equal(recoveryWorld.getBlock(recoveryMine.x, questFloor + 1, recoveryMine.z - 5), BLOCK.IRON_ORE, 'recovery prefers the visible center ore position');
assert.equal(recoveryWorld.quest.quests.repair_village_mine.worldChanges.mine.oreRecovered, true);
recoveryWorld.setBlock(recoveryMine.x, questFloor + 1, recoveryMine.z - 5, BLOCK.AIR);
assert.equal(recoveryWorld.ensureVillageMineOre(), false, 'recovered quest ore cannot be farmed by reloading');
const recoveryReloaded = new VoxelWorld(new THREE.Scene(), 20261127);
recoveryReloaded.loadData(recoveryWorld.encodeData());
assert.equal(recoveryReloaded.quest.quests.repair_village_mine.worldChanges.mine.oreRecovered, true, 'the one-time recovery marker persists');
const sideRecoveryWorld = new VoxelWorld(new THREE.Scene(), 20261127);
const sideRecoveryVillage = sideRecoveryWorld.findNearestVillage(0, 0);
const sideRecoveryMine = sideRecoveryWorld.repairVillageMine(sideRecoveryVillage);
sideRecoveryWorld.quest.quests.repair_village_mine.phase = 'mining';
for (const offset of [-2, 0, 2]) sideRecoveryWorld.setBlock(sideRecoveryMine.x + offset, questFloor + 1, sideRecoveryMine.z - 5, BLOCK.AIR);
sideRecoveryWorld.setBlock(sideRecoveryMine.x, questFloor + 1, sideRecoveryMine.z - 5, BLOCK.COBBLESTONE);
assert.equal(sideRecoveryWorld.ensureVillageMineOre(), true, 'an occupied center falls back to an open side position');
assert.equal(sideRecoveryWorld.getBlock(sideRecoveryMine.x - 2, questFloor + 1, sideRecoveryMine.z - 5), BLOCK.IRON_ORE);
assert.equal(sideRecoveryWorld.getBlock(sideRecoveryMine.x, questFloor + 1, sideRecoveryMine.z - 5), BLOCK.COBBLESTONE, 'recovery preserves the player block in the center');
const existingOreWorld = new VoxelWorld(new THREE.Scene(), 20261127);
const existingOreVillage = existingOreWorld.findNearestVillage(0, 0);
const existingOreMine = existingOreWorld.repairVillageMine(existingOreVillage);
existingOreWorld.quest.quests.repair_village_mine.phase = 'mining';
existingOreWorld.setBlock(existingOreMine.x - 2, questFloor + 1, existingOreMine.z - 5, BLOCK.AIR);
assert.equal(existingOreWorld.ensureVillageMineOre(), false, 'remaining task iron prevents unnecessary recovery');
assert.equal(existingOreWorld.quest.quests.repair_village_mine.worldChanges.mine.oreRecovered, false);
const preservedOreWorld = new VoxelWorld(new THREE.Scene(), 20261127);
const preservedOreVillage = preservedOreWorld.findNearestVillage(0, 0);
const preservedOreMine = preservedOreWorld.repairVillageMine(preservedOreVillage);
preservedOreWorld.quest.quests.repair_village_mine.phase = 'mining';
for (const offset of [-2, 0, 2]) preservedOreWorld.setBlock(preservedOreMine.x + offset, questFloor + 1, preservedOreMine.z - 5, BLOCK.PLANKS);
assert.equal(preservedOreWorld.ensureVillageMineOre(), false, 'player blocks are never overwritten and fully occupied mines receive no ore');
for (const offset of [-2, 0, 2]) assert.equal(preservedOreWorld.getBlock(preservedOreMine.x + offset, questFloor + 1, preservedOreMine.z - 5), BLOCK.PLANKS);
assert.equal(preservedOreWorld.quest.quests.repair_village_mine.worldChanges.mine.oreRecovered, false);

for (const routeSeed of [1, 42, 777, 99999]) {
  const routeWorld = new VoxelWorld(new THREE.Scene(), routeSeed);
  const routeVillage = routeWorld.findNearestVillage(0, 0);
  const routeMine = routeWorld.prepareVillageMine(routeVillage);
  const routeResult = routeWorld.repairVillageMine(routeVillage);
  assert.equal(routeResult.repaired, true, `seed ${routeSeed} produces a repairable mine`);
  assert.equal(routeWorld.validateVillageMineRoute(routeMine, new Map()), true, `seed ${routeSeed} mine fits the player in both directions`);
}

const cropWorld = new VoxelWorld(new THREE.Scene(), 77);
cropWorld.chunks.set('0,0', { heights: Array(CHUNK_SIZE * CHUNK_SIZE).fill(50) });
const cropBlocks = new Map([
  ['1,50,1', BLOCK.FARMLAND],
  ['1,51,1', BLOCK.WHEAT],
  ['2,50,2', BLOCK.FARMLAND],
  ['2,51,2', BLOCK.WHEAT],
]);
cropWorld.getBlock = (x, y, z) => cropBlocks.get(`${x},${y},${z}`) || BLOCK.AIR;
cropWorld.cropGrowth.set('2,51,2', CROP_GROWTH_SECONDS / 2);
const cropGroup = new THREE.Group();
cropWorld.buildChunkDecorations(0, 0, cropGroup);
const wheatMesh = cropGroup.children.find((child) => child.material === cropWorld.decorationMaterials[2]);
assert.equal(wheatMesh.count, 1, 'only mature wheat with farmland underneath is rendered');
const seedlingMesh = cropGroup.children.find((child) => child.material === cropWorld.decorationMaterials[3]);
assert.equal(seedlingMesh.count, 1, 'young wheat uses the distinct green seedling material');
const wheatMatrix = new THREE.Matrix4();
wheatMesh.getMatrixAt(0, wheatMatrix);
const wheatPosition = new THREE.Vector3().setFromMatrixPosition(wheatMatrix);
assert.equal(wheatPosition.y, 51, 'wheat starts at the farmland surface instead of floating above it');
assert.deepEqual(BLOCKS[BLOCK.WHEAT].extraDrops, [{ id: 'wheat_seeds', count: 1 }], 'mature wheat drops one seed for replanting');

const elevatedCropWorld = new VoxelWorld(new THREE.Scene(), 78);
elevatedCropWorld.chunks.set('0,0', { heights: Array(CHUNK_SIZE * CHUNK_SIZE).fill(50) });
const elevatedCropBlocks = new Map([
  ['1,93,1', BLOCK.FARMLAND], ['1,94,1', BLOCK.WHEAT],
  ['2,93,2', BLOCK.FARMLAND], ['2,94,2', BLOCK.WHEAT],
  ['3,9,3', BLOCK.FARMLAND], ['3,10,3', BLOCK.WHEAT],
  ['4,9,4', BLOCK.FARMLAND], ['4,10,4', BLOCK.WHEAT],
]);
elevatedCropWorld.getBlock = (x, y, z) => elevatedCropBlocks.get(`${x},${y},${z}`) || BLOCK.AIR;
elevatedCropWorld.cropGrowth.set('2,94,2', CROP_GROWTH_SECONDS / 2);
elevatedCropWorld.cropGrowth.set('4,10,4', CROP_GROWTH_SECONDS / 2);
const elevatedCropGroup = new THREE.Group();
elevatedCropWorld.buildChunkDecorations(0, 0, elevatedCropGroup);
for (const [type, expectedHeights] of [[2, [10, 94]], [3, [10, 94]]]) {
  const mesh = elevatedCropGroup.children.find((child) => child.material === elevatedCropWorld.decorationMaterials[type]);
  assert.equal(mesh.count, 2, `crop stage ${type} renders both rooftop and underground wheat`);
  const heights = [];
  for (let index = 0; index < mesh.count; index++) {
    const matrix = new THREE.Matrix4();
    mesh.getMatrixAt(index, matrix);
    heights.push(new THREE.Vector3().setFromMatrixPosition(matrix).y);
  }
  assert.deepEqual(heights.sort((a, b) => a - b), expectedHeights, `crop stage ${type} uses its actual block height`);
}

const cropTargetWorld = new VoxelWorld(new THREE.Scene(), 79);
const cropTargetBlocks = new Map([
  ['1,10,1', BLOCK.WHEAT],
  ['3,10,1', BLOCK.STONE],
  ['5,10,5', BLOCK.WHEAT],
]);
cropTargetWorld.getBlock = (x, y, z) => cropTargetBlocks.get(`${x},${y},${z}`) || BLOCK.AIR;
cropTargetWorld.cropGrowth.set('1,10,1', CROP_GROWTH_SECONDS / 2);
const east = new THREE.Vector3(1, 0, 0);
const aboveSeedling = cropTargetWorld.raycast(new THREE.Vector3(0.5, 10.9, 1.5), east, 6);
assert.equal(aboveSeedling.id, BLOCK.STONE, 'a ray above a seedling continues to the block behind it');
assert.equal(aboveSeedling.x, 3, 'passing above a seedling preserves the rear block target');
const throughSeedling = cropTargetWorld.raycast(new THREE.Vector3(0.5, 10.3, 1.5), east, 6);
assert.equal(throughSeedling.id, BLOCK.WHEAT, 'a ray through the visible seedling still targets wheat');
assert.ok(throughSeedling.distance > 0.5 && throughSeedling.distance < 1.5, 'seedling targeting reports its visible intersection distance');
const throughMatureWheat = cropTargetWorld.raycast(new THREE.Vector3(4.5, 10.8, 5.5), east, 6);
assert.equal(throughMatureWheat.id, BLOCK.WHEAT, 'mature wheat remains targetable within its taller visible bounds');
const solidOnlyTarget = cropTargetWorld.raycast(new THREE.Vector3(0.5, 10.3, 1.5), east, 6, true);
assert.equal(solidOnlyTarget?.id, BLOCK.STONE, 'solid-only raycasts ignore wheat and continue to the rear block');

const growthWorld = new VoxelWorld(new THREE.Scene(), 20261128);
growthWorld.updateChunks(new THREE.Vector3(0.5, 80, 0.5), true);
assert.equal(growthWorld.setBlock(4, 80, 4, BLOCK.FARMLAND), true);
assert.equal(growthWorld.setBlock(5, 80, 4, BLOCK.WATER), true);
assert.equal(growthWorld.plantWheat(4, 81, 4), true);
assert.equal(growthWorld.getCropGrowth(4, 81, 4), 0, 'new wheat starts as a seedling');
assert.equal(growthWorld.isCropMature(4, 81, 4), false);
assert.equal(growthWorld.updateCrops(30), 0);
assert.equal(growthWorld.getCropGrowth(4, 81, 4), 30);
assert.equal(growthWorld.updateCrops(CROP_GROWTH_SECONDS - 30), 1);
assert.equal(growthWorld.isCropMature(4, 81, 4), true);
assert.equal(growthWorld.updateCrops(CROP_GROWTH_SECONDS), 0, 'mature crops do not remature every frame');
const sleepGrowthWorld = new VoxelWorld(new THREE.Scene(), 20261128);
sleepGrowthWorld.cropGrowth.set('7,12,9', 30);
assert.equal(sleepGrowthWorld.updateCrops(828), 1, 'a sleep-length delta matures a partially grown crop');
assert.equal(sleepGrowthWorld.getCropGrowth(7, 12, 9), CROP_GROWTH_SECONDS, 'sleep-length growth clamps at maturity');
const growthSave = growthWorld.encodeData();
const restoredGrowthWorld = new VoxelWorld(new THREE.Scene(), 20261128, 1);
restoredGrowthWorld.loadData(growthSave);
restoredGrowthWorld.updateChunks(new THREE.Vector3(0.5, 80, 0.5), true);
assert.equal(restoredGrowthWorld.isCropMature(4, 81, 4), true, 'mature growth survives a save');
restoredGrowthWorld.cropGrowth.set('4,81,4', 45);
assert.equal(restoredGrowthWorld.updateCrops(15), 0);
const partialGrowthSave = restoredGrowthWorld.encodeData();
const restoredPartialGrowthWorld = new VoxelWorld(new THREE.Scene(), 20261128, 1);
restoredPartialGrowthWorld.loadData(partialGrowthSave);
restoredPartialGrowthWorld.updateChunks(new THREE.Vector3(0.5, 80, 0.5), true);
assert.equal(restoredPartialGrowthWorld.getCropGrowth(4, 81, 4), 60, 'partial growth progress survives a save');
assert.equal(restoredPartialGrowthWorld.isCropMature(4, 81, 4), false);
assert.equal(restoredPartialGrowthWorld.fertilizeCrop(4, 81, 4).ok, true, 'bone meal matures an immature wheat crop');
assert.equal(restoredPartialGrowthWorld.isCropMature(4, 81, 4), true, 'fertilized wheat uses the shared maturity condition');
assert.equal(restoredPartialGrowthWorld.fertilizeCrop(4, 81, 4).reason, 'mature', 'bone meal cannot be wasted on an already mature crop');
restoredPartialGrowthWorld.setBlock(5, 81, 4, BLOCK.POTATO, { cropGrowth: 0 });
assert.equal(restoredPartialGrowthWorld.fertilizeCrop(5, 81, 4).ok, true, 'bone meal also matures immature potatoes');
assert.equal(restoredPartialGrowthWorld.fertilizeCrop(6, 81, 4).reason, 'target', 'bone meal rejects non-crop targets');
delete partialGrowthSave.cropGrowth;
const legacyCropWorld = new VoxelWorld(new THREE.Scene(), 20261128, 1);
legacyCropWorld.loadData(partialGrowthSave);
assert.equal(legacyCropWorld.isCropMature(4, 81, 4), true, 'old saves with wheat but no growth metadata remain mature');
legacyCropWorld.updateChunks(new THREE.Vector3(0.5, 80, 0.5), true);
assert.equal(legacyCropWorld.setBlock(4, 81, 4, BLOCK.AIR), true);
assert.equal(legacyCropWorld.cropGrowth.has('4,81,4'), false, 'removing wheat clears its growth metadata');

const irrigationWorld = new VoxelWorld(new THREE.Scene(), 20261128);
irrigationWorld.updateChunks(new THREE.Vector3(0.5, 80, 0.5), true);
irrigationWorld.setBlock(2, 80, 2, BLOCK.FARMLAND);
irrigationWorld.setBlock(3, 80, 2, BLOCK.WATER);
irrigationWorld.plantPotato(2, 81, 2);
irrigationWorld.setBlock(10, 80, 10, BLOCK.FARMLAND);
irrigationWorld.plantPotato(10, 81, 10);
assert.equal(irrigationWorld.isFarmlandHydrated(2, 80, 2), true, 'water within four blocks hydrates farmland');
assert.equal(irrigationWorld.isFarmlandHydrated(10, 80, 10), false, 'dry farmland is not hydrated');
irrigationWorld.updateCrops(30);
assert.equal(irrigationWorld.getCropGrowth(2, 81, 2), 30, 'hydrated potatoes grow at full speed');
assert.equal(irrigationWorld.getCropGrowth(10, 81, 10), 7.5, 'dry potatoes grow at one quarter speed');
let cropRebuilds = 0;
const rebuildCropChunk = irrigationWorld.rebuildChunk.bind(irrigationWorld);
irrigationWorld.rebuildChunk = (cx, cz) => { cropRebuilds++; return rebuildCropChunk(cx, cz); };
irrigationWorld.updateCrops(10);
assert.equal(irrigationWorld.getCropStage(2, 81, 2), 1, 'crossing the first potato threshold changes its visual stage');
assert.ok(cropRebuilds >= 1, 'crossing a crop stage rebuilds the visible mesh immediately');
const rebuildsBeforeFertilizer = cropRebuilds;
irrigationWorld.fertilizeCrop(10, 81, 10);
assert.equal(irrigationWorld.getCropStage(10, 81, 10), 2, 'bone meal moves potatoes directly to the mature visual stage');
assert.ok(cropRebuilds > rebuildsBeforeFertilizer, 'successful bone meal refreshes the crop mesh before the next frame');
const potatoSave = irrigationWorld.encodeData();
const restoredPotato = new VoxelWorld(new THREE.Scene(), 20261128);
restoredPotato.loadData(potatoSave);
restoredPotato.updateChunks(new THREE.Vector3(0.5, 80, 0.5), true);
assert.equal(restoredPotato.getCropGrowth(2, 81, 2), 40, 'potato growth survives save restoration');
assert.equal(restoredPotato.getBlock(2, 81, 2), BLOCK.POTATO, 'potato crops remain planted after restoration');

const conflictWorld = new VoxelWorld(new THREE.Scene(), 20261127);
const conflictVillage = conflictWorld.findNearestVillage(0, 0);
const conflictMine = conflictWorld.prepareVillageMine(conflictVillage);
conflictWorld.setBlock(conflictMine.x, conflictMine.y - 7, conflictMine.z, BLOCK.PLANKS);
const conflictEditCount = conflictWorld.edits.size;
const conflictResult = conflictWorld.repairVillageMine(conflictVillage);
assert.equal(conflictResult.conflict, true, 'player edits inside the mine footprint block construction');
assert.equal(conflictResult.repaired, false, 'a conflict never marks the mine repaired');
assert.equal(conflictWorld.getBlock(conflictMine.x, conflictMine.y - 7, conflictMine.z), BLOCK.PLANKS, 'conflicting player blocks are preserved');
assert.equal(conflictWorld.edits.size, conflictEditCount, 'rejected construction writes no edits');
assert.deepEqual(conflictWorld.constructionConflict.box.min.toArray(), [conflictMine.x + 0.02, conflictMine.y - 7 + 0.02, conflictMine.z + 0.02], 'the mine conflict marker wraps the exact blocking voxel');

for (const [facilitySeed, facilityType] of [[42, 'blacksmith'], [777, 'warehouse']]) {
  const facilityWorld = new VoxelWorld(new THREE.Scene(), facilitySeed);
  const facilityVillage = facilityWorld.findNearestVillage(0, 0);
  const facility = facilityWorld.prepareVillageFacility(facilityVillage, facilityType);
  assert.ok(facility && facility.type === facilityType, `${facilitySeed} can reserve a ${facilityType} site`);
  const built = facilityWorld.repairVillageFacility(facilityVillage);
  assert.equal(built.repaired, true, `${facilityType} construction completes on a valid site`);
  assert.equal(facilityWorld.getBlock(facility.x, facility.y, facility.z), facilityType === 'blacksmith' ? BLOCK.ANVIL : BLOCK.CHEST);
  assert.equal(facilityWorld.validateVillageFacilityRoute(facility, new Map()), true, `${facilityType} entrance remains passable in both directions`);
  if (facilityType === 'warehouse') {
    facility.commissionsCompleted = 1;
    facility.ironPickaxeOrderClaimed = true;
  }
  const facilitySave = facilityWorld.encodeData();
  const restoredFacilityWorld = new VoxelWorld(new THREE.Scene(), facilitySeed, 1);
  restoredFacilityWorld.loadData(facilitySave);
  restoredFacilityWorld.updateChunks(new THREE.Vector3(facility.x, facility.y, facility.z), true);
  assert.equal(restoredFacilityWorld.quest.quests.village_rebuild.worldChanges.facility.repaired, true);
  if (facilityType === 'warehouse') {
    assert.equal(restoredFacilityWorld.quest.quests.village_rebuild.worldChanges.facility.commissionsCompleted, 1);
    assert.equal(restoredFacilityWorld.quest.quests.village_rebuild.worldChanges.facility.ironPickaxeOrderClaimed, true, 'warehouse order state survives a complete world save');
  }
  assert.equal(restoredFacilityWorld.getBlock(facility.x, facility.y, facility.z), facilityType === 'blacksmith' ? BLOCK.ANVIL : BLOCK.CHEST);
}

const previewWorld = new VoxelWorld(new THREE.Scene(), 42);
const previewVillage = previewWorld.findNearestVillage(0, 0);
previewWorld.quest.quests.village_rebuild.phase = 'active';
previewWorld.quest.quests.village_rebuild.choice = 'warehouse';
const previewFacility = previewWorld.prepareVillageFacility(previewVillage, 'warehouse');
const previewSave = previewWorld.encodeData();
const restoredPreviewWorld = new VoxelWorld(new THREE.Scene(), 42, 1);
restoredPreviewWorld.loadData(previewSave);
assert.equal(restoredPreviewWorld.restoreVillageConstructionPreview(), true, 'loading a selected unfinished rebuild restores its green preview');
assert.ok(restoredPreviewWorld.constructionPreview, 'the restored construction helper is visible');
assert.deepEqual(restoredPreviewWorld.constructionPreview.box.min.toArray(), [previewFacility.x - 3, previewFacility.y - 1, previewFacility.z - 3]);
assert.deepEqual(restoredPreviewWorld.constructionPreview.box.max.toArray(), [previewFacility.x + 4, previewFacility.y + 4, previewFacility.z + 6]);
assert.ok(restoredPreviewWorld.constructionPreview.box.containsPoint(new THREE.Vector3(previewFacility.x + 0.5, previewFacility.y + 0.5, previewFacility.z + 5.5)), 'the green frame includes the complete front path');
assert.equal(restoredPreviewWorld.repairVillageFacility(previewVillage).repaired, true);
assert.equal(restoredPreviewWorld.constructionPreview, null, 'completed construction removes the restored preview');

// The main menu hashes the displayed seed before constructing the world.
const noToolsmithWorld = new VoxelWorld(new THREE.Scene(), 468396612);
const noToolsmithVillage = noToolsmithWorld.findNearestVillage(0, 0);
noToolsmithWorld.updateChunks(new THREE.Vector3(noToolsmithVillage.x + 0.5, noToolsmithVillage.base + 2, noToolsmithVillage.z + 0.5), true);
noToolsmithWorld.updateVillagers(0.016, new THREE.Vector3(noToolsmithVillage.x, noToolsmithVillage.base, noToolsmithVillage.z), true);
assert.equal(noToolsmithWorld.villagers.size, 3);
assert.ok([...noToolsmithWorld.villagers.values()].every((villager) => villager.profession === 'librarian'), 'seed 10 reproduces the reported village with no toolsmith');

const facilityConflictWorld = new VoxelWorld(new THREE.Scene(), 42);
const facilityConflictVillage = facilityConflictWorld.findNearestVillage(0, 0);
const facilityConflict = facilityConflictWorld.prepareVillageFacility(facilityConflictVillage, 'blacksmith');
facilityConflictWorld.updateChunks(new THREE.Vector3(facilityConflict.x, facilityConflict.y, facilityConflict.z), true);
facilityConflictWorld.setBlock(facilityConflict.x + 2, facilityConflict.y, facilityConflict.z, BLOCK.BRICK);
const facilityEditCount = facilityConflictWorld.edits.size;
const facilityConflictResult = facilityConflictWorld.repairVillageFacility(facilityConflictVillage);
assert.equal(facilityConflictResult.conflict, true);
assert.equal(facilityConflictWorld.getBlock(facilityConflict.x + 2, facilityConflict.y, facilityConflict.z), BLOCK.BRICK);
assert.equal(facilityConflictWorld.edits.size, facilityEditCount, 'facility conflicts are also atomic');
assert.deepEqual(facilityConflictWorld.constructionConflict.box.min.toArray(), [facilityConflict.x + 2.02, facilityConflict.y + 0.02, facilityConflict.z + 0.02]);
assert.deepEqual(facilityConflictWorld.constructionConflict.box.max.toArray(), [facilityConflict.x + 2.98, facilityConflict.y + 0.98, facilityConflict.z + 0.98]);

const pathConflictWorld = new VoxelWorld(new THREE.Scene(), 42);
const pathConflictVillage = pathConflictWorld.findNearestVillage(0, 0);
pathConflictWorld.quest.quests.village_rebuild.phase = 'active';
pathConflictWorld.quest.quests.village_rebuild.choice = 'warehouse';
const pathConflictFacility = pathConflictWorld.prepareVillageFacility(pathConflictVillage, 'warehouse');
pathConflictWorld.updateChunks(new THREE.Vector3(pathConflictFacility.x, pathConflictFacility.y, pathConflictFacility.z), true);
pathConflictWorld.setBlock(pathConflictFacility.x, pathConflictFacility.y, pathConflictFacility.z + 5, BLOCK.BRICK);
const pathConflictResult = pathConflictWorld.repairVillageFacility(pathConflictVillage);
assert.equal(pathConflictResult.conflict, true, 'a player block on the formerly omitted front path is rejected');
assert.deepEqual(pathConflictResult.conflictAt, { x: pathConflictFacility.x, y: pathConflictFacility.y, z: pathConflictFacility.z + 5, id: BLOCK.AIR });
assert.ok(pathConflictWorld.constructionPreview.box.containsPoint(new THREE.Vector3(pathConflictFacility.x + 0.5, pathConflictFacility.y + 0.5, pathConflictFacility.z + 5.5)), 'the rejected path voxel is visibly inside the actual green plan');
pathConflictWorld.setBlock(pathConflictFacility.x, pathConflictFacility.y, pathConflictFacility.z + 5, BLOCK.AIR);
assert.equal(pathConflictWorld.repairVillageFacility(pathConflictVillage).repaired, true, 'clearing a player block leaves a constructible empty path voxel');

const entranceReferenceWorld = new VoxelWorld(new THREE.Scene(), 20261127);
const entranceVillage = entranceReferenceWorld.findNearestVillage(0, 0);
const entranceMine = entranceReferenceWorld.prepareVillageMine(entranceVillage);
const entranceRetryWorld = new VoxelWorld(new THREE.Scene(), 20261127);
entranceRetryWorld.updateChunks(new THREE.Vector3(entranceMine.x, entranceMine.y, entranceMine.z + 6), true);
entranceRetryWorld.setBlock(entranceMine.x + 1, entranceMine.y, entranceMine.z + 6, BLOCK.PLANKS);
const blockedEntrance = entranceRetryWorld.prepareVillageMine(entranceVillage);
assert.equal(blockedEntrance.conflict, true, 'a player block can block the initial entrance preview');
entranceRetryWorld.setBlock(entranceMine.x + 1, entranceMine.y, entranceMine.z + 6, BLOCK.AIR);
const retriedEntrance = entranceRetryWorld.prepareVillageMine(entranceVillage);
assert.equal(retriedEntrance.conflict, undefined, 'removing the blocking player block allows the entrance plan to retry');
assert.ok(retriedEntrance.editKeys.length > 0, 'a successful retry records quest-owned entrance edits');

const streaming = new VoxelWorld(new THREE.Scene(), seed);
streaming.updateChunks(new THREE.Vector3(0.5, 12, 0.5), true);
streaming.updateChunks(new THREE.Vector3(CHUNK_SIZE + 0.5, 12, 0.5));
assert.equal(streaming.pendingChunks.length, 5);
for (let frame = 0; frame < 4; frame++) streaming.updateChunks(new THREE.Vector3(CHUNK_SIZE + 0.5, 12, 0.5));
assert.equal(streaming.pendingChunks.length, 0);
assert.ok(streaming.chunks.has('1,0'));
assert.ok(streaming.chunks.size <= (VIEW_DISTANCE * 2 + 3) ** 2);

const legacyBytes = new Uint8Array(64 * 64 * LEGACY_WORLD_HEIGHT);
for (let cz = -2; cz < 2; cz++) {
  for (let cx = -2; cx < 2; cx++) {
    const data = world.generateChunkData(cx, cz);
    for (let y = 0; y < 40; y++) {
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        for (let lx = 0; lx < CHUNK_SIZE; lx++) {
          const x = cx * CHUNK_SIZE + lx;
          const z = cz * CHUNK_SIZE + lz;
          legacyBytes[(y * 64 + z + 32) * 64 + x + 32] = data[(y + TERRAIN_OFFSET) * CHUNK_SIZE * CHUNK_SIZE + lz * CHUNK_SIZE + lx];
        }
      }
    }
  }
}
let binary = '';
for (let offset = 0; offset < legacyBytes.length; offset += 16384) {
  binary += String.fromCharCode(...legacyBytes.subarray(offset, offset + 16384));
}
const migrated = new VoxelWorld(new THREE.Scene(), seed);
migrated.loadData(btoa(binary));
migrated.updateChunks(new THREE.Vector3(0.5, 12, 0.5), true);
assert.equal(migrated.getBlock(0, migrated.terrainHeight(0, 0), 0), world.generateChunkData(0, 0)[migrated.index(0, migrated.terrainHeight(0, 0), 0)]);

const v2Migrated = new VoxelWorld(new THREE.Scene(), seed);
v2Migrated.loadData({ version: 2, edits: [[0, 10, 0, BLOCK.BRICK], [0, 11, 0, BLOCK.AIR]] });
v2Migrated.updateChunks(new THREE.Vector3(0.5, 60, 0.5), true);
assert.equal(v2Migrated.getBlock(0, TERRAIN_OFFSET + 10, 0), BLOCK.BRICK);
assert.equal(v2Migrated.getBlock(0, TERRAIN_OFFSET + 11, 0), BLOCK.AIR);
const airEdit = new VoxelWorld(new THREE.Scene(), seed);
airEdit.loadData({ version: 3, edits: [[0, TERRAIN_OFFSET + 10, 0, BLOCK.AIR]] });
airEdit.updateChunks(new THREE.Vector3(0.5, 60, 0.5), true);
assert.equal(airEdit.getBlock(0, TERRAIN_OFFSET + 10, 0), BLOCK.AIR);

const doorWorld = new VoxelWorld(new THREE.Scene(), seed);
doorWorld.updateChunks(new THREE.Vector3(2.5, 80, 0.5), true);
doorWorld.setBlock(2, 80, 0, BLOCK.DOOR);
doorWorld.setBlock(2, 81, 0, BLOCK.DOOR);
assert.deepEqual(doorWorld.getDoorPair(2, 81, 0).map(({ y }) => y), [80, 81], 'both village door halves resolve to the same pair');
assert.equal(doorWorld.blocksMovement(2, 81, 0), true, 'the upper door half also blocks movement');
assert.equal(doorWorld.canEntityFit(2.5, 80, 0.5, 0.29, 1.72), false);
assert.equal(doorWorld.raycast(new THREE.Vector3(0.5, 80.5, 0.5), new THREE.Vector3(1, 0, 0), 4)?.id, BLOCK.DOOR);
doorWorld.toggleDoor(2, 80, 0);
assert.equal(doorWorld.getDoorState(2, 80, 0).open, true);
assert.equal(doorWorld.getDoorState(2, 81, 0).open, true, 'clicking the lower half opens the upper half');
assert.equal(doorWorld.blocksMovement(2, 80, 0), false, 'open doors allow movement');
doorWorld.toggleDoor(2, 81, 0);
assert.equal(doorWorld.getDoorState(2, 80, 0).open, false, 'clicking the upper half closes the lower half');
doorWorld.toggleDoor(2, 80, 0);
assert.equal(doorWorld.canEntityFit(2.5, 80, 0.5, 0.29, 1.72), true);
const doorSave = doorWorld.encodeData();
const restoredDoors = new VoxelWorld(new THREE.Scene(), seed);
restoredDoors.loadData(doorSave);
restoredDoors.updateChunks(new THREE.Vector3(2.5, 80, 0.5), true);
assert.equal(restoredDoors.getDoorState(2, 80, 0).open, true, 'open door state survives save restoration');
restoredDoors.setBlock(2, 80, 0, BLOCK.AIR);
assert.equal(restoredDoors.doorStates.has('2,80,0'), true, 'one remaining door half keeps the shared interaction state');
restoredDoors.setBlock(2, 81, 0, BLOCK.AIR);
assert.equal(restoredDoors.doorStates.has('2,80,0'), false, 'removing both door halves discards interaction state');
restoredDoors.setBlock(4, 80, 0, BLOCK.LADDER);
assert.equal(restoredDoors.isClimbable(4, 80, 0), true);
assert.equal(restoredDoors.blocksMovement(4, 80, 0), false, 'ladders do not block entity movement');

const shapeWorld = new VoxelWorld(new THREE.Scene(), seed);
shapeWorld.updateChunks(new THREE.Vector3(0.5, 80, 0.5), true);
shapeWorld.setBlock(0, 80, 0, BLOCK.SLAB);
assert.equal(shapeWorld.canEntityFit(0.5, 80, 0.5, 0.29, 1.72), false, 'entities cannot stand inside a bottom slab');
assert.equal(shapeWorld.canEntityFit(0.5, 80.5, 0.5, 0.29, 1.72), true, 'entities can stand on a slab');
assert.equal(shapeWorld.raycast(new THREE.Vector3(-1, 80.25, 0.5), new THREE.Vector3(1, 0, 0), 4)?.id, BLOCK.SLAB);
shapeWorld.setBlock(2, 80, 0, BLOCK.STAIRS, { blockState: { facing: 0, open: false } });
assert.equal(shapeWorld.canEntityFit(2.5, 80.5, 0.25, 0.29, 1.72), false, 'the raised stair half blocks entities');
assert.equal(shapeWorld.canEntityFit(2.5, 80.5, 1.2, 0.29, 1.72), true, 'the lower stair half is walkable');
shapeWorld.setBlock(4, 80, 0, BLOCK.FENCE);
assert.equal(shapeWorld.canEntityFit(4.5, 80, 0.5, 0.3, 1.74), false, 'fence rails block entities');
assert.equal(shapeWorld.blockBoxesIntersectEntity(4, 80, 0, BLOCK.FENCE, 5.2, 80, 0.5, 0.1, 1), false, 'an adjacent animal outside the fence collision shapes can be enclosed');
assert.equal(shapeWorld.blockBoxesIntersectEntity(0, 80, 0, BLOCK.SLAB, 0.5, 80.6, 0.5, 0.2, 0.3), false, 'a slab only blocks its lower half');
assert.equal(shapeWorld.blockBoxesIntersectEntity(0, 80, 0, BLOCK.SLAB, 0.5, 80.3, 0.5, 0.2, 0.3), true, 'an animal overlapping the lower slab half is blocked');
assert.equal(shapeWorld.blockBoxesIntersectEntity(2, 80, 0, BLOCK.STAIRS, 2.5, 80.5, 1.2, 0.2, 1), false, 'the open lower stair half does not block placement');
assert.equal(shapeWorld.blockBoxesIntersectEntity(2, 80, 0, BLOCK.STAIRS, 2.5, 80.5, 0.25, 0.2, 1), true, 'the raised stair half blocks placement');
assert.equal(shapeWorld.blockBoxesIntersectEntity(0, 80, 0, BLOCK.DOOR, 0.5, 80, 0.5, 0.2, 1), true, 'a closed door blocks placement overlap in its lower cell');
assert.equal(shapeWorld.blockBoxesIntersectEntity(0, 81, 0, BLOCK.DOOR, 0.5, 81, 0.5, 0.2, 1), true, 'a closed door blocks placement overlap in its upper cell');
shapeWorld.setBlock(6, 80, 0, BLOCK.FENCE_GATE, { blockState: { facing: 0, open: false } });
assert.equal(shapeWorld.canEntityFit(6.5, 80, 0.2, 0.3, 1.74), false, 'closed fence gates block entities');
shapeWorld.toggleBlockState(6, 80, 0);
assert.equal(shapeWorld.canEntityFit(6.5, 80, 0.5, 0.3, 1.74), true, 'open fence gates allow passage');
for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) shapeWorld.setBlock(8 + dx, 79, 8 + dz, BLOCK.STONE);
shapeWorld.setBlock(8, 80, 8, BLOCK.WATER, { activeFluid: true, waterLevel: 7 });
shapeWorld.updateFluids(0.25);
assert.equal(shapeWorld.getBlock(9, 80, 8), BLOCK.WATER, 'flowing water spreads horizontally with support');
assert.equal(shapeWorld.activeWater.get('9,80,8'), 6, 'water loses one level per horizontal step');
for (let i = 0; i < 8; i++) shapeWorld.updateFluids(0.25);
assert.ok(shapeWorld.activeWater.size <= 25, 'bucket water has a finite seven-level spread');
shapeWorld.setBlock(10, 80, 0, BLOCK.TRAPDOOR, { blockState: { facing: 0, open: false } });
assert.equal(shapeWorld.canEntityFit(10.5, 80, 0.2, 0.3, 1.74), false, 'closed trapdoors block entities');
shapeWorld.toggleBlockState(10, 80, 0);
assert.equal(shapeWorld.canEntityFit(10.5, 80.2, 0.5, 0.3, 1.74), true, 'open trapdoors become a thin walkable floor');
shapeWorld.setBlock(12, 80, 0, BLOCK.COBBLESTONE_STAIRS, { blockState: { facing: 1, open: false } });
assert.equal(shapeWorld.canEntityFit(12.8, 80.5, 0.5, 0.2, 1.72), false, 'stone-family stairs use the same raised-half collision');
shapeWorld.setBlock(14, 80, 0, BLOCK.BROWN_MUSHROOM);
assert.equal(shapeWorld.raycast(new THREE.Vector3(13.5, 80.3, 0.5), new THREE.Vector3(1, 0, 0), 3)?.id, BLOCK.BROWN_MUSHROOM, 'mushrooms have model-sized targeting');
shapeWorld.setBlock(16, 80, 0, BLOCK.SUGARCANE);
shapeWorld.setBlock(16, 81, 0, BLOCK.SUGARCANE);
assert.equal(shapeWorld.blocksMovement(16, 80, 0), false, 'sugarcane does not block movement');
assert.equal(shapeWorld.raycast(new THREE.Vector3(15.5, 80.5, 0.5), new THREE.Vector3(1, 0, 0), 3)?.id, BLOCK.SUGARCANE);
for (let y = 80; y <= 83; y++) shapeWorld.setBlock(18, y, 0, BLOCK.AIR);
shapeWorld.caneGrowth.clear();
shapeWorld.setBlock(18, 79, 0, BLOCK.GRASS);
shapeWorld.setBlock(18, 80, 0, BLOCK.SUGARCANE, { caneGrowth: 0 });
assert.equal(shapeWorld.updateCane(CANE_GROWTH_SECONDS - 1), 0, 'sugarcane needs its full growth duration');
assert.equal(shapeWorld.updateCane(1), 1, 'mature sugarcane grows one block taller');
assert.equal(shapeWorld.getBlock(18, 81, 0), BLOCK.SUGARCANE);
shapeWorld.setBlock(18, 81, 0, BLOCK.AIR);
shapeWorld.setBlock(18, 80, 0, BLOCK.SUGARCANE, { caneGrowth: 0 });
const caneSave = shapeWorld.encodeData();
const restoredCane = new VoxelWorld(new THREE.Scene(), seed);
restoredCane.loadData(caneSave);
restoredCane.updateChunks(new THREE.Vector3(18.5, 80, 0.5), true);
assert.equal(restoredCane.updateCane(CANE_GROWTH_SECONDS), 1, 'harvested sugarcane regrows after save restoration');
assert.equal(restoredCane.getBlock(18, 81, 0), BLOCK.SUGARCANE);
const unloadWorld = new VoxelWorld(new THREE.Scene(), seed);
unloadWorld.updateChunks(new THREE.Vector3(0.5, 80, 0.5), true);
for (let y = 80; y <= 83; y++) unloadWorld.setBlock(0, y, 0, BLOCK.AIR);
unloadWorld.setBlock(0, 79, 0, BLOCK.GRASS);
unloadWorld.setBlock(0, 80, 0, BLOCK.SUGARCANE, { caneGrowth: 0 });
unloadWorld.updateChunks(new THREE.Vector3(200.5, 80, 200.5), true);
assert.equal(unloadWorld.isChunkLoaded(0, 0), false, 'the farm chunk unloads after the player travels far away');
unloadWorld.updateCane(CANE_GROWTH_SECONDS);
assert.equal(unloadWorld.caneGrowth.has('0,80,0'), true, 'unloaded sugarcane keeps its growth record');
unloadWorld.updateChunks(new THREE.Vector3(0.5, 80, 0.5), true);
assert.equal(unloadWorld.updateCane(CANE_GROWTH_SECONDS), 1, 'sugarcane resumes growing after its chunk reloads');
for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) unloadWorld.setBlock(x, 79, z, BLOCK.STONE);
unloadWorld.setBlock(0, 80, 0, BLOCK.AIR);
unloadWorld.setBlock(2, 80, 2, BLOCK.WATER, { activeFluid: true, waterLevel: 7 });
unloadWorld.updateFluids(0.25);
const waterBeforeUnload = unloadWorld.activeWater.size;
unloadWorld.updateChunks(new THREE.Vector3(200.5, 80, 200.5), true);
unloadWorld.updateFluids(0.25);
assert.equal(unloadWorld.activeWater.size, waterBeforeUnload, 'unloaded flowing water keeps its records');
unloadWorld.updateChunks(new THREE.Vector3(2.5, 80, 2.5), true);
unloadWorld.setBlock(2, 80, 2, BLOCK.AIR);
unloadWorld.updateFluids(0.25);
assert.equal(unloadWorld.activeWater.size, 0, 'flowing water recedes after the player returns and removes its source');
shapeWorld.setBlock(20, 80, 0, BLOCK.HOPPER, { blockState: { facing: 1, open: false, output: 'horizontal' } });
const shapeSave = shapeWorld.encodeData();
const restoredShapes = new VoxelWorld(new THREE.Scene(), seed);
restoredShapes.loadData(shapeSave);
restoredShapes.updateChunks(new THREE.Vector3(0.5, 80, 0.5), true);
assert.equal(restoredShapes.getBlockState(6, 80, 0).open, true, 'fence-gate state survives restoration');
assert.equal(restoredShapes.getBlockState(2, 80, 0).facing, 0, 'stair orientation survives restoration');
assert.equal(restoredShapes.getBlockState(10, 80, 0).open, true, 'trapdoor state survives restoration');
assert.equal(restoredShapes.getBlockState(12, 80, 0).facing, 1, 'stone stair orientation survives restoration');
assert.ok(restoredShapes.activeWater.size > 0, 'flowing-water state survives restoration');
restoredShapes.setBlock(8, 80, 8, BLOCK.AIR);
restoredShapes.updateFluids(0.25);
assert.equal(restoredShapes.activeWater.size, 0, 'flowing water recedes after its source is removed');
assert.equal(restoredShapes.getBlock(9, 80, 8), BLOCK.AIR, 'source removal also clears previously spread water');
assert.equal(restoredShapes.getBlockState(20, 80, 0).output, 'horizontal', 'hopper output mode survives restoration');
assert.ok(shapeSave.blockStates.some((entry) => entry[0] === 20 && entry[1] === 80 && entry[2] === 0 && entry[5] === 'horizontal'), 'hopper output mode uses an optional v3 block-state field');
assert.equal(BLOCKS[BLOCK.BIRCH_LOG].key, 'birch_log', 'the birch forest has distinct logs and leaves');
const ruinWorld = new VoxelWorld(new THREE.Scene(), seed);
let ruinSite = null;
for (let gx = -3; gx <= 3 && !ruinSite; gx++) {
  for (let gz = -3; gz <= 3; gz++) {
    const site = getRuinSite(seed, gx, gz);
    if (!ruinWorld.isRuinSiteValid(site)) continue;
    ruinSite = site;
    break;
  }
}
assert.ok(ruinSite, 'a deterministic land ruin site is available');
const ruinBase = ruinWorld.terrainHeight(ruinSite.x, ruinSite.z);
ruinWorld.updateChunks(new THREE.Vector3(ruinSite.x + 0.5, ruinBase + 1, ruinSite.z + 0.5), true);
assert.equal(ruinWorld.getBlock(ruinSite.x, ruinBase, ruinSite.z), BLOCK.CHEST, 'the ruin stamps a loot chest at its center');
assert.equal(ruinWorld.isRuinChest(ruinSite.x, ruinBase, ruinSite.z), true, 'ruin chest coordinates are recognized for unique loot');
assert.equal(ruinWorld.getBlock(ruinSite.x + 4, ruinBase + 1, ruinSite.z), BLOCK.STONE_BRICKS, 'the ruin has a distinct stone-brick tower shell');
let invalidRuin = null;
for (let gx = -3; gx <= 3 && !invalidRuin; gx++) {
  for (let gz = -3; gz <= 3; gz++) {
    const site = getRuinSite(seed, gx, gz);
    if (ruinWorld.isRuinSiteValid(site)) continue;
    invalidRuin = site;
    break;
  }
}
assert.ok(invalidRuin, 'invalid ocean or village-overlapping ruin candidates exist');
assert.equal(ruinWorld.getRuinChestId(invalidRuin.x, ruinWorld.terrainHeight(invalidRuin.x, invalidRuin.z), invalidRuin.z), null, 'invalid ruin candidates never create loot chests');

const saplingWorld = new VoxelWorld(new THREE.Scene(), seed);
saplingWorld.updateChunks(new THREE.Vector3(2.5, 80, 2.5), true);
for (let y = 80; y <= 88; y++) {
  for (let z = 0; z <= 4; z++) {
    for (let x = 0; x <= 4; x++) saplingWorld.setBlock(x, y, z, BLOCK.AIR);
  }
}
saplingWorld.setBlock(2, 79, 2, BLOCK.GRASS);
saplingWorld.setBlock(2, 80, 2, BLOCK.SAPLING, { saplingGrowth: 0 });
assert.equal(saplingWorld.canGrowSapling(2, 80, 2), true, 'a sapling with soil and headroom can grow');
assert.equal(saplingWorld.canEntityFit(2.5, 80, 2.5, 0.29, 1.72), true, 'saplings do not block movement');
assert.equal(saplingWorld.raycast(new THREE.Vector3(0.5, 80.4, 2.5), new THREE.Vector3(1, 0, 0), 4)?.id, BLOCK.SAPLING, 'the visible sapling model can be targeted');
assert.equal(saplingWorld.raycast(new THREE.Vector3(0.5, 80.4, 2.5), new THREE.Vector3(1, 0, 0), 4, true), null, 'solid-only paths pass through saplings');
assert.equal(saplingWorld.updateSaplings(179), 0, 'saplings need their full growth duration');
assert.equal(saplingWorld.getBlock(2, 80, 2), BLOCK.SAPLING);
assert.equal(saplingWorld.updateSaplings(1), 1, 'mature saplings grow into trees');
assert.equal(saplingWorld.getBlock(2, 80, 2), BLOCK.AIR);
assert.equal(saplingWorld.getBlock(2, 81, 2), BLOCK.LOG);
assert.ok(saplingWorld.getBlock(2, 85, 2) === BLOCK.LOG || saplingWorld.getBlock(2, 86, 2) === BLOCK.LOG);
let saplingLeaves = 0;
for (let y = 81; y <= 88; y++) {
  for (let z = 0; z <= 4; z++) {
    for (let x = 0; x <= 4; x++) if (saplingWorld.getBlock(x, y, z) === BLOCK.LEAVES) saplingLeaves++;
  }
}
assert.ok(saplingLeaves >= 10, 'grown trees include a leaf canopy');
const growingWorld = new VoxelWorld(new THREE.Scene(), seed);
growingWorld.updateChunks(new THREE.Vector3(8.5, 80, 8.5), true);
for (let y = 80; y <= 88; y++) growingWorld.setBlock(8, y, 8, BLOCK.AIR);
growingWorld.setBlock(8, 79, 8, BLOCK.DIRT);
growingWorld.setBlock(8, 80, 8, BLOCK.SAPLING, { saplingGrowth: 30 });
const restoredSapling = new VoxelWorld(new THREE.Scene(), seed);
restoredSapling.loadData(growingWorld.encodeData());
restoredSapling.updateChunks(new THREE.Vector3(8.5, 80, 8.5), true);
assert.equal(restoredSapling.saplingGrowth.get('8,80,8'), 30, 'sapling growth survives save restoration');
restoredSapling.setBlock(8, 80, 8, BLOCK.AIR);
assert.equal(restoredSapling.saplingGrowth.has('8,80,8'), false, 'removing a sapling clears its growth metadata');
const birchWorld = new VoxelWorld(new THREE.Scene(), seed);
birchWorld.updateChunks(new THREE.Vector3(12.5, 80, 12.5), true);
for (let y = 80; y <= 88; y++) {
  for (let z = 8; z <= 16; z++) {
    for (let x = 8; x <= 16; x++) birchWorld.setBlock(x, y, z, BLOCK.AIR);
  }
}
birchWorld.setBlock(12, 79, 12, BLOCK.GRASS);
birchWorld.setBlock(12, 80, 12, BLOCK.BIRCH_SAPLING, { saplingGrowth: 0 });
assert.equal(birchWorld.updateSaplings(180), 1, 'birch saplings mature into trees');
assert.equal(birchWorld.getBlock(12, 81, 12), BLOCK.BIRCH_LOG, 'birch saplings grow white birch logs');
let birchLeaves = 0;
for (let y = 81; y <= 88; y++) {
  for (let z = 8; z <= 16; z++) {
    for (let x = 8; x <= 16; x++) if (birchWorld.getBlock(x, y, z) === BLOCK.BIRCH_LEAVES) birchLeaves++;
  }
}
assert.ok(birchLeaves >= 10, 'birch saplings grow a white-birch leaf canopy');
assert.equal(BLOCKS[BLOCK.BIRCH_LEAVES].drop, 'birch_sapling', 'birch leaves replant white birch trees');
assert.equal(BLOCKS[BLOCK.ENCHANTING_TABLE].interactive, true, 'the enchanting table is an interactive world block');
assert.equal(restoredDoors.canEntityFit(4.5, 80, 0.5, 0.29, 1.72), true);

console.log('World tests passed: infinite terrain, birch forests and saplings, villages with wheat and potato farms, valid-only ruins, streaming, v3 saves, irrigated crops and potatoes, sugarcane regrowth, stateful two-voxel doors, ladders, saplings, slabs/stairs/fences/gates with shape collision and raycasts, finite water flow, recession and persistence.');
