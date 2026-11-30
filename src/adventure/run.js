import { CHARACTERS, MAP_ID, MAP_VERSION, MERCHANT_STOCK, TALENTS, UPGRADES, WEAPONS, EXPEDITION_MAPS, ROUTE_THEME_VERSION, isSafeZone } from './config.js';
import { Rng, createRunSeed } from './rng.js';
import { createMaterials } from './crafting.js';
import { MAP_BOUNDS } from './chapter.js';
import { loadSharedInventory, saveSharedInventory, addSharedItem } from '../shared-inventory.js';

export const ROOM_IDS = Object.freeze(['camp', 'rail_a', 'rail_b', 'mine', 'dock', 'woodland', 'quarry']);
export const MAX_PLACED_BLOCKS = 2048;
export const MAX_MINED_BLOCKS = 2048;
const CHEST_ANCHORS = Object.freeze(['camp_cache', 'rail_cache', 'mine_cache', 'dock_cache', 'side_cache']);
const ELITE_ANCHORS = Object.freeze(['rail_a', 'mine']);
const MERCHANT_ANCHORS = Object.freeze(['rail_a', 'rail_b']);
const MAX_REWARD_SOURCES = 32;
const EXHAUSTED_REWARD_COINS = 20;

function restoreMinedBlocks(data) {
  if (!Array.isArray(data)) return [];
  const points = [];
  const seen = new Set();
  for (const point of data) {
    if (!Array.isArray(point) || point.length !== 3 || !point.every(Number.isSafeInteger)) continue;
    const [x, y, z] = point;
    if ((Math.abs(x) <= 18 && z >= -24 && z <= 136) || x < MAP_BOUNDS.minX || x > MAP_BOUNDS.maxX
        || y < 44 || y > 90 || z < MAP_BOUNDS.minZ || z > MAP_BOUNDS.maxZ) continue;
    const key = `${x},${y},${z}`;
    if (seen.has(key)) continue;
    points.push(point);
    seen.add(key);
    if (points.length >= MAX_MINED_BLOCKS) break;
  }
  return points;
}

export function createMeta() {
  return {
    version: 1,
    talentPoints: 0,
    shards: 0,
    talents: { vitality: 0, power: 0, mobility: 0, recovery: 0, fortune: 0 },
    unlocks: [],
    lifetime: { runs: 0, wins: 0, deaths: 0, kills: 0, bestMs: null },
    lastSettlementId: null,
  };
}

export function restoreMeta(data) {
  const meta = createMeta();
  if (!data || data.version !== 1) return meta;
  meta.talentPoints = Math.max(0, Math.floor(Number(data.talentPoints) || 0));
  meta.shards = Math.max(0, Math.floor(Number(data.shards) || 0));
  for (const id of Object.keys(TALENTS)) meta.talents[id] = Math.max(0, Math.min(TALENTS[id].maxRank, Math.floor(Number(data.talents?.[id]) || 0)));
  meta.unlocks = Array.isArray(data.unlocks) ? [...new Set(data.unlocks.filter((id) => typeof id === 'string'))].slice(0, 32) : [];
  meta.lifetime = { ...meta.lifetime, ...(data.lifetime && typeof data.lifetime === 'object' ? data.lifetime : {}) };
  meta.lastSettlementId = typeof data.lastSettlementId === 'string' ? data.lastSettlementId : null;
  return meta;
}

export function getUnlocks(meta) {
  const unlocks = new Set(meta.unlocks || []);
  for (const talent of Object.values(TALENTS)) {
    if (talent.unlock && (meta.talents?.[talent.id] || 0) >= talent.unlockRank) unlocks.add(talent.unlock);
  }
  return unlocks;
}

function baseStats(meta) {
  return {
    meleeDamage: 1 + (meta.talents?.power || 0) * 0.05,
    rangedDamage: 1 + (meta.talents?.power || 0) * 0.05,
    crystalDamage: 1 + (meta.talents?.power || 0) * 0.05,
    bossDamage: 1,
    pierce: 0,
    reloadSpeed: 1,
    cooldown: 1,
    healBonus: 0,
    moveSpeed: 1 + (meta.talents?.mobility || 0) * 0.04,
    healing: 1 + (meta.talents?.recovery || 0) * 0.08,
    coinBonus: 1 + (meta.talents?.fortune || 0) * 0.1,
  };
}

