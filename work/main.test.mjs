import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { createFurnaceState, tickFurnace, ITEMS, Inventory, matchRecipe, recipeRequirements, consumeRecipeItems, enchantmentField, ENCHANTMENTS, canEnchantStack, getEnchantBookUpgrade, applyEnchantBook } from '../src/items.js';
import { createFishingState } from '../src/fishing.js';
import { animalCollider } from '../src/animals.js';

function damageTestStack(stack) {
  stack.durability--;
  if (stack.durability > 0) return false;
  if (this.slots) this.slots = this.slots.map((entry) => entry === stack ? null : entry);
  if (this.offhand === stack) this.offhand = null;
  if (this.armor) this.armor = this.armor.map((entry) => entry === stack ? null : entry);
  return true;
}
import { createSurvivalState, eatFood, healSurvival, getPlayerLevel, spendPlayerLevels } from '../src/survival.js';
import { BLOCK } from '../src/world.js';

const source = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');

assert.match(source, /held\.tool === definition\.tool && held\.tier >= definition\.tier/, 'harvesting requires the matching tool family and a sufficient tier');
const harvestSection = source.slice(source.indexOf('function canHarvestDefinition'), source.indexOf('function blockIntersectsPlayer'));
function runIronHarvest(held) {
  const events = [];
  const drops = [];
  const target = { type: 'block', id: 7, x: 1, y: 2, z: 3 };
  const harvestState = {
    mode: 'survival', target,
    world: { quest: { quests: {} }, setBlock() { return true; } },
    inventory: { heldItem: () => held, slots: [{ durability: 10 }], selected: 0, damageStack: damageTestStack },
    mineProgress: 0, mineTargetKey: '', saveDirty: false,
  };
  const harvest = new Function('state', 'BLOCK', 'BLOCKS', 'REBUILD_QUEST_ID', 'spawnParticles', 'playSound', 'spawnItemDrop', 'notifyVillageQuestEvent', 'refreshHotbar', 'updateTarget', `${harvestSection}; return breakBlock;`)(
    harvestState,
    { AIR: 0, FURNACE: 21, CHEST: 25 },
    { 7: { key: 'iron_ore', color: '#b88a6a', tier: 2, tool: 'pickaxe' } },
    'village_rebuild',
    () => {},
    () => {},
    (id, count) => drops.push([id, count]),
    (event) => events.push(event),
    () => {},
    () => {},
  );
  harvest();
  return { drops, events };
}
assert.deepEqual(runIronHarvest({ type: 'tool', tool: 'pickaxe', tier: 1 }).drops, [], 'wooden pickaxes cannot harvest iron ore');
assert.deepEqual(runIronHarvest({ type: 'tool', tool: 'pickaxe', tier: 2 }), { drops: [['iron_ore', 1]], events: [] }, 'a stone pickaxe drops task iron without advancing before pickup');
assert.deepEqual(runIronHarvest({ type: 'tool', tool: 'pickaxe', tier: 3 }).events, [], 'iron pickaxes also wait for actual pickup');
assert.deepEqual(runIronHarvest({ type: 'tool', tool: 'axe', tier: 3 }).drops, [], 'a high-tier wrong tool cannot harvest iron ore');
assert.match(source, /getVillageQuestVillage\(quest, village\)/, 'HUD navigation prefers the remembered quest village');
assert.match(source, /getTrackedQuestObjective\(state\.inventory, quest, \[\.\.\.state\.furnaces\.values\(\)\], village\)/, 'HUD navigation follows the tracked quest objective');
assert.match(source, /objective\.next\}\$\{navigation\}/, 'HUD shows the current step with direction and distance');
assert.match(source, /ensureVillageMineOre\(\)\) state\.saveDirty = true/, 'world loading persists old-save quest ore recovery');
assert.match(source, /restoreVillageConstructionPreview\(\);/, 'world loading restores the saved rebuild construction preview');
assert.match(source, /worldChanges\.mine\.oreRecovered = true/, 'a real pickup event prevents repeated ore recovery');
const pickupSection = source.slice(source.indexOf('function collectItemDrop'), source.indexOf('function updateItemDrops'));
function runIronPickup({ count = 1, leftover = 0, mode = 'survival', phase = 'mining', now = 10000, lastNotice = -Infinity } = {}) {
  const events = [];
  const toasts = [];
  const pickupState = {
    mode,
    ironPickupNoticeAt: lastNotice,
    inventory: { addItem: () => leftover },
    world: { quest: { quests: { repair_village_mine: { phase } } } },
  };
  const collect = new Function('state', 'VILLAGE_QUEST', 'notifyVillageQuestEvent', 'toast', 'performance', `${pickupSection}; return collectItemDrop;`)(
    pickupState,
    { id: 'repair_village_mine' },
    (event) => events.push(event),
    (message, type) => toasts.push([message, type]),
    { now: () => now },
  );
  return { leftover: collect({ id: 'iron_ore', count, durability: 0 }), events, toasts, noticeAt: pickupState.ironPickupNoticeAt };
}
assert.deepEqual(runIronPickup(), { leftover: 0, events: ['iron_ore_picked_up'], toasts: [], noticeAt: -Infinity }, 'the first successful iron pickup advances the quest');
assert.deepEqual(runIronPickup({ count: 3, leftover: 1 }).events, ['iron_ore_picked_up'], 'a partial stack pickup still counts as receiving iron');
assert.deepEqual(runIronPickup({ leftover: 1 }), { leftover: 1, events: [], toasts: [['铁矿在地上，腾出一格再拾取', 'error']], noticeAt: 10000 }, 'a full inventory preserves the drop and explains how to retrieve it');
assert.deepEqual(runIronPickup({ leftover: 1, now: 11000, lastNotice: 10000 }).toasts, [], 'repeated full-inventory notices are throttled');
assert.deepEqual(runIronPickup({ leftover: 1, phase: 'smelting' }).toasts, [], 'non-mining phases do not show the iron pickup hint');
assert.deepEqual(runIronPickup({ mode: 'creative' }).events, [], 'creative pickups do not advance survival quests');