export function createRun(characterId = 'aolan', meta = createMeta(), seed = createRunSeed(), routeId = 'mine_line') {
  const character = CHARACTERS[characterId] || CHARACTERS.aolan;
  const route = EXPEDITION_MAPS[routeId] || EXPEDITION_MAPS.mine_line;
  const rng = new Rng(seed);
  const unlocks = getUnlocks(meta);
  const chests = rng.shuffle(CHEST_ANCHORS, 'layout').slice(0, 4).map((id) => ({ id, opened: false, reward: rng.pick(['coins', 'ammo', 'heal', 'upgrade'], `chest-${id}`) }));
  const run = {
    version: 1,
    mapId: MAP_ID,
    mapVersion: MAP_VERSION,
    themeVersion: ROUTE_THEME_VERSION,
    routeId: route.id,
    routeName: route.name,
    levelOffset: route.levelOffset,
    id: `run-${seed}`,
    seed,
    status: 'active',
    elapsedMs: 0,
    rng: rng.toJSON(),
    characterId: character.id,
    hp: character.maxHp + (meta.talents?.vitality || 0) * 12,
    maxHp: character.maxHp + (meta.talents?.vitality || 0) * 12,
    shield: 0,
    energy: 100,
    coins: 0,
    shards: 0,
    relicFragments: 0,
    ammoReserve: 36,
    repairKits: 4,
    medkits: (meta.talents?.recovery || 0) >= 2 ? 3 : 2,
    blocks: 24,
    talents: {
      vitality: meta.talents?.vitality || 0,
      power: meta.talents?.power || 0,
      mobility: meta.talents?.mobility || 0,
      recovery: meta.talents?.recovery || 0,
      fortune: meta.talents?.fortune || 0,
    },
    materials: createMaterials(),
    bucketWater: 2,
    waterSources: [],
    waterFlows: [],
    terrainVersion: 1,
    minedBlocks: [],
    placedBlocks: [],
    merchantPurchases: {},
    weaponId: character.startingWeapon,
    offhand: null,
    rifleOwned: false,
    weapons: {
      crystal_pistol: { magazine: WEAPONS.crystal_pistol.magazine },
      crystal_rifle: { magazine: 0 },
    },
    reload: null,
    cooldowns: { skill: 0, dash: 0, swap: 0, fire: 0, offhand: 0 },
    upgrades: [],
    flags: { counterFrost: false, dashPierce: false, overflowShield: false },
    statsMods: baseStats(meta),
    progress: {
      zone: 'camp',
      checkpoint: 'camp',
      clearedRooms: [],
      spawnedRooms: [],
      valves: { upper: false, lower: false },
      water: { drained: 0, gateOpen: false, shortcutOpen: false },
      shortcut: false,
      shortcutGateOpen: false,
      suppliesClaimed: false,
      railRepairs: [],
      hanakoDefeated: false,
      bossDefeated: false,
    },
    layout: {
      eliteAnchor: rng.pick(ELITE_ANCHORS, 'layout'),
      merchantAnchor: rng.pick(MERCHANT_ANCHORS, 'layout'),
      chests,
      bossVariation: rng.pick(['shift_lanes', 'overcharge'], 'boss'),
      enemyMix: route.enemyMix || rng.pick(['rail_patrol', 'gate_wardens'], 'layout'),
      finalBoss: route.finalBoss || rng.pick(['hanako', 'colossus'], 'boss'),
      merchantStock: ['crystal_round', 'bread', 'medkit', 'bow', 'iron_sword', 'shield', 'iron_helmet', 'iron_chestplate', 'iron_leggings', 'iron_boots', ...(unlocks.has('rifle_case') ? ['rifle_case'] : [])],
    },
    pendingReward: null,
    rewardQueue: [],
    rewardSources: [],
    combat: { enemies: [], projectiles: [] },
    boss: null,
    waves: { started: false, next: 0, phase: 'countdown', countdown: 2, remaining: 0, total: 0, enemyIds: [], arena: null },
    player: null,
    stats: { kills: 0, elites: 0, chestsOpened: 0, purchases: 0, damageTaken: 0, roomsCleared: 0 },
    settlement: null,
  };
  return run;
}

export function restoreRun(data) {
  if (!data || data.version !== 1 || data.mapId !== MAP_ID || data.mapVersion !== MAP_VERSION) return null;
  const fresh = createRun(CHARACTERS[data.characterId] ? data.characterId : 'aolan', createMeta(), data.seed || createRunSeed());
  const run = {
    ...fresh,
    ...data,
    rng: Rng.restore(data.rng).toJSON(),
    characterId: CHARACTERS[data.characterId] ? data.characterId : fresh.characterId,
    themeVersion: data.themeVersion === ROUTE_THEME_VERSION ? ROUTE_THEME_VERSION : 0,
    routeId: EXPEDITION_MAPS[data.routeId] ? data.routeId : fresh.routeId,
    routeName: EXPEDITION_MAPS[data.routeId]?.name || fresh.routeName,
    levelOffset: EXPEDITION_MAPS[data.routeId]?.levelOffset ?? fresh.levelOffset,
    hp: Math.max(0, Math.min(Number(data.maxHp) || fresh.maxHp, Number(data.hp) ?? fresh.hp)),
    maxHp: Math.max(1, Number(data.maxHp) || fresh.maxHp),
    shield: Math.max(0, Number(data.shield) || 0),
    energy: Math.max(0, Number(data.energy) || 0),
    coins: Math.max(0, Math.floor(Number(data.coins) || 0)),
    shards: Math.max(0, Math.floor(Number(data.shards) || 0)),
    relicFragments: Math.max(0, Math.floor(Number(data.relicFragments) || 0)),
    ammoReserve: Math.max(0, Math.floor(Number(data.ammoReserve) || 0)),
    repairKits: Math.max(0, Math.floor(Number(data.repairKits) || 0)),
    medkits: Math.max(0, Math.floor(Number(data.medkits) || 0)),
    blocks: Math.max(0, Math.floor(Number(data.blocks) || 0)),
    materials: createMaterials(data.materials),
    bucketWater: Math.max(0, Math.min(2, Math.floor(Number(data.bucketWater) || 0))),
    waterSources: Array.isArray(data.waterSources) ? data.waterSources.filter((point) => Array.isArray(point) && point.length === 3).slice(0, 128) : [],
    waterFlows: Array.isArray(data.waterFlows) ? data.waterFlows.filter((entry) => Array.isArray(entry) && entry.length === 4).slice(0, 2048) : [],
    terrainVersion: data.terrainVersion === 0 ? 0 : 1,
    minedBlocks: restoreMinedBlocks(data.minedBlocks),
    placedBlocks: Array.isArray(data.placedBlocks) ? data.placedBlocks.filter((entry) => Array.isArray(entry) && entry.length === 4 && entry.every(Number.isSafeInteger)).slice(0, MAX_PLACED_BLOCKS) : [],
    merchantPurchases: data.merchantPurchases && typeof data.merchantPurchases === 'object' ? data.merchantPurchases : {},
    weaponId: WEAPONS[data.weaponId] ? data.weaponId : fresh.weaponId,
    offhand: typeof data.offhand === 'string' ? data.offhand : null,
    weapons: fresh.weapons,
    cooldowns: { ...fresh.cooldowns, ...(data.cooldowns && typeof data.cooldowns === 'object' ? data.cooldowns : {}) },
    upgrades: Array.isArray(data.upgrades) ? data.upgrades.filter((entry) => UPGRADES.some((upgrade) => upgrade.id === entry.id)).slice(0, 32) : [],
    flags: { ...fresh.flags, ...(data.flags && typeof data.flags === 'object' ? data.flags : {}) },
    statsMods: { ...fresh.statsMods, ...(data.statsMods && typeof data.statsMods === 'object' ? data.statsMods : {}) },
    talents: { ...fresh.talents, ...(data.talents && typeof data.talents === 'object' ? data.talents : {}) },
    progress: {
      ...fresh.progress,
      ...(data.progress && typeof data.progress === 'object' ? data.progress : {}),
      valves: { ...fresh.progress.valves, ...(data.progress?.valves || {}) },
      water: { ...fresh.progress.water, ...(data.progress?.water || {}) },
      shortcutGateOpen: data.progress?.shortcutGateOpen === true,
      suppliesClaimed: data.progress?.suppliesClaimed === true,
      hanakoDefeated: data.progress?.hanakoDefeated === true,
    },
    layout: { ...fresh.layout, ...(data.layout && typeof data.layout === 'object' ? data.layout : {}) },
    pendingReward: null,
    rewardQueue: [],
    rewardSources: [],
    combat: data.combat && typeof data.combat === 'object' ? data.combat : fresh.combat,
    boss: data.boss && typeof data.boss === 'object' ? data.boss : null,
    waves: data.waves && typeof data.waves === 'object' ? {
      ...fresh.waves,
      ...data.waves,
      next: Math.max(0, Math.floor(Number(data.waves.next) || 0)),
      countdown: Math.max(0, Number(data.waves.countdown) || 0),
      remaining: Math.max(0, Math.floor(Number(data.waves.remaining) || 0)),
      total: Math.max(0, Math.floor(Number(data.waves.total) || 0)),
      enemyIds: Array.isArray(data.waves.enemyIds) ? data.waves.enemyIds.filter((id) => typeof id === 'string').slice(0, 64) : [],
      phase: ['countdown', 'active', 'done'].includes(data.waves.phase) ? data.waves.phase : 'countdown',
    } : fresh.waves,
    player: data.player && typeof data.player === 'object' ? data.player : null,
    stats: { ...fresh.stats, ...(data.stats && typeof data.stats === 'object' ? data.stats : {}) },
    settlement: data.settlement && typeof data.settlement === 'object' ? data.settlement : null,
  };
  const requiredStock = ['crystal_round', 'bread', 'medkit', 'bow', 'iron_sword', 'shield', 'iron_helmet', 'iron_chestplate', 'iron_leggings', 'iron_boots'];
  const savedStock = Array.isArray(data.layout?.merchantStock) ? data.layout.merchantStock : [];
  run.layout.merchantStock = [...new Set([...savedStock, ...requiredStock])].filter((id) => MERCHANT_STOCK.some((stock) => stock.id === id));
  run.rifleOwned = data.rifleOwned === true || Number(run.merchantPurchases.rifle_case) > 0;
  for (const id of Object.keys(run.weapons)) {
    if (!isWeaponOwned(run, id)) continue;
    const magazine = Number(data.weapons?.[id]?.magazine);
    run.weapons[id].magazine = Number.isFinite(magazine)
      ? Math.max(0, Math.min(WEAPONS[id].magazine, Math.floor(magazine)))
      : WEAPONS[id].magazine;
  }
  if (!isWeaponOwned(run, run.weaponId)) run.weaponId = fresh.weaponId;
  if (!run.reload || WEAPONS[run.reload.weaponId]?.kind !== 'gun' || !isWeaponOwned(run, run.reload.weaponId)) run.reload = null;
  const hasOutsideCampEnemy = Array.isArray(data.combat?.enemies) && data.combat.enemies.some((enemy) => enemy.room === 'camp' && Array.isArray(enemy.position) && !isSafeZone(enemy.position[0], enemy.position[2]));
  if (!run.progress.clearedRooms.includes('camp') && !hasOutsideCampEnemy) run.progress.spawnedRooms = run.progress.spawnedRooms.filter((room) => room !== 'camp');

  const pendingSource = rewardSource(data.pendingReward?.source);
  const savedQueue = Array.isArray(data.rewardQueue) ? data.rewardQueue : [];
  const savedSources = Array.isArray(data.rewardSources) ? data.rewardSources : [];
  run.rewardQueue = [...new Set(savedQueue.map(rewardSource).filter((source) => source && source !== pendingSource))].slice(0, MAX_REWARD_SOURCES - 1);
  run.rewardSources = [...new Set([pendingSource, ...run.rewardQueue, ...savedSources.map(rewardSource)].filter(Boolean))].slice(0, MAX_REWARD_SOURCES);
  if (pendingSource && Array.isArray(data.pendingReward.offers)) {
    const eligible = new Set(eligibleUpgrades(run).map((upgrade) => upgrade.id));
    const offers = [...new Set(data.pendingReward.offers.filter((id) => eligible.has(id)))].slice(0, 3);
    if (offers.length) run.pendingReward = { source: pendingSource, offers };
    else run.rewardQueue.unshift(pendingSource);
  }
  advanceRewardQueue(run);
  return run;
}