assert.match(source, /spawnItemDrop\(stack\.id, stack\.count, x, y, z, stack\.durability, false, stack\.enchantments\)/, 'save loading must disable runtime drop merging and preserve enchantments');
assert.match(source, /exploration: state\.exploration/, 'exploration map records are included in world saves');
assert.match(source, /state\.exploration = restoreExplorationState\(save\?\.exploration\)/, 'exploration map records restore from world saves');
assert.match(source, /getRuinChestId\(x, y, z\)[\s\S]*?claimedRuins\.includes\(ruinId\)[\s\S]*?ruin_blade/, 'ruin chests receive unique loot only before the independent ruin claim is recorded');
assert.match(source, /function applyEnchant\(id\) \{\s*const stack = state\.inventory\.heldStack\(\);/, 'enchanting mutates the actual held stack instead of the shared item definition');
assert.doesNotMatch(source, /\[BLOCK\.IRON_ORE\]: 5/, 'iron ore no longer grants repeatable mining experience');
assert.match(source, /smelted === 'iron_ingot'\) \{\s*grantPlayerXp\(5\)/, 'iron experience is granted when a furnace produces an ingot');
assert.match(source, /stack\?\.id === 'enchanted_book'[\s\S]*?openAnvilEnchant\(\)/, 'anvils open manual target selection for enchanted books');
assert.doesNotMatch(source, /\.find\(\(item\) => item && item !== stack && getEnchantBookUpgrade/, 'anvils no longer choose the first compatible equipment automatically');
assert.match(source, /BLOCK\.ENCHANTING_TABLE\) openEnchant\(\)/, 'enchanting tables open the enchantment interface');
assert.match(source, /getEnchantLevel\(held, 'efficiency'\)/, 'efficiency enchants affect mining speed');
assert.match(source, /inventory\.damageStack\(stack\)/, 'tool durability uses the unbreaking-aware damage path');
assert.match(source, /addPlayerXp\(state\.survival, amount\)/, 'player experience is persisted through survival state');
assert.match(source, /const events = tickSurvival\(state\.survival, delta, \{ moving: player\.moving, headUnderwater: false \}\);\s*if \(events\.includes\('drown'\)\)[\s\S]*?if \(state\.survival\.dead\) killPlayer/, 'starvation while riding a boat opens the normal death screen');
assert.match(source, /function reelFishingRod\(\) \{\s*if \(state\.inventory\.heldItem\(\)\?\.tool !== 'fishing_rod'\)/, 'fishing cannot reel or damage a different held tool');
assert.match(source, /addItem\(cursor\.id, cursor\.count, cursor\.durability, cursor\.enchantments\)/, 'returning a cursor stack preserves enchantments');
assert.match(source, /state\.fishing\.active\) \{\s*reelFishingRod\(\);/, 'left-click reels an active fishing line');
assert.match(source, /tool === 'fishing_rod'\) castOrReelFishing\(\)/, 'right-click casts or reels the fishing rod');
assert.match(source, /addItem\('raw_fish', 1\)/, 'a successful fishing reel adds raw fish');
assert.match(source, /target\.id === BLOCK\.FARMLAND && \['potato', 'wheat_seeds'\]\.includes[\s\S]*?interactBlock\(\)/, 'empty farmland prioritizes planting over eating potatoes');
assert.match(source, /function usePotato[\s\S]*?plantPotato/, 'potatoes can be planted on empty farmland');
assert.match(source, /cropId === BLOCK\.POTATO[\s\S]*?spawnItemDrop\('potato'/, 'potato crops harvest potato items');
assert.match(source, /boats: boatManager\.serialize\(\)/, 'boat state is included in world saves');
assert.match(source, /boatManager\.restore\(save\?\.boats\)/, 'boat state is restored from world saves');
assert.match(source, /state\.ridingBoat\) \{\s*if \(!boatManager\.entities\.includes\(state\.ridingBoat\)\)/, 'riding boats are validated before controlling the player');
assert.match(source, /cows: cowManager\.serialize\(\)/, 'cow state is included in world saves');
assert.match(source, /cowManager\.restore\(save\?\.cows\)/, 'cow state is restored from world saves');
assert.match(source, /function feedCow[\s\S]*?wheat/, 'cows are bred with renewable wheat');
assert.match(source, /chickens: chickenManager\.serialize\(\)/, 'chicken state is included in world saves');
assert.match(source, /chickenManager\.restore\(save\?\.chickens\)/, 'chicken state is restored from world saves');
assert.match(source, /function feedChicken[\s\S]*?wheat_seeds/, 'chickens are bred with renewable wheat seeds');
assert.match(source, /delay: drop\.delay/, 'save serialization includes pickup delay');
assert.match(source, /grounded: drop\.grounded/, 'save serialization includes grounded state');
assert.match(source, /drop\.delay = clamp\(Number\(data\.delay\)/, 'save loading restores pickup delay');
assert.match(source, /drop\.grounded = data\.grounded === true/, 'save loading restores grounded state');
assert.doesNotMatch(source, /save\.drops\.slice\(/, 'save loading must not truncate drops');

assert.match(source, /revision: state\.saveRevision \+ 1/, 'serialized saves include an optimistic revision');
assert.match(source, /baseRevision: state\.saveRevision/, 'serialized saves include their base revision');
assert.match(source, /error instanceof WorldSaveConflictError/, 'save failures distinguish conflicts');
assert.match(source, /error instanceof WorldSaveDeletedError/, 'save failures distinguish deleted worlds');
assert.ok((source.match(/state\.saveRevision = (?:save|snapshot)\.revision;/g) || []).length >= 3, 'regular, new-world, and import saves all advance the local revision');
assert.match(source, /await saveWorld\(localStorage/, 'regular saves wait for the cross-tab lock');
assert.match(source, /state\.saveQueue = state\.saveQueue\.then/, 'local saves serialize their revision updates');
assert.match(source, /当前进度已保留，可从暂停菜单导出副本/, 'conflicts explain how to preserve current progress');

assert.match(source, /function requestPointerLock\(retry = false\)/, 'pointer locking supports explicit retry requests');
assert.match(source, /state\.pointerLockFailed && !retry/, 'failed pointer locks only block automatic retries');
assert.match(source, /function setPointerLockFailed\(failed\)/, 'pointer-lock failures update both state and retry visibility');
assert.match(source, /pointer-lock-retry-btn['"]\)\.addEventListener\('click', \(\) => requestPointerLock\(true\)\)/, 'the dedicated retry button requests pointer locking');
const canvasMouseHandler = source.slice(source.indexOf("renderer.domElement.addEventListener('mousedown'"), source.indexOf("document.addEventListener('mouseup'"));
assert.doesNotMatch(canvasMouseHandler, /requestPointerLock/, 'canvas clicks never request pointer locking');
assert.match(canvasMouseHandler, /if \(event\.button === 0\)[\s\S]*?state\.mining = true/, 'unlocked canvas clicks can still mine');
assert.match(canvasMouseHandler, /state\.target\?\.type === 'monster' \|\| state\.target\?\.type === 'animal'/, 'melee clicks target both monsters and animals');
assert.match(canvasMouseHandler, /if \(!interactBlock\(\)\) placeBlock\(\)/, 'unlocked canvas clicks can still interact and place');
const canvasMouseCallback = canvasMouseHandler.match(/addEventListener\('mousedown', (\(event\) => \{[\s\S]*?\n  \})\);/)?.[1];
assert.ok(canvasMouseCallback, 'the canvas mouse handler can be isolated for behavioral testing');
const inputState = { gameStarted: true, paused: false, modal: null, survival: { dead: false }, shieldBlocking: false, fishing: { active: false }, ridingBoat: null, inventory: { heldItem: () => null, offhand: null }, mining: false, mineProgress: 0, mineTargetKey: '', target: null };
const inputCalls = [];
const handleCanvasMouseDown = new Function('state', 'requestPointerLock', 'interactBlock', 'placeBlock', 'pickBlock', 'attackMonster', 'useSelectedFood', 'startBowCharge', 'openMap', 'activeShieldStack', 'BLOCKS', 'toast', `return ${canvasMouseCallback};`)(
  inputState,
  () => inputCalls.push('lock'),
  () => { inputCalls.push('interact'); return false; },
  () => inputCalls.push('place'),
  () => inputCalls.push('pick'),
  () => { inputCalls.push('attack'); return true; },
  () => { inputCalls.push('eat'); return true; },
  () => false,
  () => inputCalls.push('map'),
  () => null,
  {},
  () => inputCalls.push('toast'),
);
handleCanvasMouseDown({ button: 0, preventDefault() {} });
assert.equal(inputState.mining, true, 'left clicks begin mining without pointer lock');
handleCanvasMouseDown({ button: 2, preventDefault() {} });
assert.deepEqual(inputCalls, ['interact', 'place'], 'right clicks interact and place without requesting a lock');
inputCalls.length = 0;
inputState.inventory.offhand = { id: 'shield', durability: 336 };
handleCanvasMouseDown({ button: 2, preventDefault() {} });
assert.deepEqual(inputCalls, ['interact', 'place'], 'an offhand shield never steals right-click placement or interaction');
assert.equal(inputState.shieldBlocking, false, 'an offhand shield does not raise from a normal right click');
inputState.inventory.heldItem = () => ({ id: 'shield', durability: 336 });
inputCalls.length = 0;
handleCanvasMouseDown({ button: 2, preventDefault() {} });
assert.equal(inputState.shieldBlocking, true, 'a main-hand shield raises on right click');
assert.deepEqual(inputCalls, [], 'raising a main-hand shield does not place a block');
inputState.shieldBlocking = false;
inputState.inventory.heldItem = () => ({ id: 'map', count: 1 });
inputCalls.length = 0;
handleCanvasMouseDown({ button: 2, preventDefault() {} });
assert.deepEqual(inputCalls, ['map'], 'right-clicking a held map opens the exploration map');
inputCalls.length = 0;
handleCanvasMouseDown({ button: 1, preventDefault() {} });
assert.deepEqual(inputCalls, ['pick'], 'middle clicks pick blocks without requesting a lock');
const createWorldSection = source.slice(source.indexOf('function createWorld('), source.indexOf('function isCurrentWorldSession'));
assert.match(createWorldSection, /setPointerLockFailed\(false\)/, 'entering a new world clears the previous pointer-lock failure');
assert.match(source, /document\.pointerLockElement === renderer\.domElement\) \{\s*pointerLockAcquiredAt = performance\.now\(\);\s*setPointerLockFailed\(false\);/, 'successful locking hides the retry button and suppresses initial movement spikes');
const pointerFunctions = source.slice(source.indexOf('function setPointerLockFailed'), source.indexOf('function showPause'))
  + source.slice(source.indexOf('function resumeGame'), source.indexOf('function finishBackToMenu'));
const retryState = { gameStarted: true, paused: true, modal: null, pointerLockFailed: true };
const retryClasses = { hidden: true, toggle(_name, hidden) { this.hidden = hidden; } };
const retryUi = {
  pause: { classList: { add() {} } },
  pointerLockRetry: { classList: retryClasses },
};
let automaticLockCalls = 0;
const pointerControls = new Function('state', 'ui', 'renderer', 'toast', `${pointerFunctions}; return { setPointerLockFailed, requestPointerLock, resumeGame };`)(
  retryState,
  retryUi,
  { domElement: { requestPointerLock() { automaticLockCalls++; return Promise.resolve(); } } },
  () => {},
);
retryClasses.hidden = true;
pointerControls.resumeGame();
assert.equal(retryClasses.hidden, false, 'resuming restores the retry button after a previous lock failure');
assert.equal(automaticLockCalls, 0, 'resuming does not bypass the automatic retry guard');
pointerControls.requestPointerLock(true);
assert.equal(automaticLockCalls, 1, 'the restored button flow can explicitly request locking again');
assert.equal(retryClasses.hidden, true, 'explicit retry hides the button while requesting the lock');
assert.match(source, /furnace\.inputId = typeof data\?\.inputId === 'string' \? data\.inputId : furnace\.slots\[0\]\?\.id \|\| null/, 'furnace save restore preserves or infers the current input identity');
assert.match(source, /if \(!state\.paused && !state\.modal && !state\.survival\.dead\) \{[\s\S]*?state\.furnaces\.forEach\(\(furnace\) => \{\s*const smelted = tickFurnaceWithRefresh\(furnace, delta\);/, 'paused, modal and death frames skip furnace updates entirely');

const dropFunctions = source.slice(source.indexOf('function hasClearVoxelPath'), source.indexOf('function updateParticles'));
const dropUpdateSection = source.slice(source.indexOf('function updateItemDrops'), source.indexOf('function updateParticles'));
assert.ok((dropUpdateSection.match(/hasClearVoxelPath\(pickupTarget, drop\.mesh\.position\)/g) || []).length >= 2, 'attraction and pickup each check the solid-block path');
function createDropScenario(raycastResult, loaded = true) {
  const drop = {
    id: 'stone', count: 3, durability: null, age: 2, delay: 0, grounded: true, mergeOnGround: false,
    velocity: new THREE.Vector3(),
    mesh: { position: new THREE.Vector3(1.4, 1.9, 0.5), isMesh: false, material: {} },
  };
  const drops = [drop];
  let pickedUp = 0;
  let raycastCalls = 0;
  const dropState = {
    paused: false,
    survival: { dead: false },
    world: {
      isChunkLoaded: () => loaded,
      raycast(from, direction, maxDistance, solidOnly) {
        raycastCalls++;
        assert.equal(solidOnly, true, 'drop path checks only stop at solid blocks');
        assert.ok(Math.abs(direction.length() - 1) < 1e-6, 'drop path directions are normalized');
        assert.ok(maxDistance > 0 && Number.isFinite(maxDistance), 'drop path checks have a finite range');
        return typeof raycastResult === 'function' ? raycastResult(raycastCalls) : raycastResult;
      },
    },
    inventory: { addItem(_id, count) { pickedUp += count; return 0; } },
  };
  const controls = new Function('state', 'world', 'player', 'itemDrops', 'THREE', 'dropPathDirection', 'dropCollides', 'removeItemDrop', 'mergeItemDrop', 'ITEMS', 'playSound', 'refreshHotbar', `${dropFunctions}; return { updateItemDrops, hasClearVoxelPath };`)(
    dropState,
    dropState.world,
    { position: new THREE.Vector3(0.5, 1, 0.5) },
    drops,
    THREE,
    new THREE.Vector3(),
    () => false,
    (index) => drops.splice(index, 1),
    () => null,
    {},
    () => {},
    () => {},
  );
  return { drop, drops, controls, get pickedUp() { return pickedUp; }, get raycastCalls() { return raycastCalls; } };
}

const wallScenario = createDropScenario({ type: 'block', x: 1, y: 1, z: 0, id: 3 });
for (let frame = 0; frame < 10; frame++) wallScenario.controls.updateItemDrops(0.05);
assert.equal(wallScenario.drop.mesh.position.x, 1.4, 'a solid wall prevents magnetic attraction');
assert.equal(wallScenario.pickedUp, 0, 'a solid wall prevents pickup');
assert.ok(wallScenario.raycastCalls > 0);

const closingWallScenario = createDropScenario((call) => call % 2 === 1 ? null : { type: 'block', x: 1, y: 1, z: 0, id: 3 });
closingWallScenario.controls.updateItemDrops(0.05);
assert.ok(closingWallScenario.drop.mesh.position.x < 1.4, 'attraction can move when the initial path is clear');
assert.equal(closingWallScenario.pickedUp, 0, 'a newly blocked post-attraction path still prevents pickup');
assert.equal(closingWallScenario.raycastCalls, 2, 'pickup rechecks the path after attraction');

const clearScenario = createDropScenario(null);
for (let frame = 0; frame < 30 && clearScenario.drops.length; frame++) clearScenario.controls.updateItemDrops(0.05);
assert.equal(clearScenario.pickedUp, 3, 'clear paths still allow normal attraction and pickup');
assert.equal(clearScenario.drops.length, 0, 'picked-up drops are removed normally');
const unloadedScenario = createDropScenario(null, false);
const unloadedPosition = unloadedScenario.drop.mesh.position.clone();
const unloadedVelocity = unloadedScenario.drop.velocity.clone();
for (let frame = 0; frame < 20; frame++) unloadedScenario.controls.updateItemDrops(0.05);
assert.equal(unloadedScenario.drop.age, 2, 'unloaded chunks pause drop aging');
assert.ok(unloadedScenario.drop.mesh.position.equals(unloadedPosition), 'unloaded chunks pause drop gravity and movement');
assert.ok(unloadedScenario.drop.velocity.equals(unloadedVelocity), 'unloaded chunks preserve drop velocity for later settling');
assert.equal(unloadedScenario.pickedUp, 0, 'unloaded drops cannot be picked up from afar');
const callsBeforeCoincidentPath = clearScenario.raycastCalls;
assert.equal(clearScenario.controls.hasClearVoxelPath(clearScenario.drop.mesh.position, clearScenario.drop.mesh.position), true, 'coincident endpoints have a clear path');
assert.equal(clearScenario.raycastCalls, callsBeforeCoincidentPath, 'coincident endpoints do not need a raycast');

assert.match(source, /spawnItemDrop\(stack\.id, 1, 0, 0, 0, stack\.durability, false, stack\.enchantments\)/, 'Q drops do not merge at the spawn helper origin and preserve enchantments');
assert.match(source, /drop\.mesh\.position\.copy\(position\)/, 'Q drops move to their calculated throw position before merging');
assert.match(source, /if \(drop\.mergeOnGround\)/, 'Q drops merge only after landing');
assert.match(source, /drop\.age, drop, \(from, to\) => hasClearVoxelPath\(from, to\), drop\.enchantments\);/, 'landing merges exclude the current drop, check voxel line of sight, and preserve enchantments');
assert.ok((source.match(/mergeItemDrop\([^\n]*hasClearVoxelPath/g) || []).length >= 2, 'spawn and landing merges share the voxel occlusion check');

assert.match(source, /state\.temporaryWorld && silent/, 'temporary worlds skip noisy automatic save retries');
assert.match(source, /if \(state\.temporaryWorld\) return requestTemporaryExit\(\)/, 'temporary worlds require explicit exit confirmation');
assert.match(source, /temporary-export-btn[\s\S]*?await exportWhileSaving\(\)/, 'temporary exit offers queued export before leaving');
assert.match(source, /temporary-continue-btn/, 'temporary exit offers continued play');
assert.match(source, /temporary-discard-btn/, 'temporary exit offers explicit discard');
assert.match(source, /无法保存到本地，已进入临时游玩/, 'new-world storage failures explain temporary play');
assert.match(source, /导入的世界已临时打开/, 'import storage failures explain temporary play');

const saveSection = source.slice(source.indexOf('function saveLocal'), source.indexOf('function exportSave'));
assert.doesNotMatch(saveSection, /ui\.pause\.classList\.add\('hidden'\)/, 'saving never hides the pause menu');
assert.match(saveSection, /setSaveBusy\(true\)/, 'saving disables save-related controls');
assert.match(saveSection, /setSaveBusy\(false\)/, 'save completion restores save-related controls');
assert.match(saveSection, /if \(state\.paused\) showSaveConflict\(deleted\)/, 'paused save conflicts open an explicit recovery dialog');
assert.match(source, /save-conflict-export-btn[\s\S]*?await exportWhileSaving\(\)/, 'save conflicts offer a queued export copy');
assert.match(source, /save-conflict-discard-btn[\s\S]*?finishBackToMenu\(\)/, 'save conflicts offer explicit discard and exit');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
assert.match(html, /id="save-conflict-screen"/, 'save conflict dialog exists');
assert.match(html, /id="save-conflict-continue-btn"/, 'save conflict dialog can return to pause');
assert.match(source, /state\.lastSaveError = conflict \|\| deleted \? null : error\.message/, 'ordinary save failures retain an actionable error');
const backToMenuSection = source.slice(source.indexOf('async function backToMenu'), source.indexOf('async function exportWhileSaving'));
assert.match(backToMenuSection, /if \(!await saveLocal\(true\)\)[\s\S]*?if \(state\.lastSaveError\) showSaveFailure\(\)/, 'failed menu-exit saves open the ordinary save-failure dialog');
assert.match(source, /function showSaveFailure\(\)/, 'ordinary save failures have an explicit recovery dialog');
assert.match(source, /async function retrySaveAndExit\(\)[\s\S]*?await saveLocal\(true\)[\s\S]*?finishBackToMenu\(\)/, 'save failures offer retry-and-exit');
assert.match(source, /save-failure-retry-btn['"]\)\.addEventListener\('click', retrySaveAndExit\)/, 'the retry button reuses the shared retry-and-exit flow');
const f5Handler = source.slice(source.indexOf("if (event.code === 'F5')"), source.indexOf("if (event.code === 'Escape')"));
assert.match(f5Handler, /state\.modal === 'save-failure'[\s\S]*?retrySaveAndExit\(\)/, 'F5 in the save-failure dialog reuses retry-and-exit');
const f5FailureBranch = f5Handler.slice(f5Handler.indexOf("if (state.modal === 'save-failure')"), f5Handler.indexOf('saveLocal(false)'));
assert.doesNotMatch(f5FailureBranch, /saveLocal\(false\)/, 'F5 in the save-failure dialog does not bypass the retry flow');
assert.match(source, /save-failure-export-btn[\s\S]*?await exportWhileSaving\(\)/, 'save failures offer an export copy');
assert.match(source, /save-failure-discard-btn[\s\S]*?finishBackToMenu\(\)/, 'save failures offer explicit discard and exit');
assert.match(html, /id="save-failure-screen"/, 'ordinary save-failure dialog exists');
assert.match(html, /id="save-failure-retry-btn"/, 'ordinary save-failure dialog can retry');
assert.match(html, /id="save-failure-export-btn"/, 'ordinary save-failure dialog can export');
assert.match(html, /id="save-failure-discard-btn"/, 'ordinary save-failure dialog can discard');
assert.match(html, /id="pointer-lock-retry-btn" class="hidden"/, 'an initially hidden dedicated pointer-lock retry button exists');

assert.match(source, /state\.worldSession\+\+/, 'each world creation starts a new session');
assert.match(source, /state\.worldSession === session && state\.world === world/, 'async world results verify both session and world identity');
assert.match(source, /newWorldMode: 'survival'/, 'new-world options have a mode independent of the active world');
const newWorldHandler = source.slice(source.indexOf("$('#new-world-btn')"), source.indexOf("$('#random-seed-btn')"));
assert.match(newWorldHandler, /createWorld\(seed, state\.newWorldMode\)/, 'new worlds use the independently selected menu mode');
const modeHandler = source.slice(source.indexOf("  $$('.mode-switch button').forEach((button) => button.addEventListener"), source.indexOf('  ui.worldList.addEventListener'));
assert.match(modeHandler, /if \(state\.worldSwitchPending\) return/, 'mode selection rejects changes while a world is loading');
assert.match(modeHandler, /state\.newWorldMode = button\.dataset\.mode/, 'mode buttons update only the next-world option');
assert.doesNotMatch(modeHandler, /state\.mode\s*=/, 'mode buttons never rewrite the active world mode');
const switchBusy = source.slice(source.indexOf('function setWorldSwitchBusy'), source.indexOf('function setSaveBusy'));
assert.match(switchBusy, /\$\$\('\.mode-switch button'\)[\s\S]*?button\.disabled = busy/, 'world loading disables mode buttons');
assert.match(newWorldHandler, /if \(state\.worldSwitchPending\) return/, 'new-world entry rejects concurrent switches');
assert.match(newWorldHandler, /setWorldSwitchBusy\(true\)/, 'new-world creation disables world-switch entries');
assert.match(newWorldHandler, /await createWorldSlot\(localStorage, save\)[\s\S]*?if \(!isCurrentWorldSession\(session, world\)\) return;[\s\S]*?state\.activeWorldId = worldId/, 'stale creation results cannot rebind the active world');
const importHandler = source.slice(source.indexOf('function readSaveFile'), source.indexOf('function loadWorldById'));
assert.match(importHandler, /if \(state\.worldSwitchPending\)/, 'imports reject concurrent switches');
assert.match(importHandler, /await createWorldSlot\(localStorage, snapshot\)[\s\S]*?if \(!isCurrentWorldSession\(session, world\)\) return;[\s\S]*?state\.activeWorldId = worldId/, 'stale import results cannot rebind the active world');
assert.match(source, /function loadWorldById\(id\) \{\s*if \(state\.worldSwitchPending\) return;/, 'loading another world is blocked during creation');
const spillHandler = source.slice(source.indexOf('function spillItemStack'), source.indexOf('function clearItemDrops'));
assert.match(spillHandler, /const existingDrops = new Set\(itemDrops\)/, 'spills track pre-existing drop stacks');
assert.match(spillHandler, /spawnItemDrop\(stack\.id, stack\.count, x, y, z, stack\.durability, true, stack\.enchantments\)/, 'spills use the same finite-radius drop merging path and preserve enchantments');
assert.match(spillHandler, /if \(existingDrops\.has\(drop\)\) continue;[\s\S]*?drop\.mesh\.position\.set/, 'merged old stacks are never repositioned by spills');
assert.doesNotMatch(source, /ITEM_DROP_COMPACT_THRESHOLD/, 'drop merging no longer has a threshold-based remote compaction mode');
assert.doesNotMatch(source, /mergeItemDrop\([^\n]*itemDrops\.length/, 'mining and Q landing merges never enable distance-free compaction');

assert.match(source, /renderVillageQuest\(\)/, 'opening a villager renders the active village quest');
assert.match(source, /data-quest="accept"/, 'the first quest can be accepted from the trade dialog');
assert.match(source, /data-quest="complete"/, 'material quests can be delivered from the trade dialog');
assert.match(source, /data-quest="choose-blacksmith"/, 'the player can choose the blacksmith rebuild');
assert.match(source, /data-quest="choose-warehouse"/, 'the player can choose the warehouse rebuild');
assert.match(source, /prepareVillageMine\(village\)/, 'accepting the commission marks a real mine entrance');
assert.match(source, /repairVillageMine\(questVillage\)/, 'delivering materials repairs the marked mine');
const craftSection = source.slice(source.indexOf('function takeCraftOutput'), source.indexOf('function fillSelectedRecipe'));
const craftInventory = new Inventory();
craftInventory.slots.fill(null);
const craftState = { craftSize: 2, craftSlots: Array(4).fill(null), inventory: craftInventory, saveDirty: false };
const craftToasts = [];
const takeCraftOutput = new Function('state', 'ITEMS', 'matchRecipe', 'recipeRequirements', 'consumeRecipeItems', 'isRecipeUnlocked', 'toast', 'playSound', 'renderInventory', 'refreshHotbar', `${craftSection}; return takeCraftOutput;`)(
  craftState, ITEMS, matchRecipe, recipeRequirements, consumeRecipeItems, () => true,
  (message) => craftToasts.push(message), () => {}, () => {}, () => {},
);
craftState.craftSlots[0] = { id: 'log', count: 64, durability: null };
craftState.craftSlots[3] = { id: 'diamond', count: 3, durability: null };
takeCraftOutput();
assert.equal(craftState.inventory.cursor, null, 'an unrelated ingredient prevents output creation');
assert.deepEqual(craftState.craftSlots[3], { id: 'diamond', count: 3, durability: null }, 'rejected crafting preserves unrelated materials');
craftState.craftSlots[3] = null;
takeCraftOutput();
assert.deepEqual(craftState.inventory.cursor, { id: 'planks', count: 4, durability: null });
assert.equal(craftState.craftSlots[0].count, 63, 'crafting consumes only the required ingredient count');
craftState.craftSlots = [{ id: 'planks', count: 8, durability: null }, null, { id: 'planks', count: 8, durability: null }, null];
craftState.inventory.cursor = null;
takeCraftOutput(true);
assert.equal(craftState.inventory.cursor, null, 'shift crafting deposits directly into the inventory');
assert.equal(craftState.inventory.countItem('stick'), 32, 'shift crafting performs every complete recipe');
assert.equal((craftState.craftSlots[0]?.count || 0) + (craftState.craftSlots[2]?.count || 0), 0, 'shift crafting conserves all remaining ingredients');
craftInventory.slots.fill(null);
craftState.craftSlots = [{ id: 'planks', count: 2, durability: null }, { id: 'planks', count: 1, durability: null }, { id: 'planks', count: 2, durability: null }, { id: 'planks', count: 1, durability: null }];
takeCraftOutput(true);
assert.equal(craftInventory.countItem('crafting_table'), 1, 'the 2,1 / 2,1 plank layout crafts exactly one workbench');
assert.equal(craftState.craftSlots.reduce((sum, stack) => sum + (stack?.count || 0), 0), 2, 'the incomplete second layout leaves exactly two planks in the crafting grid');
assert.deepEqual(craftState.craftSlots.map((stack) => stack?.count || 0), [1, 0, 1, 0], 'shift crafting stops as soon as the current recipe disappears');
craftInventory.slots.fill(null);
craftInventory.slots.fill({ id: 'stone', count: 64, durability: null });
craftState.craftSlots = Array.from({ length: 4 }, () => ({ id: 'planks', count: 1, durability: null }));
takeCraftOutput(true);
assert.equal(craftInventory.countItem('crafting_table'), 0, 'a full inventory receives no output');
assert.deepEqual(craftState.craftSlots.map((stack) => stack.count), [1, 1, 1, 1], 'a full inventory never deducts crafting materials');
craftState.craftSize = 3;
craftState.craftSlots = Array(9).fill(null);
craftState.craftSlots[0] = { id: 'wheat', count: 3, durability: null };
craftState.craftSlots[1] = { id: 'sugar', count: 2, durability: null };
craftState.inventory.cursor = null;
takeCraftOutput();
assert.deepEqual(craftState.inventory.cursor, { id: 'cookie', count: 8, durability: null }, 'stacked shapeless ingredients produce the full cookie output');
assert.deepEqual(craftState.craftSlots, Array(9).fill(null), 'crafting consumes all three wheat and both sugar from stacked slots');
assert.match(source, /completeVillageQuest\(state\.inventory, questState, state\.day\)/, 'delivery consumes the exact quest materials and records the current day');
assert.match(source, /mine\?\.conflict[\s\S]*?材料未扣除/, 'mine construction conflicts preserve blocks and materials');
assert.match(source, /advanceVillageQuest\(questState, state\.day, event\)/, 'quest progression only runs from explicit gameplay events');
assert.match(source, /function collectItemDrop[\s\S]*?notifyVillageQuestEvent\('iron_ore_picked_up'\)/, 'actual iron pickup emits the quest event');
assert.doesNotMatch(source, /notifyVillageQuestEvent\('iron_ore_mined'\)/, 'harvesting alone never advances the iron objective');
assert.match(source, /smelted === 'iron_ingot'\) \{\s*grantPlayerXp\(5\);\s*notifyVillageQuestEvent\('iron_ingot_smelted'\);/, 'completed iron smelting grants experience and emits the furnace event');
assert.doesNotMatch(source, /updateVillageQuestProgress\(\)/, 'periodic inventory polling cannot skip quest phases');
assert.match(source, /data-quest="use-existing-iron"/, 'the quest offers an explicit existing-ingot route');
assert.match(source, /useExistingIronIngot\(state\.inventory, questState, state\.day\)/, 'the existing-ingot button completes the quest explicitly');
assert.match(source, /entry\.phase === 'mining'[\s\S]*?矿道已经打通[\s\S]*?entry\.phase === 'smelting'[\s\S]*?炼出第一块铁锭/, 'the quest dialog distinguishes mining from smelting');
assert.match(source, /getVillageMineEntrance\(entry\.worldChanges\.mine\)/, 'HUD navigation targets the real mine entrance instead of the underground center');
assert.match(source, /getTrackedQuestObjective\(state\.inventory, quest/, 'mine navigation uses the shared tracked objective');
assert.match(source, /objective\.next\}\$\{navigation\}/, 'the sealed-mine phase keeps direction and distance beside the current step');
assert.match(source, /key === 'public:warehouse' && !forceStorage[\s\S]*?openWarehouseOrderBoard\(\)/, 'right-clicking the warehouse central chest opens the order board before storage');
assert.match(source, /仓库订单牌[\s\S]*?还差 \$\{order\.cost - emeralds\} 颗绿宝石/, 'the order board shows remaining emerald costs');
assert.match(source, /data-open-public-warehouse[\s\S]*?openChest\(facility\.x, facility\.y, facility\.z, true\)/, 'the order board still provides access to public storage');
assert.match(source, /prepareVillageFacility\(questVillage, choice\)/, 'choosing a rebuild reserves and previews a real facility site');
assert.match(source, /repairVillageFacility\(questVillage\)/, 'rebuild delivery constructs the selected facility');
assert.match(source, /facility\?\.conflict[\s\S]*?材料未扣除/, 'facility conflicts preserve player buildings and materials');
assert.match(source, /function isRecipeUnlocked\(recipe\)[\s\S]*?facility\?\.type === recipe\.unlock/, 'blacksmith facilities gate equipment recipes');
assert.match(source, /BLOCK\.ANVIL[\s\S]*?upgrade|state\.target\.id === BLOCK\.ANVIL[\s\S]*?iron_ingot/, 'anvils convert stone tools using iron ingots');
const interactSection = source.slice(source.indexOf('function interactBlock'), source.indexOf('function pickBlock'));
const anvilState = {
  gameStarted: true,
  paused: false,
  modal: null,
  anvil: null,
  target: { type: 'block', id: 30 },
  survival: { xp: 50 },
  inventory: {
    slots: [{ id: 'stone_hoe', count: 1, durability: ITEMS.stone_hoe.durability, enchantments: { unbreaking: 1 } }, { id: 'iron_ingot', count: 1, durability: null }],
    selected: 0,
    offhand: null,
    armor: [null, null, null, null],
    heldItem() { const stack = this.slots[this.selected]; return stack ? { ...ITEMS[stack.id], ...stack } : null; },
    countItem(id) { return this.slots.filter((stack) => stack?.id === id).reduce((sum, stack) => sum + stack.count, 0); },
    consumeSelected() {
      const stack = this.slots[this.selected];
      if (!stack) return false;
      stack.count--;
      if (stack.count <= 0) this.slots[this.selected] = null;
      return true;
    },
    removeItem(id, count) {
      for (const stack of this.slots) {
        if (stack?.id !== id) continue;
        const taken = Math.min(stack.count, count);
        stack.count -= taken;
        count -= taken;
        if (stack.count <= 0) this.slots[this.slots.indexOf(stack)] = null;
        if (!count) break;
      }
    },
  },
  saveDirty: false,
};
const anvilToasts = [];
let anvilOpens = 0;
const interactBlock = new Function('state', 'BLOCK', 'BLOCKS', 'ITEMS', 'enchantmentField', 'ENCHANTMENTS', 'getPlayerLevel', 'spendPlayerLevels', 'getEnchantBookUpgrade', 'applyEnchantBook', 'useHoe', 'usePotato', 'useWheatSeeds', 'useBoneMeal', 'searchTowerChest', 'interactSupplyLine', 'useBucket', 'openTrade', 'openInventory', 'openFurnace', 'openChest', 'keys', 'openHopper', 'openAnvilEnchant', 'sleepInBed', 'toast', 'playSound', 'refreshHotbar', `${interactSection}; return interactBlock;`)(
  anvilState,
  { ANVIL: 30 },
  { 30: { interactive: true } },
  ITEMS,
  enchantmentField,
  ENCHANTMENTS,
  () => 5,
  () => true,
  getEnchantBookUpgrade,
  applyEnchantBook,
  () => false,
  () => false,
  () => false,
  () => false,
  () => false,
  () => false,
  () => false,
  () => {},
  () => {},
  () => {},
  () => {},
  new Set(),
  () => {},
  () => { anvilOpens++; },
  () => {},
  (message) => anvilToasts.push(message),
  () => {},
  () => {},
);
assert.equal(interactBlock(), true);
assert.deepEqual(anvilState.inventory.slots[0], { id: 'iron_hoe', count: 1, durability: ITEMS.iron_hoe.durability, enchantments: { unbreaking: 1 } }, 'an anvil upgrades a stone hoe to a full-durability iron hoe and preserves enchantments');
assert.equal(anvilState.inventory.slots[1], null, 'the upgrade consumes exactly one iron ingot');
assert.equal(anvilState.saveDirty, true);
anvilState.inventory.slots[0] = { id: 'diamond_sword', count: 1, durability: 100 };
anvilState.inventory.slots[1] = { id: 'diamond', count: 1, durability: null };
interactBlock();
assert.equal(anvilState.inventory.slots[0].durability, 100 + Math.floor(ITEMS.diamond_sword.durability * 0.25), 'an anvil restores twenty-five percent durability with one diamond');
assert.equal(anvilState.inventory.slots[1], null, 'repair consumes exactly one diamond');
anvilState.inventory.slots[0] = { id: 'enchanted_book', count: 1, durability: null, enchantments: { unbreaking: 1 } };
anvilState.inventory.slots[1] = { id: 'iron_pickaxe', count: 1, durability: 100, enchantments: { efficiency: 1 } };
interactBlock();
assert.equal(anvilOpens, 1, 'using an enchanted book opens the target selector');
assert.equal(anvilState.inventory.slots[0].id, 'enchanted_book', 'opening the selector consumes nothing');
assert.equal(anvilState.inventory.slots[1].enchantments.unbreaking, undefined, 'opening the selector does not modify equipment');
const anvilLogicSection = source.slice(source.indexOf('function anvilEquipmentSlots'), source.indexOf('function activeTradeState'));
const manualAnvilState = {
  gameStarted: true, paused: false, modal: null, anvil: null, saveDirty: false,
  survival: { xp: 50 },
  inventory: {
    slots: [
      { id: 'enchanted_book', count: 1, durability: null, enchantments: { unbreaking: 1 } },
      { id: 'iron_pickaxe', count: 1, durability: 100, enchantments: { efficiency: 1 } },
      { id: 'diamond_pickaxe', count: 1, durability: 77, enchantments: { efficiency: 2 } },
    ],
    selected: 0, offhand: null, armor: [null, null, null, null],
    consumeSelected() { this.slots[this.selected].count--; if (this.slots[this.selected].count <= 0) this.slots[this.selected] = null; },
  },
};
const manualAnvilUi = {
  anvil: { classList: { add() {}, remove() {} } },
  anvilBook: { innerHTML: '' }, anvilTargets: { innerHTML: '' }, anvilPreview: { innerHTML: '' }, anvilConfirm: { disabled: true },
};
const manualAnvilToasts = [];
const manualAnvil = new Function('state', 'ITEMS', 'ENCHANTMENTS', 'canEnchantStack', 'getEnchantBookUpgrade', 'applyEnchantBook', 'getPlayerLevel', 'spendPlayerLevels', 'getItemIcon', 'clamp', 'ui', 'document', 'toast', 'playSound', 'refreshHotbar', 'closeModal', `${anvilLogicSection}; return { openAnvilEnchant, selectAnvilTarget, confirmAnvilEnchant };`)(
  manualAnvilState, ITEMS, ENCHANTMENTS, canEnchantStack, getEnchantBookUpgrade, applyEnchantBook,
  getPlayerLevel, spendPlayerLevels, (id) => id, (value, min, max) => Math.max(min, Math.min(max, value)), manualAnvilUi, { pointerLockElement: null },
  (message) => manualAnvilToasts.push(message), () => {}, () => {}, () => { manualAnvilState.modal = null; manualAnvilState.anvil = null; },
);
manualAnvil.openAnvilEnchant();
assert.equal(manualAnvilState.modal, 'anvil');
assert.equal(manualAnvilState.inventory.slots[0].id, 'enchanted_book', 'opening manual selection preserves the book');
assert.equal(manualAnvilState.inventory.slots[2].enchantments.unbreaking, undefined, 'opening manual selection preserves equipment');
manualAnvil.selectAnvilTarget('inventory', 2);
assert.deepEqual(manualAnvilState.anvil.target, { container: 'inventory', index: 2 }, 'the player explicitly selects the intended equipment');
manualAnvil.confirmAnvilEnchant();
assert.equal(manualAnvilState.inventory.slots[0], null, 'confirmation consumes exactly one book');
assert.equal(manualAnvilState.inventory.slots[2].durability, 77, 'enchanting preserves equipment durability');
assert.equal(manualAnvilState.inventory.slots[2].enchantments.unbreaking, 1, 'the selected equipment receives the book enchantment');
assert.equal(manualAnvilState.inventory.slots[2].enchantments.efficiency, 2, 'other enchantments remain on the selected equipment');
assert.equal(manualAnvilState.inventory.slots[1].enchantments.unbreaking, undefined, 'unselected equipment remains unchanged');
assert.equal(getPlayerLevel(manualAnvilState.survival.xp), 1, 'confirmation spends the previewed four levels');
manualAnvilState.survival.xp = 50;
manualAnvilState.inventory.slots[0] = { id: 'enchanted_book', count: 1, durability: null, enchantments: { unbreaking: 1 } };
manualAnvilState.inventory.slots[2].enchantments = { efficiency: 2 };
manualAnvil.openAnvilEnchant();
manualAnvil.selectAnvilTarget('inventory', 2);
manualAnvilState.modal = null;
manualAnvilState.anvil = null;
assert.equal(manualAnvilState.inventory.slots[0].id, 'enchanted_book', 'canceling selection preserves the book');
assert.equal(manualAnvilState.inventory.slots[2].enchantments.unbreaking, undefined, 'canceling selection preserves equipment');
assert.equal(getPlayerLevel(manualAnvilState.survival.xp), 5, 'canceling selection spends no levels');
manualAnvilState.survival.xp = 0;
manualAnvil.openAnvilEnchant();
manualAnvil.selectAnvilTarget('inventory', 2);
manualAnvil.confirmAnvilEnchant();
assert.equal(manualAnvilState.inventory.slots[0].id, 'enchanted_book', 'insufficient levels preserve the book');
assert.equal(manualAnvilState.inventory.slots[2].enchantments.unbreaking, undefined, 'insufficient levels preserve equipment');
manualAnvilState.survival.xp = 50;
manualAnvilState.inventory.slots[0].enchantments = { efficiency: 1 };
manualAnvil.openAnvilEnchant();
manualAnvilState.inventory.slots[2] = { id: 'iron_sword', count: 1, durability: 100 };
manualAnvilState.anvil.target = { container: 'inventory', index: 2 };
manualAnvilState.anvil.targetStack = manualAnvilState.inventory.slots[2];
manualAnvil.confirmAnvilEnchant();
assert.equal(manualAnvilState.inventory.slots[0].id, 'enchanted_book', 'an incompatible target consumes nothing');
manualAnvilState.inventory.slots[2] = { id: 'diamond_pickaxe', count: 1, durability: 77, enchantments: { efficiency: 1 } };
manualAnvilState.anvil.targetStack = manualAnvilState.inventory.slots[2];
manualAnvil.confirmAnvilEnchant();
assert.equal(manualAnvilState.inventory.slots[0].id, 'enchanted_book', 'an equal or higher enchant consumes nothing');
manualAnvilState.inventory.slots[2] = { id: 'diamond_pickaxe', count: 1, durability: 77 };
manualAnvil.confirmAnvilEnchant();
assert.equal(manualAnvilState.inventory.slots[0].id, 'enchanted_book', 'a replaced target is revalidated and consumes nothing');
const chestSection = source.slice(source.indexOf('function openChest'), source.indexOf('function activeTradeState'));
const ruinChestState = {
  gameStarted: true, paused: false, chests: new Map(), exploration: { claimedRuins: [] }, saveDirty: false,
  world: { getRuinChestId: () => '1,1' },
};
const ruinChestToasts = [];
const openRuinChest = new Function('state', 'ITEMS', 'chestKeyForBlock', 'toast', 'ui', 'renderInventory', 'document', `${chestSection}; return openChest;`)(
  ruinChestState, ITEMS, (x, y, z) => `${x},${y},${z}`, (message) => ruinChestToasts.push(message),
  { inventory: { classList: { add() {}, remove() {} } }, trade: { classList: { add() {} } } }, () => {}, { pointerLockElement: null },
);
const legacyRuinSlots = Array(27).fill(null);
legacyRuinSlots[0] = { id: 'dirt', count: 17, durability: null };
ruinChestState.chests.set('4,8,12', legacyRuinSlots);
openRuinChest(4, 8, 12);
assert.deepEqual(ruinChestState.chests.get('4,8,12')[0], { id: 'dirt', count: 17, durability: null }, 'legacy ruin chest inventory is never overwritten');
assert.equal(ruinChestState.chests.get('4,8,12')[1].id, 'ruin_blade', 'the first ruin chest opening merges the unique blade into an empty slot');
assert.deepEqual(ruinChestState.exploration.claimedRuins, ['1,1'], 'the ruin reward claim is recorded independently of the chest');
ruinChestState.chests.get('4,8,12').fill(null);
ruinChestState.chests.delete('4,8,12');
openRuinChest(4, 8, 12);
assert.ok(ruinChestState.chests.get('4,8,12').every((stack) => stack === null), 'replacing an emptied ruin chest cannot duplicate its reward');
assert.deepEqual(ruinChestState.exploration.claimedRuins, ['1,1'], 'replacement chests keep the original single claim');
assert.equal(anvilToasts[0], '石锄已改造成铁锄');
anvilState.inventory.slots[0] = { id: 'stone_hoe', count: 1, durability: 5 };
assert.equal(interactBlock(), true);
assert.deepEqual(anvilState.inventory.slots[0], { id: 'stone_hoe', count: 1, durability: 5 }, 'missing iron leaves the stone hoe unchanged');
assert.match(anvilToasts.at(-1), /石锄.*1 块铁锭/);
assert.match(source, /function chestKeyForBlock\(x, y, z\)/, 'chest keys are resolved through one shared helper');
assert.match(source, /else if \(target\.id === BLOCK\.CHEST\) \{\s*const key = chestKeyForBlock/, 'breaking a chest uses the same key resolution as opening it');
assert.match(source, /function openChest\(x, y, z, forceStorage = false\)[\s\S]*?const key = chestKeyForBlock/, 'opening a chest uses the shared key resolver and preserves explicit storage access');
assert.match(source, /public:warehouse/, 'rebuilt warehouse chests use shared public storage');
assert.match(source, /container === 'chest'[\s\S]*?transferSlot/, 'inventory clicks transfer items into chests');
assert.match(source, /function sleepInBed\(target\)[\s\S]*?state\.respawn = \{ x: target\.x \+ 0\.5/, 'using a bed records a respawn point');
assert.match(source, /const DAY_LENGTH_SECONDS = 1800;/, 'a full day lasts 30 real minutes');
assert.match(source, /state\.timeOfDay \+= delta \/ DAY_LENGTH_SECONDS;/, 'environment time uses the slower day length');
const bedSection = source.slice(source.indexOf('function isNightTime'), source.indexOf('function interactBlock'));
const bedCropUpdates = [];
const bedCaneUpdates = [];
const bedSaplingUpdates = [];
let bedCropGrowth = 30;
const bedState = {
  timeOfDay: 0.8, day: 3, respawn: null, saveDirty: false,
  world: {
    setDay(day) { this.day = day; },
    updateCrops(seconds) {
      bedCropUpdates.push(seconds);
      bedCropGrowth += seconds;
    },
    updateCane(seconds) { bedCaneUpdates.push(seconds); },
    updateSaplings(seconds) { bedSaplingUpdates.push(seconds); },
  },
};
const bedToasts = [];
const sleepInBed = new Function('state', 'toast', 'playSound', 'DAY_LENGTH_SECONDS', `${bedSection}; return sleepInBed;`)(
  bedState,
  (message) => bedToasts.push(message),
  () => {},
  1800,
);
assert.equal(sleepInBed({ x: 4, y: 8, z: 12 }), true, 'beds skip the night');
assert.equal(bedState.timeOfDay, 0.26, 'sleeping advances to morning');
assert.equal(bedState.day, 4, 'sleeping increments the day');
assert.equal(bedCropUpdates.length, 1, 'pre-midnight sleep updates crops once');
assert.ok(Math.abs(bedCropUpdates[0] - 828) < 1e-9, 'pre-midnight sleep advances crops by the exact skipped time');
assert.deepEqual(bedCaneUpdates, bedCropUpdates, 'sleep advances sugarcane by the same skipped duration');
assert.ok(bedCropGrowth >= 120, 'a 30-second seedling matures after sleeping through the night');
assert.deepEqual(bedState.respawn, { x: 4.5, y: 9, z: 12.5 }, 'sleeping still records the bed respawn');
bedState.timeOfDay = 0.34;
bedCropGrowth = 30;
assert.equal(sleepInBed({ x: 4, y: 8, z: 12 }), false, 'beds do not skip daylight');
assert.equal(bedState.day, 4, 'daytime bed use does not advance the day');
assert.equal(bedCropUpdates.length, 1, 'daytime bed use does not advance crops');
assert.equal(bedCropGrowth, 30, 'daytime bed use preserves crop progress');
bedState.timeOfDay = 0.126;
bedCropGrowth = 0;
assert.equal(sleepInBed({ x: 4, y: 8, z: 12 }), true, 'beds still skip the remaining night after midnight');
assert.equal(bedState.timeOfDay, 0.26, 'after-midnight sleep advances to the same morning');
assert.equal(bedState.day, 4, 'after-midnight sleep does not advance the day a second time');
assert.equal(bedCropUpdates.length, 2, 'nighttime sleep updates crops exactly once');
assert.equal(bedSaplingUpdates.length, 2, 'nighttime sleep updates saplings exactly once');
assert.equal(bedCropUpdates[1], bedSaplingUpdates[1], 'sleep advances crops and saplings by the same skipped time');
assert.ok(Math.abs(bedCropUpdates[1] - 241.2) < 1e-9, 'after-midnight sleep advances crops by only the remaining night');
assert.ok(Math.abs(bedCropGrowth - 241.2) < 1e-9, 'after-midnight sleep applies the partial skipped time');
const bedActionSection = source.slice(source.indexOf('function isNightTime'), source.indexOf('function useHoe'));
const bedActionLabel = new Function('state', 'toast', 'playSound', 'DAY_LENGTH_SECONDS', `${bedActionSection}; return bedActionLabel;`)(bedState, () => {}, () => {}, 1800);
assert.equal(bedActionLabel(0.77), '右键睡到清晨 · 设置重生点', 'dusk bed targeting explains the sleep action');
assert.equal(bedActionLabel(0.21), '右键睡到清晨 · 设置重生点', 'early-morning bed targeting explains the sleep action');
assert.equal(bedActionLabel(0.5), '右键设置重生点', 'daytime bed targeting only promises a respawn point');
assert.match(source, /if \(target\.id === BLOCK\.BED\) subtitle = bedActionLabel\(state\.timeOfDay\);/, 'the HUD uses the live sleep state for bed actions');
assert.match(source, /entry\.id === REBUILD_QUEST_ID && entry\.phase === 'active' && !status\.ok\) target = entry\.worldChanges\.facility;/, 'HUD rebuild navigation uses the village only when delivery is ready');
assert.match(source, /getTrackedQuestObjective\(state\.inventory, quest/, 'HUD rebuild steps come from the shared quest objective');
assert.match(source, /objective\.next\}\$\{navigation\}/, 'HUD keeps direction and distance beside the current rebuild step');
assert.match(source, /acceptVillageQuest\(questState, village, state\.day\)/, 'accepting passes the current game day');
assert.match(source, /chooseVillageRebuild\(questState, choice, state\.day\)/, 'branch selection passes the current game day');
assert.equal((source.match(/completeVillageQuest\(state\.inventory, questState, state\.day\)/g) || []).length, 2, 'both deliveries pass the current game day');
assert.match(source, /state\.world\.updateCrops\(skippedSeconds\);/, 'sleep passes its calculated skipped duration to crop growth');
assert.match(source, /const beforeMidnight = state\.timeOfDay >= 0\.5;/, 'only the pre-midnight part of the night increments the day');
assert.match(source, /function returnToRespawn\(\)[\s\S]*?findBedRespawn\(\)[\s\S]*?findSafeStandingPoint/, 'respawn validates the bed and finds a safe standing position');
assert.match(source, /pause-respawn-btn['"]\)\.addEventListener\('click', returnToRespawn\)/, 'the pause respawn button has its own binding');
assert.match(source, /respawn-btn['"]\)\.addEventListener\('click', respawnPlayer\)/, 'the death respawn button is wired to respawnPlayer');
assert.equal((source.match(/\$\('#respawn-btn'\)\.addEventListener/g) || []).length, 1, 'the death respawn button is bound exactly once');
assert.match(source, /function openQuestLog\(\)[\s\S]*?getTrackedQuestObjective\([\s\S]*?quest-current-objective[\s\S]*?quest-chapter/, 'the task log renders the tracked objective and chapter groups');
assert.match(source, /data-track-quest="\$\{entry\.id\}"/, 'the task log exposes tracking controls');
assert.match(source, /还差 \$\{missing\}/, 'the current objective shows exact material deficits');
assert.match(source, /KeyJ[\s\S]*?openQuestLog\(\)/, 'J opens the task log');
assert.match(source, /data-commission="\$\{commission\.id\}"/, 'warehouses expose repeatable material commissions');
assert.match(source, /facility\.commissionsCompleted = \(facility\.commissionsCompleted \|\| 0\) \+ 1/, 'warehouse commission progress is persisted on the rebuilt facility');
assert.match(source, /getWarehouseIronPickaxeOrder\(facility\)/, 'the warehouse computes its own iron-pickaxe order');
assert.match(source, /data-warehouse-order/, 'the warehouse dialog exposes a direct iron-pickaxe order');
assert.match(source, /executeWarehouseIronPickaxeOrder\(state\.inventory, facility\)/, 'warehouse orders execute against the rebuilt facility');
assert.doesNotMatch(source, /工具匠[\s\S]*?铁镐订购|找村庄工具匠/, 'warehouse guidance never depends on a toolsmith');
assert.match(source, /chests: \[\.\.\.state\.chests\.entries\(\)\]/, 'chest contents are included in saves');
assert.match(source, /respawn: state\.respawn/, 'bed respawn points are included in saves');
assert.match(html, /id="chest-section"/, 'the inventory dialog contains a chest section');
assert.match(html, /id="quest-log-screen"/, 'the task-log modal exists');
assert.match(html, /id="quest-current-objective"/, 'the task-log current-objective region exists');
assert.match(html, /id="pause-respawn-btn"/, 'the pause menu contains a distinct respawn action');
assert.match(html, /id="death-screen"[\s\S]*?id="respawn-btn"/, 'the death screen owns the respawn button');
assert.equal((html.match(/id="respawn-btn"/g) || []).length, 1, 'respawn IDs are unique');
assert.match(html, /id="village-quest"/, 'the villager dialog contains the quest panel');
assert.match(html, /id="quest-info"/, 'the HUD contains a persistent quest objective');
assert.match(source, /activeFluid: true, waterLevel: 7/, 'poured bucket water enters finite flow simulation');
assert.match(source, /moveHorizontal\('x', direction\.x \* speed \* delta, sneaking\)/, 'sneaking is passed into edge-safe movement');
assert.match(source, /state\.world\?\.updateFluids\(delta\)/, 'active gameplay advances flowing water');
assert.match(source, /function updateNavigation\(\)[\s\S]*?describe\('死亡点'[\s\S]*?describe\('床位'/, 'navigation renders persistent death and bed directions');
assert.match(source, /navigation: state\.navigation/, 'navigation toggles are saved');
assert.match(source, /sheepManager\.restore\(save\?\.animals\)/, 'sheep are restored with the world');
assert.match(source, /target\.id === BLOCK\.TRAPDOOR\)[\s\S]*?toggleBlockState/, 'trapdoors use the shared shape-state interaction');
assert.match(source, /item\.returnItem\) state\.inventory\.addItem/, 'stew returns its bowl after eating');

const chestKeyFunction = source.slice(source.indexOf('function chestKeyForBlock'), source.indexOf('function breakBlock'));
const chestKeyForBlock = new Function('state', 'REBUILD_QUEST_ID', `${chestKeyFunction}; return chestKeyForBlock;`)(
  { world: { quest: { quests: { village_rebuild: { worldChanges: { facility: { type: 'warehouse', repaired: true, x: 4, y: 8, z: 12 } } } } } } },
  'village_rebuild',
);
assert.equal(chestKeyForBlock(4, 8, 12), 'public:warehouse', 'the warehouse block resolves to public storage when opened or broken');
assert.equal(chestKeyForBlock(5, 8, 12), '5,8,12', 'ordinary chests keep coordinate-based storage');

const chestBreakFunctions = source.slice(source.indexOf('function chestKeyForBlock'), source.indexOf('function blockIntersectsPlayer'));
const spilledStacks = [];
let closedChestModal = false;
const chestBreakState = {
  mode: 'survival',
  target: { type: 'block', id: 25, x: 4, y: 8, z: 12 },
  world: {
    quest: {
      quests: {
        village_rebuild: {
          worldChanges: {
            facility: { type: 'warehouse', repaired: true, x: 4, y: 8, z: 12 },
          },
        },
      },
    },
    setBlock() { return true; },
  },
  inventory: { heldItem() { return null; }, slots: [null], selected: 0 },
  chests: new Map([['public:warehouse', [{ id: 'iron_ingot', count: 4, durability: null }, null]]]),
  activeChestKey: 'public:warehouse',
  modal: 'chest',
  mineProgress: 0,
  mineTargetKey: '',
  saveDirty: false,
};
const breakChest = new Function('state', 'BLOCK', 'BLOCKS', 'REBUILD_QUEST_ID', 'canHarvestDefinition', 'spawnParticles', 'playSound', 'spawnItemDrop', 'spillItemStack', 'closeModal', 'refreshHotbar', 'updateTarget', `${chestBreakFunctions}; return breakBlock;`)(
  chestBreakState,
  { AIR: 0, FURNACE: 21, CHEST: 25 },
  { 25: { key: 'chest', color: '#9a6c3e' } },
  'village_rebuild',
  () => true,
  () => {},
  () => {},
  () => {},
  (id, count) => spilledStacks.push([id, count]),
  () => { closedChestModal = true; },
  () => {},
  () => {},
);
breakChest();
assert.deepEqual(spilledStacks, [['iron_ingot', 4]], 'breaking the public warehouse chest spills all stored iron ingots');
assert.equal(chestBreakState.chests.has('public:warehouse'), false, 'the spilled public chest state is removed');
assert.equal(closedChestModal, true, 'breaking the open public chest closes its inventory modal');

const hopperDrops = [];
const hopperSpills = [];
let closedHopperModal = false;
const hopperBreakState = {
  mode: 'survival', target: { type: 'block', id: BLOCK.HOPPER, x: 0, y: 2, z: 0 },
  world: { quest: { quests: {} }, setBlock() { return true; } },
  inventory: { heldItem() { return null; }, slots: [null], selected: 0 },
  hoppers: new Map([['0,2,0', { facing: 2, slots: [{ id: 'diamond_pickaxe', count: 1, durability: 33, enchantments: { efficiency: 1 } }], cooldown: 0 }]]),
  activeHopperKey: '0,2,0', modal: 'hopper', mineProgress: 0, mineTargetKey: '', saveDirty: false,
};
const breakHopper = new Function('state', 'BLOCK', 'BLOCKS', 'REBUILD_QUEST_ID', 'canHarvestDefinition', 'spawnParticles', 'playSound', 'spawnItemDrop', 'spillItemStack', 'closeModal', 'refreshHotbar', 'updateTarget', `${chestBreakFunctions}; return breakBlock;`)(
  hopperBreakState, { AIR: BLOCK.AIR, FURNACE: BLOCK.FURNACE, CHEST: BLOCK.CHEST, HOPPER: BLOCK.HOPPER },
  { [BLOCK.HOPPER]: { key: 'hopper', color: '#5d6669' } }, 'village_rebuild', () => true,
  () => {}, () => {}, (id, count) => hopperDrops.push([id, count]),
  (id, count, x, y, z, durability, enchantments) => hopperSpills.push([id, count, durability, enchantments]),
  () => { closedHopperModal = true; }, () => {}, () => {},
);
breakHopper();
assert.deepEqual(hopperDrops, [['hopper', 1]], 'breaking a hopper drops exactly one hopper block');
assert.deepEqual(hopperSpills, [['diamond_pickaxe', 1, 33, { efficiency: 1 }]], 'breaking a hopper spills its contents with metadata');
assert.equal(hopperBreakState.hoppers.has('0,2,0'), false, 'the broken hopper state is removed');
assert.equal(closedHopperModal, true, 'breaking the open hopper closes its inventory modal');
assert.match(source, /hoppers: \[\.\.\.state\.hoppers\.entries\(\)\]/, 'hopper inventory and facing are included in v3 saves');
assert.match(source, /save\.hoppers\.forEach[\s\S]*?sanitizeHopperState\(data\)/, 'hopper state is restored from v3 saves');
assert.match(source, /updateHoppers\(delta, state\.world[\s\S]*?canUseChest: canHopperUseChest/, 'active worlds run hopper transfers with protected chest exclusions');
const hopperUpdateSection = source.slice(source.indexOf('const moved = updateHoppers'), source.indexOf('if (!state.paused && !state.modal && !state.survival.dead)', source.indexOf('const moved = updateHoppers')));
assert.doesNotMatch(hopperUpdateSection, /grantPlayerXp/, 'hopper movement never grants smelting experience');

const placeSection = source.slice(source.indexOf('function blockIntersectsPlayer'), source.indexOf('function isNightTime'));
const placementBlock = { AIR: 0, WATER: 6, STONE: 3, WHEAT: 27, DOOR: 28, HOPPER: BLOCK.HOPPER };
const placementBlocks = new Map([['1,10,1', placementBlock.WHEAT]]);
const placementMessages = [];
const placementWrites = [];
const placementAnimals = { entities: [] };
let placementHotbarRefreshes = 0;
const placementState = {
  mode: 'survival',
  target: { type: 'block', id: placementBlock.STONE, x: 2, y: 10, z: 1, previous: { x: 1, y: 10, z: 1 } },
  inventory: {
    slots: [{ id: 'cobblestone', count: 2, durability: null }], selected: 0,
    consumeSelected() { this.slots[this.selected].count--; },
  },
  world: {
    inBounds() { return true; },
    getBlock(x, y, z) { return placementBlocks.get(`${x},${y},${z}`) ?? placementBlock.AIR; },
    setBlock(x, y, z, id) { placementWrites.push([x, y, z, id]); placementBlocks.set(`${x},${y},${z}`, id); return true; },
    blockBoxesIntersectEntity() { return placementAnimals.entities.length > 0; },
  },
  hoppers: new Map(),
  saveDirty: false,
};
const placeBlock = new Function('state', 'player', 'BLOCK', 'ITEMS', 'createHopperState', 'animalCollider', 'sheepManager', 'chickenManager', 'cowManager', 'toast', 'spawnParticles', 'playSound', 'refreshHotbar', 'updateTarget', `${placeSection}; return placeBlock;`)(
  placementState,
  { position: new THREE.Vector3(100, 100, 100), yaw: 0 },
  placementBlock,
  { cobblestone: { type: 'block', blockId: 4, color: '#888888' }, door: { type: 'block', blockId: 28, color: '#9a6c3e' }, hopper: { type: 'block', blockId: BLOCK.HOPPER, color: '#5d6669' } },
  (facing = 0) => ({ facing, output: 'down', slots: Array(5).fill(null), cooldown: 0 }),
  animalCollider,
  placementAnimals,
  { entities: [] },
  { entities: [] },
  (message, type) => placementMessages.push([message, type]),
  () => {},
  () => {},
  () => { placementHotbarRefreshes++; },
  () => {},
);
placeBlock();
assert.deepEqual(placementWrites, [], 'a crop-occupied placement cell is never overwritten');
assert.equal(placementBlocks.get('1,10,1'), placementBlock.WHEAT, 'a blocked placement preserves the wheat');
assert.equal(placementState.inventory.slots[0].count, 2, 'a blocked placement does not consume the held block');
assert.deepEqual(placementMessages.at(-1), ['这里种着作物，请先收割再放置方块', 'error'], 'a crop-occupied placement explains why right-click did nothing');
placementBlocks.set('1,10,1', placementBlock.STONE);
placeBlock();
assert.deepEqual(placementMessages.at(-1), ['预定位置被方块占用，无法放置', 'error'], 'other occupied placement cells also report the conflict');
placementBlocks.set('1,10,1', placementBlock.AIR);
placeBlock();
assert.deepEqual(placementWrites, [[1, 10, 1, 4]], 'an unoccupied placement cell still accepts the held block');
assert.equal(placementState.inventory.slots[0].count, 1, 'a successful placement consumes one block in survival mode');
assert.equal(placementHotbarRefreshes, 1, 'a successful placement refreshes the hotbar');
placementBlocks.set('1,10,1', placementBlock.AIR);
placementState.inventory.slots[0] = { id: 'hopper', count: 1, durability: null };
placeBlock();
assert.deepEqual(placementState.hoppers.get('1,10,1'), { facing: 0, output: 'down', slots: Array(5).fill(null), cooldown: 0 }, 'placing a hopper initializes its persistent five-slot state');
placementWrites.length = 0;
placementBlocks.set('1,10,1', placementBlock.WATER);
placementState.inventory.slots[0] = { id: 'cobblestone', count: 1, durability: null };
placeBlock();
assert.deepEqual(placementWrites.at(-1), [1, 10, 1, 4], 'water remains a replaceable placement cell');
placementWrites.length = 0;
placementBlocks.set('1,10,1', placementBlock.AIR);
placementBlocks.set('1,11,1', placementBlock.AIR);
placementState.inventory.slots[0] = { id: 'door', count: 1, durability: null };
placementState.inventory.consumeSelected = function () { this.slots[this.selected].count--; };
placeBlock();
assert.equal(placementWrites.length, 2, JSON.stringify(placementMessages.at(-1)));
assert.deepEqual(placementWrites, [[1, 10, 1, 28], [1, 11, 1, 28]], 'one door item places both the lower and upper voxel');
assert.equal(placementState.inventory.slots[0].count, 0, 'a two-voxel door consumes only one item');
placementBlocks.set('1,11,1', placementBlock.STONE);
placementWrites.length = 0;
placementState.inventory.slots[0] = { id: 'door', count: 1, durability: null };
placeBlock();
assert.deepEqual(placementWrites, [], 'door placement is rejected when the upper voxel is occupied');
placementBlocks.set('1,10,1', placementBlock.AIR);
placementBlocks.set('1,11,1', placementBlock.AIR);
placementState.inventory.slots[0] = { id: 'cobblestone', count: 2, durability: null };
placementAnimals.entities.push({ species: 'sheep', baby: true, position: new THREE.Vector3(1.5, 10, 1.5) });
placeBlock();
assert.deepEqual(placementWrites, [], 'animal overlap rejects placement before writing the block');
assert.equal(placementState.inventory.slots[0].count, 2, 'animal overlap does not consume the held stack');
assert.deepEqual(placementMessages.at(-1), ['动物挡住了', 'error'], 'animal overlap gives the requested short feedback');
placementAnimals.entities.length = 0;
placeBlock();
assert.deepEqual(placementWrites.at(-1), [1, 10, 1, 4], 'placement succeeds again after the animal moves away');

const sneakSection = source.slice(source.indexOf('function hasFootSupport'), source.indexOf('function moveVertical'));
const sneakState = { world: { blocksMovement: (x, y, z) => y === 49 && x >= 0 && x <= 1 && z === 0 }, mode: 'survival' };
const sneakPlayer = { position: new THREE.Vector3(0.5, 50, 0.5), grounded: true };
const sneakMove = new Function('state', 'player', 'collidesPlayer', `${sneakSection}; return moveHorizontal;`)(sneakState, sneakPlayer, () => false);
sneakMove('x', 3, true);
assert.ok(sneakPlayer.position.x > 2.2 && sneakPlayer.position.x < 2.35, `sneaking stops while the player radius still has support: ${sneakPlayer.position.x}`);
sneakPlayer.position.set(0.5, 50, 0.5);
sneakMove('x', 3, false);
assert.ok(sneakPlayer.position.x > 2.5, 'normal walking can leave a platform edge');

const respawnFunctions = source.slice(source.indexOf('function findSafeStandingPoint'), source.indexOf('function openInventory'));
const respawnBlock = { AIR: 0, BED: 26, STONE: 3 };
function runRespawnScenario(setup) {
  const blocks = new Map([['100,69,100', respawnBlock.STONE]]);
  const key = (x, y, z) => `${x},${y},${z}`;
  const world = {
    getBlock(x, y, z) { return blocks.get(key(x, y, z)) ?? respawnBlock.AIR; },
    isSolid(x, y, z) { return this.getBlock(x, y, z) !== respawnBlock.AIR; },
    canPlayerFit(x, y, z) {
      for (let by = Math.floor(y + 0.02); by <= Math.floor(y + 1.74); by++) {
        for (let bz = Math.floor(z - 0.29); bz <= Math.floor(z + 0.29); bz++) {
          for (let bx = Math.floor(x - 0.29); bx <= Math.floor(x + 0.29); bx++) {
            if (this.getBlock(bx, by, bz) !== respawnBlock.AIR) return false;
          }
        }
      }
      return true;
    },
    updateChunks() {},
    getSpawn() { return new THREE.Vector3(100.5, 70, 100.5); },
  };
  const respawnState = { world, respawn: { x: 10.5, y: 61, z: 10.5 }, paused: true, modal: 'pause', saveDirty: false };
  const respawnPlayer = { position: new THREE.Vector3(), velocityY: 1, grounded: true };
  const messages = [];
  const controls = new Function('state', 'player', 'ui', 'THREE', 'BLOCK', 'WORLD_HEIGHT', 'toast', 'refreshHud', 'requestPointerLock', `${respawnFunctions}; return returnToRespawn;`)(
    respawnState,
    respawnPlayer,
    { pause: { classList: { add() {} } }, death: { classList: { add() {} } } },
    THREE,
    respawnBlock,
    96,
    (message) => messages.push(message),
    () => {},
    () => {},
  );
  setup(blocks);
  controls();
  return { state: respawnState, player: respawnPlayer, messages };
}

const safeBed = runRespawnScenario((blocks) => blocks.set('10,60,10', respawnBlock.BED));
assert.deepEqual(safeBed.player.position.toArray(), [10.5, 61, 10.5], 'an intact bed with headroom remains a valid respawn');
assert.equal(safeBed.messages.at(-1), '已返回床边重生点');
const blockedBed = runRespawnScenario((blocks) => {
  blocks.set('10,60,10', respawnBlock.BED);
  blocks.set('10,61,10', respawnBlock.STONE);
  blocks.set('11,60,10', respawnBlock.STONE);
});
assert.notDeepEqual(blockedBed.player.position.toArray(), [10.5, 61, 10.5], 'a blocked bed position is not used directly');
assert.equal(blockedBed.state.world.canPlayerFit(blockedBed.player.position.x, blockedBed.player.position.y, blockedBed.player.position.z), true, 'the selected nearby bed respawn fits the player');
const missingBed = runRespawnScenario(() => {});
assert.equal(missingBed.state.respawn, null, 'a missing bed clears the stale respawn coordinate');
assert.deepEqual(missingBed.player.position.toArray(), [100.5, 70, 100.5], 'a missing bed falls back to the world spawn');
assert.equal(missingBed.messages.at(-1), '床已消失，已返回世界出生点');
assert.equal(missingBed.state.saveDirty, true, 'clearing a stale bed respawn is saved');
const sealedBed = runRespawnScenario((blocks) => {
  blocks.set('10,60,10', respawnBlock.BED);
  for (let x = 8; x <= 13; x++) for (let z = 8; z <= 13; z++) for (let y = 61; y <= 64; y++) blocks.set(`${x},${y},${z}`, respawnBlock.STONE);
});
assert.deepEqual(sealedBed.player.position.toArray(), [100.5, 70, 100.5], 'a sealed bed area falls back to the world spawn');
assert.equal(sealedBed.messages.at(-1), '床旁没有安全位置，已返回世界出生点');

const dragSection = source.slice(source.indexOf('function getSlotStack'), source.indexOf('function handleInventoryClick'));
const dragState = {
  inventory: { slots: [{ id: 'stone', count: 20, durability: null }, null], offhand: null, cursor: null },
  craftSlots: Array(9).fill(null),
  activeFurnace: { slots: [null, null, null] },
  activeChestKey: null,
  chests: new Map(),
  saveDirty: false,
};
const dragToasts = [];
const moveDraggedStack = new Function('state', 'SMELTING', 'ITEMS', 'toast', 'renderInventory', 'refreshHotbar', '$$', `${dragSection}; return moveDraggedStack;`)(
  dragState,
  { iron_ore: { result: 'iron_ingot', time: 3 }, sand: { result: 'glass', time: 3 } },
  { stone: { maxStack: 64 }, dirt: { maxStack: 64 }, sand: { maxStack: 64 }, iron_ore: { maxStack: 64 }, coal: { maxStack: 64, fuel: 40 } },
  (message) => dragToasts.push(message),
  () => {},
  () => {},
  () => [],
);
moveDraggedStack({ container: 'inventory', index: 0 }, { container: 'offhand', index: 0 });
assert.deepEqual(dragState.inventory.offhand, { id: 'stone', count: 20, durability: null }, 'dragging moves a stack into the offhand slot');
assert.equal(dragState.inventory.slots[0], null, 'the drag source is cleared after moving');
moveDraggedStack({ container: 'offhand', index: 0 }, { container: 'furnace', index: 0 });
assert.deepEqual(dragState.inventory.offhand, { id: 'stone', count: 20, durability: null }, 'invalid furnace input is not consumed by dragging');
assert.deepEqual(dragToasts, ['这个槽位不能放入该物品']);
dragState.inventory.offhand = { id: 'iron_ore', count: 2, durability: null };
moveDraggedStack({ container: 'offhand', index: 0 }, { container: 'furnace', index: 0 });
assert.deepEqual(dragState.activeFurnace.slots[0], { id: 'iron_ore', count: 2, durability: null }, 'dragging accepts valid furnace input');
assert.equal(dragState.inventory.offhand, null);
dragState.inventory.slots[0] = { id: 'dirt', count: 1, durability: null };
moveDraggedStack({ container: 'furnace', index: 0 }, { container: 'inventory', index: 0 });
assert.deepEqual(dragState.activeFurnace.slots[0], { id: 'iron_ore', count: 2, durability: null }, 'a rejected reverse placement leaves furnace input untouched');
assert.deepEqual(dragState.inventory.slots[0], { id: 'dirt', count: 1, durability: null }, 'dirt cannot be swapped into the furnace input');
dragState.inventory.slots[0] = { id: 'sand', count: 1, durability: null };
moveDraggedStack({ container: 'furnace', index: 0 }, { container: 'inventory', index: 0 });
assert.deepEqual(dragState.activeFurnace.slots[0], { id: 'sand', count: 1, durability: null }, 'valid two-way swaps still place smeltable material into the input');
assert.deepEqual(dragState.inventory.slots[0], { id: 'iron_ore', count: 2, durability: null }, 'valid two-way swaps preserve both item stacks');

const dragRefreshCalls = [];
const dragRefreshState = { modal: 'trade' };
const refreshDraggedSurface = new Function('state', 'renderInventory', 'refreshHotbar', 'renderTrade', 'renderWarehouseOrderBoard', `${dragSection}; return refreshDraggedSurface;`)(
  dragRefreshState,
  () => dragRefreshCalls.push('inventory'),
  () => dragRefreshCalls.push('hotbar'),
  () => dragRefreshCalls.push('trade'),
  () => dragRefreshCalls.push('warehouse'),
);
refreshDraggedSurface();
assert.deepEqual(dragRefreshCalls, ['inventory', 'hotbar', 'trade'], 'finishing a trade drag rerenders the trade panel');
dragRefreshCalls.length = 0;
dragRefreshState.modal = 'warehouse';
refreshDraggedSurface();
assert.deepEqual(dragRefreshCalls, ['inventory', 'hotbar', 'warehouse'], 'finishing a warehouse drag rerenders the order board');
dragRefreshCalls.length = 0;
dragRefreshState.modal = 'inventory';
refreshDraggedSurface();
assert.deepEqual(dragRefreshCalls, ['inventory', 'hotbar'], 'other drags still refresh only the inventory surfaces');

function createDragRaceScenario(container = 'furnace', index = 0, sourceId = 'iron_ore') {
  const sourceStack = { id: sourceId, count: 1, durability: null };
  const raceState = {
    inventory: { slots: [sourceStack, null], offhand: null, cursor: null },
    craftSlots: Array(9).fill(null),
    activeFurnace: { slots: [null, null, null], burn: 0, burnMax: 0, progress: 0, inputId: null },
    activeChestKey: null,
    chests: new Map(),
    saveDirty: false,
    modal: 'furnace',
    dragSource: null,
    dragSnapshot: null,
  };
  if (container === 'furnace') raceState.activeFurnace.slots[index] = sourceStack;
  const messages = [];
  const refreshes = [];
  const draggedClasses = [];
  const controls = new Function('state', 'SMELTING', 'ITEMS', 'toast', 'renderInventory', 'refreshHotbar', '$$', 'renderTrade', 'renderWarehouseOrderBoard', `${dragSection}; return { handleDragStart, handleDrop, handleDragEnd };`)(
    raceState,
    { iron_ore: { result: 'iron_ingot', time: 3 } },
    ITEMS,
    (message, type) => messages.push([message, type]),
    () => refreshes.push('inventory'),
    () => refreshes.push('hotbar'),
    () => [{ classList: { remove() { draggedClasses.push('removed'); } } }],
    () => refreshes.push('trade'),
    () => refreshes.push('warehouse'),
  );
  const slot = { dataset: { container, index: String(index) }, classList: { add() { draggedClasses.push('added'); } } };
  controls.handleDragStart({
    target: { closest: () => slot },
    preventDefault() {},
    dataTransfer: { effectAllowed: '', setData() {} },
  });
  return {
    state: raceState, controls, messages, refreshes, draggedClasses, sourceStack,
    drop() {
      controls.handleDrop({
        target: { closest: () => ({ dataset: { container: 'inventory', index: '1' } }) },
        preventDefault() {},
      });
    },
  };
}

const unchangedDrag = createDragRaceScenario();
assert.deepEqual(unchangedDrag.state.dragSnapshot, { id: 'iron_ore', count: 1, durability: null });
unchangedDrag.drop();
assert.deepEqual(unchangedDrag.state.inventory.slots[1], { id: 'iron_ore', count: 1, durability: null }, 'an unchanged furnace source still drops normally');
assert.equal(unchangedDrag.state.activeFurnace.slots[0], null);
assert.equal(unchangedDrag.state.dragSource, null);
assert.deepEqual(unchangedDrag.messages, []);

const smeltedDrag = createDragRaceScenario();
smeltedDrag.sourceStack.count = 2;
assert.equal(smeltedDrag.state.dragSnapshot.count, 1, 'the drag snapshot does not change with the live stack');
smeltedDrag.state.activeFurnace.slots[0] = null;
smeltedDrag.state.activeFurnace.slots[2] = { id: 'iron_ingot', count: 1, durability: null };
smeltedDrag.drop();
assert.equal(smeltedDrag.state.inventory.slots[1], null, 'a consumed furnace source cannot move to the destination');
assert.deepEqual(smeltedDrag.state.activeFurnace.slots[2], { id: 'iron_ingot', count: 1, durability: null }, 'the produced ingot remains in its output slot');
assert.deepEqual(smeltedDrag.messages, [['原料已烧炼，请到产物槽领取', 'error']]);
assert.deepEqual(smeltedDrag.refreshes, ['inventory', 'hotbar'], 'a cancelled race refreshes the slots');
assert.equal(smeltedDrag.state.dragSnapshot, null);

const ignitedFuelDrag = createDragRaceScenario('furnace', 1, 'coal');
ignitedFuelDrag.state.activeFurnace.slots[0] = { id: 'sand', count: 1, durability: null };
ignitedFuelDrag.state.activeFurnace.slots[1] = null;
ignitedFuelDrag.state.activeFurnace.burn = 40;
ignitedFuelDrag.state.activeFurnace.burnMax = 40;
ignitedFuelDrag.drop();
assert.equal(ignitedFuelDrag.state.inventory.slots[1], null, 'a consumed fuel stack cannot move to the destination');
assert.deepEqual(ignitedFuelDrag.state.activeFurnace.slots[0], { id: 'sand', count: 1, durability: null }, 'igniting fuel preserves the furnace input');
assert.equal(ignitedFuelDrag.state.activeFurnace.slots[2], null, 'newly ignited fuel does not create a product');
assert.deepEqual(ignitedFuelDrag.messages, [['燃料已点燃', 'error']], 'a consumed fuel source reports ignition instead of a finished product');

const cancelledSmeltDrag = createDragRaceScenario();
cancelledSmeltDrag.state.activeFurnace.slots[0] = null;
cancelledSmeltDrag.controls.handleDragEnd();
assert.deepEqual(cancelledSmeltDrag.messages, [['原料烧炼中，请稍后到产物槽领取', 'error']], 'a consumed input without a product reports ongoing smelting');
assert.deepEqual(cancelledSmeltDrag.draggedClasses, ['added', 'removed']);

const cancelledFuelDrag = createDragRaceScenario('furnace', 1, 'coal');
cancelledFuelDrag.state.activeFurnace.slots[1] = null;
cancelledFuelDrag.state.activeFurnace.burn = 40;
cancelledFuelDrag.controls.handleDragEnd();
assert.deepEqual(cancelledFuelDrag.messages, [['燃料已点燃', 'error']], 'cancelling outside a slot also identifies consumed fuel');

const changedInventoryDrag = createDragRaceScenario('inventory');
changedInventoryDrag.state.inventory.slots[0] = null;
changedInventoryDrag.drop();
assert.deepEqual(changedInventoryDrag.messages, [['拖拽来源已变化，请重新拖动', 'error']], 'other changed sources receive a distinct cancellation message');
assert.equal(changedInventoryDrag.state.inventory.slots[1], null);

const dropHandlerSection = source.slice(source.indexOf('function handleDrop'), source.indexOf('function handleDragEnd'));
const dragEndHandlerSection = source.slice(source.indexOf('function handleDragEnd'), source.indexOf('function handleInventoryClick'));
assert.match(dropHandlerSection, /refreshDraggedSurface\(\)/, 'a completed drop refreshes the active surface');
assert.match(dragEndHandlerSection, /refreshDraggedSurface\(\)/, 'cancelled drags also refresh stale surfaces');

const furnaceRefreshSection = source.slice(source.indexOf('function tickFurnaceWithRefresh'), source.indexOf('function renderRecipeBook'));
const furnaceRefreshState = { modal: 'furnace', activeFurnace: null };
let furnaceRenderCount = 0;
const tickFurnaceWithRefresh = new Function('state', 'tickFurnace', 'renderFurnace', `${furnaceRefreshSection}; return tickFurnaceWithRefresh;`)(
  furnaceRefreshState,
  tickFurnace,
  () => { furnaceRenderCount++; },
);
const refreshingFurnace = createFurnaceState();
refreshingFurnace.slots[0] = { id: 'iron_ore', count: 1, durability: null };
refreshingFurnace.slots[1] = { id: 'coal', count: 1, durability: null };
furnaceRefreshState.activeFurnace = refreshingFurnace;
tickFurnaceWithRefresh(refreshingFurnace, 0.05);
assert.equal(furnaceRenderCount, 1, 'consuming fuel rerenders the open furnace slots');
assert.equal(refreshingFurnace.slots[1], null, 'the visible fuel stack is consumed');
refreshingFurnace.progress = 2.99;
assert.equal(tickFurnaceWithRefresh(refreshingFurnace, 0.05), 'iron_ingot');
assert.equal(furnaceRenderCount, 2, 'producing output rerenders the open furnace slots');
assert.deepEqual(refreshingFurnace.slots[2], { id: 'iron_ingot', count: 1, durability: null }, 'the produced ingot is present after the refresh');
furnaceRefreshState.modal = 'inventory';
const hiddenFurnace = createFurnaceState();
hiddenFurnace.slots[0] = { id: 'iron_ore', count: 1, durability: null };
hiddenFurnace.slots[1] = { id: 'coal', count: 1, durability: null };
tickFurnaceWithRefresh(hiddenFurnace, 0.05);
assert.equal(furnaceRenderCount, 2, 'closed furnaces do not trigger unnecessary UI renders');

const creativeConstants = source.slice(source.indexOf('const CREATIVE_BLOCKS'), source.indexOf('const ui ='));
const recipeBookFunction = source.slice(source.indexOf('function renderRecipeBook'), source.indexOf('function renderRecipeDetail'));
const creativeState = { mode: 'creative', modal: 'inventory', selectedCreativeItem: 'stone_hoe' };
const creativeUi = { recipeBook: { innerHTML: '' } };
const renderCreativeRecipeBook = new Function('state', 'ui', 'ITEMS', 'getItemIcon', `${creativeConstants}\n${recipeBookFunction}; return renderRecipeBook;`)(
  creativeState,
  creativeUi,
  ITEMS,
  (id) => `${id}.png`,
);
renderCreativeRecipeBook();
assert.match(creativeUi.recipeBook.innerHTML, /<span>工具<\/span>/, 'the creative book has a tools category');
assert.match(creativeUi.recipeBook.innerHTML, /<span>食物<\/span>/, 'the creative book has a food category');
for (const id of ['wooden_hoe', 'stone_hoe', 'iron_hoe', 'wheat_seeds', 'wheat', 'bucket', 'water_bucket', 'oak_sapling']) {
  assert.match(creativeUi.recipeBook.innerHTML, new RegExp(`data-creative="${id}"`), `${id} is directly obtainable in creative mode`);
}
assert.match(creativeUi.recipeBook.innerHTML, /data-creative="stone_hoe"[\s\S]*?<span>\+1<\/span>/, 'creative tools display their single-item stack size');

const fillCreativeFunction = source.slice(source.indexOf('function fillSelectedRecipe'), source.indexOf('function getSlotStack'));
function runCreativeAcquisition(id, leftover = 0) {
  const acquisitions = [];
  const messages = [];
  const acquisitionState = { mode: 'creative', selectedCreativeItem: id, selectedRecipe: null, inventory: { addItem(itemId, count) { acquisitions.push([itemId, count]); return leftover; } } };
  const fillSelectedRecipe = new Function('state', 'ITEMS', 'toast', 'renderInventory', 'refreshHotbar', `${fillCreativeFunction}; return fillSelectedRecipe;`)(
    acquisitionState,
    ITEMS,
    (message, type) => messages.push([message, type]),
    () => {},
    () => {},
  );
  fillSelectedRecipe();
  return { acquisitions, messages };
}
assert.deepEqual(runCreativeAcquisition('stone_hoe'), { acquisitions: [['stone_hoe', 1]], messages: [['已获取 石锄 ×1', undefined]] }, 'creative acquisition grants one tool rather than an invalid 64-stack');
assert.deepEqual(runCreativeAcquisition('wheat_seeds').acquisitions, [['wheat_seeds', 64]], 'creative seeds grant a normal full stack');
assert.deepEqual(runCreativeAcquisition('dirt').acquisitions, [['dirt', 64]], 'creative blocks still grant a full stack');
assert.deepEqual(runCreativeAcquisition('iron_hoe', 1).messages, [['背包空间不足', 'error']], 'a full creative inventory reports the leftover');


assert.ok((source.match(/canFitRecipe\(state\.inventory, recipe\)/g) || []).length === 2, 'recipe hints and auto-fill both use Inventory-aware availability');
assert.doesNotMatch(source, /canFitRecipe\(state\.inventory\.slots/, 'recipe UI never bypasses offhand statistics');
assert.match(source, /surface\.addEventListener\('dragstart', handleDragStart\)/, 'inventory and trade surfaces expose native drag interactions');
assert.match(source, /draggable="\$\{draggable\}"/, 'occupied slots are draggable while output slots remain click-only');
assert.match(source, /inventory: state\.inventory\.toJSON\(\)/, 'inventory saves include the offhand field through shared serialization');
assert.match(source, /new THREE\.PointLight\('#ffb454', 0, 18, 1\.35\)/, 'torches use wider dynamic point lights');
assert.match(source, /target\.id === BLOCK\.FARMLAND[\s\S]*?BLOCK\.WHEAT[\s\S]*?spawnItemDrop\('wheat'/, 'breaking farmland also removes and drops supported wheat');

const slotGridTargets = ['ui.hotbar', 'ui.craftGrid', " $('#chest-grid')", 'ui.inventoryGrid', 'ui.tradeInventory'];
for (const target of slotGridTargets) {
  const assignments = [...source.matchAll(new RegExp(`${target.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\.innerHTML = ([^;]+);`, 'g'))];
  assert.ok(assignments.length > 0, `${target} has a slot-grid renderer`);
  for (const [assignment, expression] of assignments) {
    assert.match(expression, /\.join\(''\)\s*$/, `${target} must concatenate slot HTML instead of assigning an array`);
    assert.doesNotMatch(assignment, /<\/button>,/, `${target} does not emit comma separators between slots`);
  }
}
assert.equal((source.match(/ui\.tradeInventory\.innerHTML/g) || []).length, 2, 'both villager trading and warehouse order grids are covered');

const plantSection = source.slice(source.indexOf('function useWheatSeeds'), source.indexOf('function interactBlock'));
const farmBlocks = new Map([['4,8,3', 28], ['4,9,3', 0]]);
const plantState = {
  mode: 'survival',
  target: { type: 'block', id: 28, x: 4, y: 8, z: 3 },
  inventory: {
    slots: [{ id: 'wheat_seeds', count: 2, durability: null }], selected: 0,
    consumeSelected() { this.slots[this.selected].count--; },
  },
  world: {
    inBounds() { return true; },
    getBlock(x, y, z) { return farmBlocks.get(`${x},${y},${z}`) ?? 0; },
    plantWheat(x, y, z) { farmBlocks.set(`${x},${y},${z}`, 27); return true; },
  },
  saveDirty: false,
};
const plantingMessages = [];
const useWheatSeeds = new Function('state', 'BLOCK', 'toast', 'spawnParticles', 'playSound', 'refreshHotbar', 'updateTarget', `${plantSection}; return useWheatSeeds;`)(
  plantState,
  { AIR: 0, FARMLAND: 28, WHEAT: 27 },
  (message) => plantingMessages.push(message),
  () => {},
  () => {},
  () => {},
  () => {},
);
assert.equal(useWheatSeeds(), true, 'holding seeds on empty farmland plants wheat');
assert.equal(farmBlocks.get('4,9,3'), 27, 'planting places wheat directly above farmland');
assert.equal(plantState.inventory.slots[0].count, 1, 'planting consumes exactly one seed');
assert.equal(plantState.saveDirty, true, 'planting is persisted with the world');
assert.equal(useWheatSeeds(), true, 'a second right-click on the occupied plot does not replace the crop');
assert.equal(plantState.inventory.slots[0].count, 1, 'occupied farmland consumes no additional seed');
assert.deepEqual(plantingMessages, ['已种下小麦幼苗', '请先收割这块耕地上的小麦']);
plantState.inventory.slots[0] = null;
plantState.target = { type: 'block', id: 28, x: 5, y: 8, z: 3 };
assert.equal(useWheatSeeds(), false, 'empty-handed right-clicks do not plant');

const hoeSection = source.slice(source.indexOf('function useHoe'), source.indexOf('function useWheatSeeds'));
const hoeBlocks = { DIRT: 2, GRASS: 1, AIR: 0, FARMLAND: 28, STONE: 3 };
const hoeWorldBlocks = new Map([['4,8,3', hoeBlocks.DIRT], ['4,9,3', hoeBlocks.AIR]]);
const hoeState = {
  mode: 'survival',
  target: { type: 'block', id: hoeBlocks.DIRT, x: 4, y: 8, z: 3 },
  inventory: { slots: [{ id: 'wooden_hoe', count: 1, durability: 3 }], selected: 0, damageStack: damageTestStack },
  world: {
    inBounds() { return true; },
    getBlock(x, y, z) { return hoeWorldBlocks.get(`${x},${y},${z}`) ?? hoeBlocks.AIR; },
    setBlock(x, y, z, id) { hoeWorldBlocks.set(`${x},${y},${z}`, id); return true; },
  },
  saveDirty: false,
};
const hoeMessages = [];
let hoeHotbarRefreshes = 0;
const useHoe = new Function('state', 'BLOCK', 'ITEMS', 'toast', 'spawnParticles', 'playSound', 'refreshHotbar', 'updateTarget', `${hoeSection}; return useHoe;`)(
  hoeState,
  hoeBlocks,
  { wooden_hoe: { name: '木锄', tool: 'hoe' }, stone_pickaxe: { name: '石镐', tool: 'pickaxe' } },
  (message, type) => hoeMessages.push([message, type]),
  () => {},
  () => {},
  () => { hoeHotbarRefreshes++; },
  () => {},
);
assert.equal(useHoe(), true, 'a hoe can till dirt');
assert.equal(hoeWorldBlocks.get('4,8,3'), hoeBlocks.FARMLAND, 'dirt becomes farmland');
assert.equal(hoeState.inventory.slots[0].durability, 2, 'tilling consumes one durability');
assert.equal(hoeState.saveDirty, true, 'tilling is persisted with the world');
assert.equal(hoeHotbarRefreshes, 1, 'tilling refreshes the held-tool display');
hoeState.target = { type: 'block', id: hoeBlocks.GRASS, x: 5, y: 8, z: 3 };
hoeWorldBlocks.set('5,8,3', hoeBlocks.GRASS);
hoeWorldBlocks.set('5,9,3', hoeBlocks.AIR);
assert.equal(useHoe(), true, 'a hoe can till grass');
assert.equal(hoeWorldBlocks.get('5,8,3'), hoeBlocks.FARMLAND, 'grass becomes farmland');
hoeState.target = { type: 'block', id: hoeBlocks.STONE, x: 6, y: 8, z: 3 };
assert.equal(useHoe(), false, 'hoes do not convert unrelated blocks');
hoeState.target = { type: 'block', id: hoeBlocks.DIRT, x: 7, y: 8, z: 3 };
hoeWorldBlocks.set('7,8,3', hoeBlocks.DIRT);
hoeWorldBlocks.set('7,9,3', hoeBlocks.STONE);
const durabilityBeforeBlockedTill = hoeState.inventory.slots[0].durability;
assert.equal(useHoe(), true, 'a blocked plot is handled without falling through to block placement');
assert.equal(hoeWorldBlocks.get('7,8,3'), hoeBlocks.DIRT, 'a blocked plot remains unchanged');
assert.equal(hoeState.inventory.slots[0].durability, durabilityBeforeBlockedTill, 'a blocked plot consumes no durability');
assert.deepEqual(hoeMessages.at(-1), ['请先清理这片土地上方的方块', undefined], 'blocked tilling explains the obstruction');
hoeState.target = { type: 'block', id: hoeBlocks.DIRT, x: 8, y: 8, z: 3 };
hoeWorldBlocks.set('8,8,3', hoeBlocks.DIRT);
hoeWorldBlocks.set('8,9,3', hoeBlocks.AIR);
hoeState.inventory.slots[0].durability = 1;
assert.equal(useHoe(), true, 'the final durability still performs the till');
assert.equal(hoeState.inventory.slots[0], null, 'a broken hoe is removed from the selected slot');
assert.ok(hoeMessages.some(([message, type]) => message === '木锄已损坏' && type === 'error'), 'breaking the hoe reports tool damage');
hoeState.inventory.slots[0] = { id: 'wooden_hoe', count: 1, durability: 1 };
hoeState.mode = 'creative';
assert.equal(useHoe(), true, 'creative-mode hoes can till');
assert.equal(hoeState.inventory.slots[0].durability, 1, 'creative-mode tilling does not consume durability');
hoeState.inventory.slots[0] = { id: 'stone_pickaxe', count: 1, durability: 10 };
assert.equal(useHoe(), false, 'non-hoe tools never till soil');
assert.match(source, /if \(useHoe\(\)\) return true;/, 'right-click interaction tries hoe tilling before seed planting');
assert.match(html, /手持锄头右键泥土或草方块可开垦耕地/, 'the help text explains how to create farmland');

const wheatBreakSection = source.slice(source.indexOf('function chestKeyForBlock'), source.indexOf('function blockIntersectsPlayer'));
function runWheatBreak(targetId, { mode = 'survival', mature = true, random = 0.99 } = {}) {
  const drops = [];
  const wheatBreakState = {
    mode,
    target: { type: 'block', id: targetId, x: 4, y: 8, z: 3 },
    world: {
      quest: { quests: {} },
      getBlock(x, y, z) { return x === 4 && y === 9 && z === 3 ? 27 : 0; },
      setBlock() { return true; },
      isCropMature() { return mature; },
    },
    inventory: { heldItem() { return null; }, slots: [null], selected: 0 },
    furnaces: new Map(), chests: new Map(), activeFurnaceKey: null, activeChestKey: null, modal: null,
    mineProgress: 0, mineTargetKey: '', saveDirty: false,
  };
  const breakWheat = new Function('state', 'BLOCK', 'BLOCKS', 'REBUILD_QUEST_ID', 'canHarvestDefinition', 'spawnParticles', 'playSound', 'spawnItemDrop', 'spillItemStack', 'closeModal', 'refreshHotbar', 'updateTarget', 'Math', `${wheatBreakSection}; return breakBlock;`)(
    wheatBreakState,
    { AIR: 0, FARMLAND: 28, WHEAT: 27, FURNACE: 21, CHEST: 25 },
    {
      27: { drop: 'wheat', dropCount: 2, extraDrops: [{ id: 'wheat_seeds', count: 1 }], color: '#c8ae4e' },
      28: { drop: 'dirt', dropCount: 1, color: '#62452f' },
    },
    'village_rebuild',
    () => true,
    () => {},
    () => {},
    (id, count) => drops.push([id, count]),
    () => {},
    () => {},
    () => {},
    () => {},
    { random: () => random },
  );
  breakWheat();
  return drops;
}
assert.deepEqual(runWheatBreak(27), [['wheat', 2], ['wheat_seeds', 1]], 'harvesting mature wheat returns crop and seed');
assert.deepEqual(runWheatBreak(27, { random: 0 }), [['wheat', 2], ['wheat_seeds', 1], ['wheat_seeds', 1]], 'a lucky survival harvest returns an extra seed for expansion');
assert.deepEqual(runWheatBreak(28), [['wheat', 2], ['wheat_seeds', 1], ['dirt', 1]], 'breaking planted farmland also returns wheat and seed');
assert.deepEqual(runWheatBreak(27, { mature: false }), [['wheat_seeds', 1]], 'seedlings return seeds without mature wheat');
assert.deepEqual(runWheatBreak(28, { mature: false }), [['wheat_seeds', 1], ['dirt', 1]], 'breaking seedling farmland still returns the seed and soil');
assert.deepEqual(runWheatBreak(27, { mode: 'creative' }), [['wheat', 2], ['wheat_seeds', 1]], 'creative wheat harvest returns both wheat and seeds');
assert.deepEqual(runWheatBreak(27, { mode: 'creative', mature: false }), [['wheat_seeds', 1]], 'creative seedling harvest returns seeds for replanting');
assert.match(source, /if \(!state\.paused && !state\.modal && !state\.survival\.dead\) \{\s*if \(state\.world\?\.updateCrops\(delta\)\) state\.saveDirty = true;/, 'active frames advance and persist crop growth while paused, modal and death frames stop');
assert.match(source, /if \(state\.world\?\.updateCane\(delta\)\) state\.saveDirty = true;/, 'active frames advance and persist sugarcane growth');
assert.match(source, /caneBaseY < target\.y[\s\S]*?setBlock\(target\.x, caneBaseY, target\.z, BLOCK\.SUGARCANE, \{ caneGrowth: 0 \}\)/, 'harvesting upper cane leaves the base and resets its regrowth');
assert.match(source, /const cropMature = cropStage && state\.world\.isCropMature\(target\.x, cropY, target\.z\);[\s\S]*?setBlock\(target\.x, target\.y, target\.z, BLOCK\.AIR\)/, 'crop maturity is captured before removing its growth state');
assert.match(source, /Math\.abs\(event\.movementX\) > maxMovement/, 'pointer-lock movement spikes are ignored');

const foodFunction = source.slice(source.indexOf('function useSelectedFood'), source.indexOf('function pickBlock'));
const foodState = {
  survival: createSurvivalState({ health: 10, hunger: 10 }),
  inventory: {
    slots: [{ id: 'bread', count: 2, durability: null }], selected: 0,
    consumeSelected() { this.slots[this.selected].count--; if (this.slots[this.selected].count <= 0) this.slots[this.selected] = null; },
    addItem(id, count) { const stack = this.slots.find((entry) => entry?.id === id); if (stack) stack.count += count; else this.slots.push({ id, count, durability: null }); return 0; },
  },
  saveDirty: false,
};
const foodMessages = [];
const useSelectedFood = new Function('state', 'ITEMS', 'eatFood', 'healSurvival', 'toast', 'refreshHotbar', 'renderInventory', 'playSound', `${foodFunction}; return useSelectedFood;`)(
  foodState, ITEMS, eatFood, healSurvival,
  (message) => foodMessages.push(message), () => {}, () => {}, () => {},
);
assert.equal(useSelectedFood(), true, 'selected bread can be eaten');
assert.equal(foodState.survival.hunger, 16, 'bread restores six hunger');
assert.equal(foodState.survival.health, 11, 'eating bread immediately heals one health');
assert.equal(foodState.inventory.slots[0].count, 1, 'eating consumes exactly one bread');
assert.equal(foodState.saveDirty, true, 'eating is marked for persistence');
assert.equal(useSelectedFood(), false, 'the eating cooldown blocks immediate repeat consumption');
assert.equal(foodState.inventory.slots[0].count, 1, 'a rejected second eat consumes nothing');
foodState.survival.eatCooldown = 0;
foodState.survival.hunger = 10;
foodState.inventory.slots[0] = { id: 'mushroom_stew', count: 1, durability: null };
assert.equal(useSelectedFood(), true, 'mushroom stew can be eaten');
assert.equal(foodState.inventory.slots.find((stack) => stack?.id === 'bowl')?.count, 1, 'eating stew returns its bowl');

const shearSection = source.slice(source.indexOf('function dropSheepLoot'), source.indexOf('function feedSheep'));
const shearState = {
  inventory: { slots: [{ id: 'shears', count: 1, durability: 10 }], selected: 0, addItem: () => 0, damageStack: damageTestStack },
  saveDirty: false,
};
const shearRuntime = new Function('state', 'player', 'sheepManager', 'spawnItemDrop', 'spillItemStack', 'refreshHotbar', 'playSound', 'toast', `${shearSection}; return shearSheep;`)(
  shearState, { position: new THREE.Vector3() }, { shear: () => 2 }, () => {}, () => {}, () => {}, () => {}, () => {},
);
shearRuntime({});
assert.equal(shearState.inventory.slots[0].durability, 9, 'shearing consumes one shears durability');
assert.equal(shearState.saveDirty, true, 'shearing is marked for persistence');

const transferFunctions = source.slice(source.indexOf('function transferStack'), source.indexOf('function takeCraftOutput'));
const armorState = { inventory: { armor: [null, null, null, null], cursor: { id: 'bread', count: 3, durability: null } } };
const armorMessages = [];
const armorTransfer = new Function('state', 'ITEMS', 'toast', `${transferFunctions}; return { transferStack, transferArmor };`)(
  armorState, ITEMS, (message) => armorMessages.push(message),
);
armorTransfer.transferArmor(0);
assert.equal(armorState.inventory.armor[0], null, 'non-armor items cannot enter an armor slot');
assert.equal(armorState.inventory.cursor.count, 3, 'rejected armor placement preserves the cursor stack');
armorState.inventory.cursor = { id: 'iron_boots', count: 1, durability: 197 };
armorTransfer.transferArmor(0);
assert.equal(armorState.inventory.armor[0], null, 'armor cannot enter the wrong equipment slot');
armorTransfer.transferArmor(3);
assert.deepEqual(armorState.inventory.armor[3], { id: 'iron_boots', count: 1, durability: 197 }, 'matching armor enters its own slot with durability');
assert.equal(armorState.inventory.cursor, null, 'successful armor placement clears the cursor');

const monsterInputState = { gameStarted: true, paused: false, modal: null, survival: { dead: false }, fishing: { active: false }, ridingBoat: null, inventory: { heldItem: () => null }, mining: false, mineProgress: 0, mineTargetKey: '', target: { type: 'monster' } };
let monsterInputAttacks = 0;
const monsterInput = new Function('state', 'requestPointerLock', 'interactBlock', 'placeBlock', 'pickBlock', 'attackMonster', 'useSelectedFood', 'startBowCharge', 'openMap', 'activeShieldStack', 'BLOCKS', 'toast', `return ${canvasMouseCallback};`)(
  monsterInputState, () => {}, () => false, () => {}, () => {},
  () => { monsterInputAttacks++; return true; }, () => false, () => false, () => {}, () => null, {}, () => {},
);
monsterInput({ button: 0, preventDefault() {} });
assert.equal(monsterInputAttacks, 1, 'left-clicking a targeted monster attacks it');
assert.equal(monsterInputState.mining, false, 'monster attacks never start block mining');
monsterInputState.target.type = 'animal';
monsterInput({ button: 0, preventDefault() {} });
assert.equal(monsterInputAttacks, 2, 'left-clicking a targeted animal performs melee combat');

const attackFunction = source.slice(source.indexOf('function attackMonster'), source.indexOf('function hurtPlayer'));
const attackState = {
  mode: 'survival', survival: { dead: false },
  target: { type: 'monster', distance: 2, entity: { position: new THREE.Vector3(0, 0, -2) } },
  inventory: {
    heldItem: () => ITEMS.stone_sword, selected: 0,
    slots: [{ id: 'stone_sword', count: 1, durability: 132 }],
    damageStack: damageTestStack,
  },
};
const attackHits = [];
const attackMessages = [];
const attackPlayer = { position: new THREE.Vector3(), attackTimer: 0 };
const attackCamera = { position: new THREE.Vector3(), getWorldDirection(direction) { direction.set(0, 0, -1); } };
const attackRuntime = new Function('state', 'player', 'camera', 'monsterManager', 'sheepManager', 'chickenManager', 'cowManager', 'MONSTER', 'ITEMS', 'raycasterDirection', 'spawnParticles', 'playSound', 'toast', 'refreshHotbar', 'updateTarget', `${attackFunction}; return attackMonster;`)(
  attackState, attackPlayer, attackCamera,
  { raycast: () => ({ type: 'monster', entity: { position: new THREE.Vector3() } }), hit(entity, damage) { attackHits.push(damage); return { applied: damage, died: false }; } },
  { raycast: () => null },
  { raycast: () => null },
  { raycast: () => null },
  { name: '荒野腐尸' }, ITEMS, new THREE.Vector3(), () => {}, () => {}, (message) => attackMessages.push(message), () => {}, () => {},
);
assert.equal(attackRuntime(), true, 'a stone sword can damage a targeted monster');
assert.deepEqual(attackHits, [6], 'the held sword supplies its defined damage');
assert.equal(attackState.inventory.slots[0].durability, 131, 'attacking consumes one sword durability');
assert.equal(attackRuntime(), false, 'the attack cooldown prevents repeated sword swings');
attackPlayer.attackTimer = 0;
attackState.target = { type: 'block', id: 1, x: 0, y: 0, z: -1, distance: 1 };
assert.equal(attackRuntime(), false, 'a wall selected by the reticle blocks melee even if an entity raycast would reach behind it');
assert.deepEqual(attackHits, [6], 'the hidden monster receives no damage through the wall');

const villageHelperSection = source.slice(source.indexOf('function activeTraderVillage'), source.indexOf('function questReturnLabel'));
const villageHelperRuntime = new Function('state', 'getVillageQuestVillage', `${villageHelperSection}; return { activeTraderVillage, isVillageQuestVillage };`)(
  { activeTraderKey: '2,3:0', world: { getVillage: (x, z) => ({ key: `${x},${z}`, x: 149, z: 243 }) } },
  (quest) => quest?.quests?.repair_village_mine?.village || null,
);
assert.deepEqual(villageHelperRuntime.activeTraderVillage(), { key: '2,3', x: 149, z: 243 }, 'the issuing trader resolves to their actual village');
assert.equal(villageHelperRuntime.isVillageQuestVillage({ quests: { repair_village_mine: { village: { x: 73, z: 25 } } } }, { x: 149, z: 243 }), false, 'an external village is not treated as the quest village');
const externalQuestState = {
  world: { quest: { quests: { village_rebuild: { worldChanges: { facility: null } } }, activeId: 'village_rebuild', log: [] } },
  inventory: { countItem: () => { throw new Error('external delivery must not inspect or consume materials'); } },
  furnaces: new Map(), day: 2, saveDirty: false,
};
const externalQuestRuntime = new Function('state', 'activeTraderVillage', 'getVillageQuestVillage', 'isVillageQuestVillage', 'questReturnLabel', 'toast', 'playSound', 'renderTrade', 'refreshHotbar', 'refreshHud', `${source.slice(source.indexOf('function executeVillageQuest'), source.indexOf('function notifyVillageQuestEvent'))}; return executeVillageQuest;`)(
  externalQuestState, () => ({ x: 149, z: 243 }), () => ({ x: 73, z: 25 }), () => false, () => '请返回任务村庄', (message) => externalQuestState.message = message,
  () => {}, () => {}, () => {}, () => {},
);
externalQuestRuntime('complete');
assert.match(externalQuestState.message, /返回任务村庄/, 'external delivery is rejected with a return-village instruction');
assert.equal(externalQuestState.saveDirty, false, 'rejected external delivery changes no quest or building state');

const targetFunction = source.slice(source.indexOf('function updateTarget()'), source.indexOf('function miningKey'));
const targetState = { world: null, gameStarted: true, paused: false, modal: null, mode: 'survival' };
const targetCamera = { position: new THREE.Vector3(), getWorldDirection(direction) { direction.set(0, 0, -1); } };
const targetSelection = { visible: false, position: new THREE.Vector3() };
const targetRuntime = new Function('state', 'camera', 'raycasterDirection', 'monsterManager', 'sheepManager', 'chickenManager', 'cowManager', 'boatManager', 'minecartManager', 'selectionBox', 'crackMesh', 'updateTargetInfo', `${targetFunction}; return updateTarget;`)(
  targetState, targetCamera, new THREE.Vector3(0, 0, -1),
  { raycast: () => ({ type: 'monster', distance: 4, entity: { position: new THREE.Vector3() } }) },
  { raycast: () => ({ type: 'animal', distance: 2, entity: { species: 'sheep', position: new THREE.Vector3() } }) },
  { raycast: () => null }, { raycast: () => null }, { raycast: () => null }, { raycast: () => null },
  targetSelection, { visible: false }, () => {},
);
targetState.world = { raycast: () => ({ type: 'block', distance: 3, x: 0, y: 0, z: -3, id: 1 }), raycastVillager: () => null };
targetRuntime();
assert.equal(targetState.target.type, 'animal', 'the nearer sheep is selected when both sheep and monster are in the reticle');
targetState.world.raycast = () => ({ type: 'block', distance: 1, x: 0, y: 0, z: -1, id: 1 });
targetRuntime();
assert.equal(targetState.target.type, 'block', 'the nearer wall hides both animals and monsters from the reticle');

const bowSection = source.slice(source.indexOf('function startBowCharge'), source.indexOf('function attackMonster'));
const bowShots = [];
const bowState = {
  gameStarted: true, paused: false, modal: null, mode: 'survival', survival: { dead: false }, bowCharging: true, bowCharge: 1, saveDirty: false,
  inventory: { heldItem: () => ITEMS.bow, countItem: () => 5, removeItem(id, count) { this.arrows -= count; }, arrows: 5, slots: [{ id: 'bow', durability: 385 }], selected: 0, damageStack: damageTestStack },
};
const bowCamera = { position: new THREE.Vector3(), getWorldDirection(direction) { direction.set(0, 0, -1); } };
const bowRuntime = new Function('state', 'player', 'camera', 'arrowManager', 'ITEMS', 'raycasterDirection', 'refreshHotbar', 'playSound', 'toast', `${bowSection}; return { startBowCharge, releaseBow };`)(
  bowState, { attackTimer: 0 }, bowCamera, { shoot(...args) { bowShots.push(args); } }, ITEMS, new THREE.Vector3(), () => {}, () => {}, () => {},
);
assert.equal(bowRuntime.releaseBow(), true, 'releasing a charged bow fires an arrow');
assert.equal(bowShots.length, 1);
assert.equal(bowShots[0][3].damage, 8, 'a fully charged bow deals eight damage');
assert.equal(bowState.inventory.arrows, 4, 'firing consumes one arrow');
assert.equal(bowState.inventory.slots[0].durability, 384, 'firing consumes one bow durability');
assert.equal(bowRuntime.releaseBow(), false, 'the bow cannot fire again without a new charge');

const shieldSection = source.slice(source.indexOf('function activeShieldStack'), source.indexOf('function killPlayer'));
const shieldState = {
  mode: 'survival', survival: { dead: false }, shieldBlocking: true, saveDirty: false,
  inventory: { slots: [{ id: 'shield', durability: 336 }], selected: 0, offhand: null, armorDefense: () => 0, protectionLevel: () => 0, damageArmor() {}, damageStack: damageTestStack },
};
const shieldCamera = { getWorldDirection(direction) { direction.set(0, 0, -1); } };
const shieldRuntime = new Function('state', 'player', 'camera', 'raycasterDirection', 'damageSurvival', 'spawnParticles', 'playSound', 'toast', 'refreshHotbar', 'killPlayer', `${shieldSection}; return hurtPlayer;`)(
  shieldState, { position: new THREE.Vector3() }, shieldCamera, new THREE.Vector3(),
  (survival, amount) => { survival.health -= amount; return { applied: amount, died: false }; },
  () => {}, () => {}, () => {}, () => {}, () => {},
);
assert.equal(shieldRuntime(4, '近战攻击', new THREE.Vector3(0, 0, -2)).applied, 0, 'a raised shield blocks damage from the front');
assert.equal(shieldState.inventory.slots[0].durability, 335, 'blocking consumes shield durability');
assert.equal(shieldRuntime(4, '背后攻击', new THREE.Vector3(0, 0, 2)).applied, 4, 'attacks from behind still damage the player');
assert.match(source, /onAttack: \(damage, source\) => hurtPlayer\(damage, MONSTER\.name, source\)/, 'monster attacks pass a text reason and vector source into shield damage handling');
const armorDamageState = { mode: 'survival', survival: { health: 20, dead: false }, shieldBlocking: false, saveDirty: false, inventory: { armorDefense: () => 6, protectionLevel: () => 0, damageArmor() { this.worn = true; } } };
const armorDamageRuntime = new Function('state', 'player', 'camera', 'raycasterDirection', 'damageSurvival', 'spawnParticles', 'playSound', 'toast', 'killPlayer', `${shieldSection}; return hurtPlayer;`)(
  armorDamageState, { position: new THREE.Vector3() }, { getWorldDirection() {} }, new THREE.Vector3(),
  (survival, amount) => { survival.health -= amount; return { applied: amount, died: false }; },
  () => {}, () => {}, () => {}, () => {},
);
assert.equal(armorDamageRuntime(3, '腐尸攻击').applied, 2, 'iron chest armor reduces melee damage proportionally instead of negating it');
assert.equal(armorDamageState.inventory.worn, true, 'armor wears whenever reduced damage is applied');

const deathFunctions = source.slice(source.indexOf('function findSafeStandingPoint'), source.indexOf('function returnToRespawn'));
const deathDrops = [];
const deathState = {
  mode: 'survival', survival: createSurvivalState({ deaths: 2 }), deathLocation: null,
  inventory: {
    slots: [{ id: 'bread', count: 3, durability: null }, { id: 'stone_sword', count: 1, durability: 90 }],
    offhand: null, armor: [{ id: 'iron_helmet', count: 1, durability: 100 }, null, null, null], cursor: null,
    armorDefense: () => 2, protectionLevel: () => 0, damageArmor() {}, clearForRespawn() { this.slots.fill(null); this.armor.fill(null); this.offhand = null; this.cursor = null; },
  },
  craftSlots: [null, null, null], mining: true, modal: null, paused: false, saveDirty: false,
};
const deathUi = { death: { classList: { add() {}, remove() {} } } };
const deathPlayer = { position: new THREE.Vector3(12.5, 40, -8.5), attackTimer: 0 };
const deathRuntime = new Function('state', 'player', 'ui', 'createSurvivalState', 'damageSurvival', 'spawnItemDrop', 'spawnParticles', 'playSound', 'toast', 'refreshHotbar', 'refreshHud', 'boatManager', 'createFishingState', 'bobberMesh', 'fishingLine', 'document', '$', 'BLOCK', 'WORLD_HEIGHT', 'THREE', 'requestPointerLock', `${deathFunctions}; return { hurtPlayer, killPlayer, respawnPlayer };`)(
  deathState, deathPlayer, deathUi, createSurvivalState, (survival, amount, options) => {
    survival.health = Math.max(0, survival.health - amount);
    const died = survival.health === 0;
    survival.dead = died;
    return { applied: amount, died };
  },
  (id, count, x, y, z, durability) => {
    const drop = { id, count, x, y, z, durability, velocity: new THREE.Vector3() };
    deathDrops.push(drop);
    return drop;
  },
  () => {}, () => {}, () => {}, () => {}, () => {}, { occupiedId: null }, createFishingState, { visible: false }, { visible: false }, { pointerLockElement: null },
  () => ({ classList: { add() {} } }), { WATER: 26 }, 96, THREE, () => {},
);
const lethalResult = deathRuntime.hurtPlayer(30, '荒野腐尸的攻击');
assert.equal(lethalResult.died, true, 'lethal damage reports death');
assert.equal(deathState.modal, 'death', 'lethal damage opens the death screen');
assert.equal(deathState.survival.deaths, 3, 'the death counter increments');
assert.equal(deathDrops.length, 3, 'inventory, offhand, armor, cursor and craft contents all drop on death');
assert.equal(deathState.inventory.slots.every((stack) => stack === null), true, 'death clears the inventory after creating drops');
assert.deepEqual(deathState.deathLocation, { x: 12.5, y: 40, z: -8.5 }, 'the exact death location is retained');
deathRuntime.hurtPlayer(30, '荒野腐尸的攻击');
assert.equal(deathDrops.length, 3, 'repeated lethal damage cannot duplicate death drops');
deathState.world = {
  getSpawn: () => ({ x: 0.5, y: 50, z: 0.5 }),
  canPlayerFit: () => true,
  getBlock: () => 0,
  isSolid: (x, y, z) => y === 49,
  updateChunks() {},
};
deathRuntime.respawnPlayer();
assert.equal(deathState.survival.dead, false, 'respawn restores a living survival state');
assert.equal(deathState.survival.deaths, 3, 'respawn preserves the death counter');
assert.deepEqual({ x: deathPlayer.position.x, y: deathPlayer.position.y, z: deathPlayer.position.z }, { x: 0.5, y: 50, z: 0.5 }, 'without a bed the player respawns at world spawn');
assert.equal(deathState.modal, null, 'respawn closes the death screen');
assert.equal(deathDrops.length, 3, 'respawn leaves death loot in the world for recovery');

const doorFunction = source.slice(source.indexOf('function toggleDoor'), source.indexOf('function useSelectedFood'));
let doorOpen = true;
let doorToggles = 0;
const doorState = { world: { toggleDoor() { doorOpen = !doorOpen; doorToggles++; }, getDoorState: () => ({ open: doorOpen }) }, saveDirty: false };
const doorMessages = [];
const toggleDoor = new Function('state', 'player', 'collidesPlayer', 'toast', 'playSound', `${doorFunction}; return toggleDoor;`)(
  doorState, { position: new THREE.Vector3() }, () => false, (message) => doorMessages.push(message), () => {},
);
toggleDoor(2, 3, 4);
assert.equal(doorOpen, false, 'right-click interaction closes an open door');
assert.equal(doorState.saveDirty, true, 'door state is marked for persistence');
doorOpen = true;
doorToggles = 0;
const trappedDoor = new Function('state', 'player', 'collidesPlayer', 'toast', 'playSound', `${doorFunction}; return toggleDoor;`)(
  doorState, { position: new THREE.Vector3() }, () => true, (message) => doorMessages.push(message), () => {},
);
trappedDoor(2, 3, 4);
assert.equal(doorToggles, 2, 'closing a door on the player reopens it immediately');
assert.equal(doorOpen, true, 'the player cannot be trapped inside a closing door');

const bucketFunction = source.slice(source.indexOf('function useBucket'), source.indexOf('function interactBlock'));
const bucketBlocks = new Map([['1,80,2', 0], ['2,80,2', 3]]);
const bucketState = {
  inventory: { slots: [{ id: 'water_bucket', count: 1, durability: null }], selected: 0 },
  target: { type: 'block', id: 3, x: 2, y: 80, z: 2, previous: { x: 1, y: 80, z: 2 } },
  world: {
    inBounds: () => true,
    getBlock: (x, y, z) => bucketBlocks.get(`${x},${y},${z}`) ?? 0,
    setBlock(x, y, z, id) { bucketBlocks.set(`${x},${y},${z}`, id); return true; },
  },
  saveDirty: false,
};
const bucketMessages = [];
const useBucket = new Function('state', 'BLOCK', 'blockIntersectsPlayer', 'toast', 'playSound', 'refreshHotbar', 'updateTarget', `${bucketFunction}; return useBucket;`)(
  bucketState, { AIR: 0, WATER: 6 }, () => false, (message) => bucketMessages.push(message), () => {}, () => {}, () => {},
);
assert.equal(useBucket(), true, 'a water bucket interacts with its targeted adjacent voxel');
assert.equal(bucketBlocks.get('1,80,2'), BLOCK.WATER, 'pouring places water in the adjacent air voxel');
assert.equal(bucketState.inventory.slots[0].id, 'bucket', 'pouring leaves an empty bucket without consuming the slot');
assert.equal(useBucket(), true, 'an empty bucket can collect the placed water');
assert.equal(bucketBlocks.get('1,80,2'), BLOCK.AIR, 'collecting removes the water source voxel');
assert.equal(bucketState.inventory.slots[0].id, 'water_bucket', 'collecting restores the water bucket');
assert.equal(bucketState.saveDirty, true, 'bucket interactions are persisted');
bucketState.target.previous = { x: 3, y: 80, z: 2 };
bucketBlocks.set('3,80,2', BLOCK.STONE);
assert.equal(useBucket(), true, 'pouring toward an occupied voxel is handled without placing water');
assert.equal(bucketState.inventory.slots[0].id, 'water_bucket', 'rejected pouring preserves the water bucket');
assert.match(source, /if \(state\.world\?\.updateSaplings\(delta\)\) state\.saveDirty = true;/, 'active frames advance and persist sapling growth');
assert.match(source, /state\.world\.updateSaplings\(skippedSeconds\);/, 'sleep advances sapling growth by the skipped duration');

const repairSection = source.slice(source.indexOf('function repairHeldEquipment'), source.indexOf('function executeVillageQuest'));
const repairInventory = new Inventory();
repairInventory.slots.fill(null);
repairInventory.slots[0] = { id: 'iron_sword', count: 1, durability: 12, enchantments: { efficiency: 2 } };
repairInventory.addItem('iron_ingot', 1);
repairInventory.addItem('cobblestone', 2);
const repairState = { inventory: repairInventory };
const repairHeldEquipment = new Function('state', 'ITEMS', `${repairSection}; return repairHeldEquipment;`)(repairState, ITEMS);
assert.equal(repairHeldEquipment().ok, true);
assert.equal(repairInventory.slots[0].durability, 251, 'blacksmith repair restores the actual held sword to 251/251');
assert.deepEqual(repairInventory.slots[0].enchantments, { efficiency: 2 }, 'blacksmith repair preserves enchantments');
assert.equal(repairInventory.countItem('iron_ingot'), 0);
assert.equal(repairInventory.countItem('cobblestone'), 0, 'successful repair consumes exactly one ingot and two cobblestones');
assert.equal(repairHeldEquipment().ok, false, 'a fully repaired item cannot consume materials again');

console.log('Main integration tests passed: saves, interactions, commissions, creative tools, dragging, furnaces, crop and sugarcane conservation, cows, boats, fishing, shield input, proportional armor, isolated enchantments, camera filtering, survival, combat, death drops/respawn, two-voxel doors, finite bucket water, sneak edge safety and navigation toggles.');