export function isWeaponOwned(run, weaponId) {
  return Boolean(WEAPONS[weaponId] && WEAPONS[weaponId].kind !== 'shield' && (weaponId !== 'crystal_rifle' || run?.rifleOwned === true));
}

export function addCoins(run, amount) {
  if (!run || !Number.isFinite(amount) || amount <= 0) return;
  run.coins += Math.max(1, Math.round(amount * (run.statsMods?.coinBonus || 1)));
  run.shards += Math.max(0, Math.floor(amount * (run.statsMods?.coinBonus || 1) / 20));
}

export function buyItem(run, itemId, meta) {
  const stock = MERCHANT_STOCK.find((entry) => entry.id === itemId);
  if (!stock || !run.layout.merchantStock.includes(itemId)) return { ok: false, reason: '商人没有这件商品' };
  if (stock.unlock && !getUnlocks(meta).has(stock.unlock)) return { ok: false, reason: '尚未解锁' };
  const purchased = run.merchantPurchases?.[itemId] || 0;
  if (purchased >= (stock.limit || 1)) return { ok: false, reason: '这件商品已经售罄' };
  if (run.coins < stock.cost) return { ok: false, reason: '金币不足' };
  const sharedInventory = stock.delivery === 'shared' ? loadSharedInventory() : null;
  if (sharedInventory && !sharedInventory.slots.some((slot) => !slot)) return { ok: false, reason: '共享背包已满，请先腾出空格' };
  run.coins -= stock.cost;
  run.merchantPurchases ||= {};
  run.merchantPurchases[itemId] = purchased + 1;
  run.stats.purchases++;
  if (itemId === 'crystal_round') run.ammoReserve += stock.count;
  else if (itemId === 'bread') run.hp = Math.min(run.maxHp, run.hp + 28 * (run.statsMods?.healing || 1));
  else if (itemId === 'medkit') run.medkits += stock.count;
  else if (itemId === 'rifle_case') {
    run.rifleOwned = true;
    run.weaponId = 'crystal_rifle';
    run.weapons.crystal_rifle.magazine = WEAPONS.crystal_rifle.magazine;
    run.ammoReserve += 36;
  } else if (sharedInventory) {
    try {
      const remaining = addSharedItem(sharedInventory, itemId, stock.count, stock.durability || null);
      if (remaining > 0) throw new Error('共享背包空间不足');
      saveSharedInventory(sharedInventory);
    } catch (error) {
      run.coins += stock.cost;
      run.merchantPurchases[itemId] = purchased;
      run.stats.purchases--;
      return { ok: false, reason: `购买失败，金币已恢复：${error.message}` };
    }
  }
  return { ok: true };
}

export const SELL_PRICES = Object.freeze({ planks: 1, log: 2, stone: 1, iron_ore: 4, crystal_ore: 6, relic_fragment: 5, medkit: 8, crystal_round: 1 });

export function sellItem(run, itemId, count = 1) {
  const price = SELL_PRICES[itemId];
  const amount = Math.max(1, Math.floor(Number(count) || 1));
  if (!run || !price) return { ok: false, reason: '这个物品无法出售' };
  const available = Object.hasOwn(run.materials || {}, itemId) ? run.materials[itemId] || 0
    : itemId === 'planks' ? run.blocks
      : itemId === 'crystal_round' ? run.ammoReserve
        : itemId === 'medkit' ? run.medkits
          : itemId === 'relic_fragment' ? run.relicFragments : 0;
  if (available < amount) return { ok: false, reason: '物品不足' };
  if (Object.hasOwn(run.materials || {}, itemId)) run.materials[itemId] -= amount;
  else if (itemId === 'planks') run.blocks -= amount;
  else if (itemId === 'crystal_round') run.ammoReserve -= amount;
  else if (itemId === 'medkit') run.medkits -= amount;
  else if (itemId === 'relic_fragment') run.relicFragments -= amount;
  run.coins += price * amount;
  return { ok: true, amount, total: price * amount };
}

export function openChest(run, chestId) {
  const chest = run.layout.chests.find((entry) => entry.id === chestId);
  if (!chest || chest.opened) return { ok: false, reason: '宝箱已经打开' };
  chest.opened = true;
  run.stats.chestsOpened++;
  const lucky = (run.talents?.fortune || 0) >= 2;
  if (chest.reward === 'coins') addCoins(run, lucky ? 38 : 28);
  else if (chest.reward === 'ammo') run.ammoReserve += lucky ? 24 : 16;
  else if (chest.reward === 'heal') run.hp = Math.min(run.maxHp, run.hp + (lucky ? 50 : 40) * (run.statsMods?.healing || 1));
  else if (chest.reward === 'upgrade') rollUpgradeOffers(run, `chest:${chestId}`);
  return { ok: true, reward: chest.reward };
}

function rewardSource(value) {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= 96 ? value : null;
}

function eligibleUpgrades(run) {
  return UPGRADES.filter((upgrade) => run.upgrades.filter((entry) => entry.id === upgrade.id).length < upgrade.maxRank);
}

function advanceRewardQueue(run) {
  if (run.status !== 'active' || run.pendingReward) return run.pendingReward;
  while (run.rewardQueue.length) {
    const source = run.rewardQueue.shift();
    const eligible = eligibleUpgrades(run);
    if (!eligible.length) {
      addCoins(run, EXHAUSTED_REWARD_COINS);
      continue;
    }
    const rng = Rng.restore(run.rng);
    const offers = rng.shuffle(eligible, `reward-${source}`).slice(0, 3).map((upgrade) => upgrade.id);
    run.rng = rng.toJSON();
    run.pendingReward = { source, offers };
    break;
  }
  return run.pendingReward;
}

export function rollUpgradeOffers(run, source) {
  const id = rewardSource(source);
  if (!id || run.status !== 'active' || run.rewardSources.includes(id) || run.rewardSources.length >= MAX_REWARD_SOURCES) return run.pendingReward;
  run.rewardSources.push(id);
  run.rewardQueue.push(id);
  return advanceRewardQueue(run);
}

export function chooseUpgrade(run, index) {
  if (!run.pendingReward || run.status !== 'active') return { ok: false, reason: '当前没有待选强化' };
  const id = run.pendingReward.offers[index];
  const upgrade = eligibleUpgrades(run).find((entry) => entry.id === id);
  if (!upgrade) return { ok: false, reason: '强化选择无效' };
  upgrade.apply(run);
  run.upgrades.push({ id, rank: run.upgrades.filter((entry) => entry.id === id).length + 1 });
  run.pendingReward = null;
  advanceRewardQueue(run);
  return { ok: true, upgrade };
}

export function clearRoom(run, roomId, reward = true) {
  if (!ROOM_IDS.includes(roomId) || run.progress.clearedRooms.includes(roomId)) return { ok: false, reason: '区域已经清理' };
  run.progress.clearedRooms.push(roomId);
  run.stats.roomsCleared++;
  if (reward) rollUpgradeOffers(run, roomId);
  return { ok: true };
}

export function spendTalent(meta, talentId) {
  const talent = TALENTS[talentId];
  const rank = meta.talents[talentId] || 0;
  if (!talent || rank >= talent.maxRank) return { ok: false, reason: '天赋已满级' };
  const cost = talent.cost[rank];
  if (meta.talentPoints < cost) return { ok: false, reason: '天赋点不足' };
  meta.talentPoints -= cost;
  meta.talents[talentId] = rank + 1;
  if (talent.unlock && meta.talents[talentId] >= talent.unlockRank && !meta.unlocks.includes(talent.unlock)) meta.unlocks.push(talent.unlock);
  return { ok: true };
}

export function settleRun(run, meta) {
  if (!run || run.status === 'active') return { ok: false, reason: '本局尚未结束' };
  const victory = run.status === 'victory';
  const progressPoints = Math.min(3, run.progress.clearedRooms.filter((id) => id !== 'camp').length) + Math.min(2, run.stats.elites);
  const settlement = {
    id: `${run.id}-${run.status}`,
    outcome: run.status,
    points: victory ? 6 + progressPoints : 1 + Math.floor(progressPoints / 2),
    shards: victory ? 12 + run.stats.elites * 3 : 2 + run.stats.elites,
    elapsedMs: run.elapsedMs,
    kills: run.stats.kills,
    rooms: run.progress.clearedRooms.length,
  };
  if (meta.lastSettlementId === settlement.id) {
    run.settlement = settlement;
    return { ok: true, alreadySettled: true };
  }
  run.settlement = settlement;
  meta.talentPoints += settlement.points;
  meta.shards += settlement.shards;
  meta.lifetime.runs++;
  if (victory) meta.lifetime.wins++; else meta.lifetime.deaths++;
  meta.lifetime.kills += run.stats.kills;
  if (victory && (!meta.lifetime.bestMs || run.elapsedMs < meta.lifetime.bestMs)) meta.lifetime.bestMs = run.elapsedMs;
  meta.lastSettlementId = settlement.id;
  return { ok: true, settlement };
}
