import { getWorldSave, loadWorldLibrary, saveWorld } from '../saves.js';
import { loadSharedInventory, saveSharedInventory, countSharedItem, removeSharedItem, addSharedItem } from '../shared-inventory.js';

export const HUB_KEY = 'voxel-frontier-hub-v1';
const TX_KEY = 'voxel-frontier-hub-tx-v1';
const RUN_KEY = 'voxel-frontier-adventure-run-v1';

function emptyHub() {
  return { version: 1, warehouse: { planks: 0, crystal_round: 0, medkit: 0, relic_fragment: 0 }, coins: 0, coinLedger: {}, relicLedger: {} };
}

export function loadHub() {
  try {
    const data = JSON.parse(localStorage.getItem(HUB_KEY) || 'null');
    if (data?.version !== 1) return emptyHub();
    return {
      version: 1,
      warehouse: {
        planks: Math.max(0, Math.floor(Number(data.warehouse?.planks) || 0)),
        crystal_round: Math.max(0, Math.floor(Number(data.warehouse?.crystal_round) || 0)),
        medkit: Math.max(0, Math.floor(Number(data.warehouse?.medkit) || 0)),
        relic_fragment: Math.max(0, Math.floor(Number(data.warehouse?.relic_fragment) || 0)),
      },
      coins: Math.max(0, Math.floor(Number(data.coins) || 0)),
      coinLedger: data.coinLedger && typeof data.coinLedger === 'object' ? data.coinLedger : {},
      relicLedger: data.relicLedger && typeof data.relicLedger === 'object' ? data.relicLedger : {},
    };
  } catch {
    return emptyHub();
  }
}

export function saveHub(hub) {
  localStorage.setItem(HUB_KEY, JSON.stringify(hub));
}

function readTx() {
  try { return JSON.parse(localStorage.getItem(TX_KEY) || 'null'); } catch { return null; }
}

function writeTx(tx) {
  localStorage.setItem(TX_KEY, JSON.stringify(tx));
}

function removeTx() {
  localStorage.removeItem(TX_KEY);
}

function withLock(callback) {
  if (globalThis.navigator?.locks?.request) return navigator.locks.request('voxel-frontier-hub-transaction', { mode: 'exclusive' }, callback);
  return callback();
}

export function getSurvivalInventory() {
  const library = loadWorldLibrary();
  if (!library.lastPlayedId) return null;
  const save = getWorldSave(localStorage, library.lastPlayedId);
  return save ? { id: library.lastPlayedId, save } : null;
}

export function survivalMaterials() {
  const current = getSurvivalInventory();
  const inventory = loadSharedInventory();
  return {
    log: countSharedItem(inventory, 'log'),
    iron_ore: countSharedItem(inventory, 'iron_ore'),
    diamond: countSharedItem(inventory, 'diamond'),
    relic_fragment: countSharedItem(inventory, 'relic_fragment'),
    worldId: current?.id || null,
  };
}

async function rollbackExchange(tx) {
  if (tx.worldId) {
    const current = getWorldSave(localStorage, tx.worldId);
    if (current) {
      const currentInventory = JSON.stringify(current.inventory || {});
      const beforeInventory = JSON.stringify(tx.beforeSave.inventory || {});
      const afterInventory = JSON.stringify(tx.afterSave.inventory || {});
      if (currentInventory === afterInventory) {
        const restored = JSON.parse(JSON.stringify(current));
        restored.inventory = JSON.parse(JSON.stringify(tx.beforeSave.inventory || {}));
        restored.baseRevision = current.revision;
        await saveWorld(localStorage, tx.worldId, restored);
      } else if (currentInventory !== beforeInventory) {
        throw new Error('生存存档已被其他操作修改，未自动回滚');
      }
    }
  }
  if (tx.beforeShared) saveSharedInventory(tx.beforeShared);
  saveHub(tx.beforeHub);
}

export async function recoverHubTransaction() {
  return withLock(async () => {
    const tx = readTx();
    if (!tx) return { ok: true };
    try {
      if (tx.status === 'committed') { removeTx(); return { ok: true }; }
      if (tx.type === 'exchange' || tx.type === 'recycle') await rollbackExchange(tx);
      else if (tx.type === 'claim') {
        let run = null;
        try { run = JSON.parse(localStorage.getItem(RUN_KEY) || 'null'); } catch { run = null; }
        if (run?.id === tx.runId && run.status === 'active') {
          tx.status = 'committed'; writeTx(tx); removeTx(); return { ok: true };
        }
        saveHub(tx.beforeHub);
      }
      removeTx();
      return { ok: true };
    } catch (error) {
      return { ok: false, reason: error.message };
    }
  });
}

export async function exchangeMaterial(recipeId, payment = 'barter') {
  const recovery = await recoverHubTransaction();
  if (!recovery.ok) return { ok: false, reason: '上一笔交易尚未恢复，请稍后重试' };
  return withLock(async () => {
    const recipes = {
      log: { input: 'log', count: 1, output: 'planks', amount: 4, cost: 6, label: '原木 → 木板' },
      iron_ore: { input: 'iron_ore', count: 2, output: 'crystal_round', amount: 12, cost: 14, label: '铁矿 → 晶石弹' },
      diamond: { input: 'diamond', count: 1, output: 'medkit', amount: 1, cost: 18, label: '晶矿 → 医疗晶' },
      relic_fragment: { input: 'relic_fragment', count: 3, output: 'crystal_round', amount: 18, cost: 20, label: '遗迹碎片 → 晶石弹' },
      bow: { input: 'log', count: 4, output: 'bow', amount: 1, cost: 24, durability: 385, label: '原木 → 短弓', destination: 'shared' },
      iron_sword: { input: 'iron_ore', count: 3, output: 'iron_sword', amount: 1, cost: 20, durability: 251, label: '铁矿 → 铁剑', destination: 'shared' },
      shield: { input: 'iron_ore', count: 2, output: 'shield', amount: 1, cost: 16, durability: 336, label: '铁矿 → 盾牌', destination: 'shared' },
      iron_helmet: { input: 'iron_ore', count: 3, output: 'iron_helmet', amount: 1, cost: 22, durability: 136, label: '铁矿 → 铁头盔', destination: 'shared' },
      iron_chestplate: { input: 'iron_ore', count: 5, output: 'iron_chestplate', amount: 1, cost: 30, durability: 241, label: '铁矿 → 铁胸甲', destination: 'shared' },
      iron_leggings: { input: 'iron_ore', count: 4, output: 'iron_leggings', amount: 1, cost: 26, durability: 196, label: '铁矿 → 铁护腿', destination: 'shared' },
      iron_boots: { input: 'iron_ore', count: 2, output: 'iron_boots', amount: 1, cost: 18, durability: 197, label: '铁矿 → 铁靴子', destination: 'shared' },
    };
    const recipe = recipes[recipeId];
    if (!recipe) return { ok: false, reason: '兑换配方不存在' };
    const beforeHub = loadHub();
    const beforeShared = loadSharedInventory();
    const afterHub = JSON.parse(JSON.stringify(beforeHub));
    const afterShared = JSON.parse(JSON.stringify(beforeShared));
    if (payment === 'coins') {
      if (beforeHub.coins < recipe.cost) return { ok: false, reason: '金币不足' };
      afterHub.coins -= recipe.cost;
    } else if (payment === 'barter') {
      const available = countSharedItem(beforeShared, recipe.input);
      if (available < recipe.count) return { ok: false, reason: `${recipe.input === 'relic_fragment' ? '遗迹碎片' : recipe.input === 'log' ? '原木' : recipe.input === 'iron_ore' ? '铁矿' : '晶矿'}不足` };
      removeSharedItem(afterShared, recipe.input, recipe.count);
    } else {
      return { ok: false, reason: '支付方式无效' };
    }
    if (recipe.destination === 'shared') {
      const remaining = addSharedItem(afterShared, recipe.output, recipe.amount, recipe.durability || null);
      if (remaining > 0) return { ok: false, reason: '共享背包已满，请先腾出空格' };
    } else {
      afterHub.warehouse[recipe.output] += recipe.amount;
    }
    const tx = {
      version: 1, id: `exchange-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      type: 'exchange', status: 'pending', worldId: null,
      beforeSave: null, afterSave: null, beforeShared, afterShared, beforeHub, afterHub,
    };
    try {
      writeTx(tx);
      saveSharedInventory(afterShared);
      saveHub(afterHub);
      tx.status = 'committed'; writeTx(tx); removeTx();
      return { ok: true, amount: recipe.amount, output: recipe.output, label: recipe.label, payment };
    } catch (error) {
      try {
        await rollbackExchange(tx);
        removeTx();
        return { ok: false, reason: `兑换失败，材料已恢复：${error.message}` };
      } catch (rollbackError) {
        return { ok: false, reason: `兑换未完成，已保留恢复记录：${rollbackError.message}` };
      }
    }
  });
}

export const RECYCLE_PRICES = Object.freeze({
  planks: 1, log: 2, stone: 1, iron_ore: 4, diamond: 6, relic_fragment: 5,
  crystal_round: 1, medkit: 8, bread: 3,
  bow: 12, iron_sword: 10, shield: 8,
  iron_helmet: 11, iron_chestplate: 15, iron_leggings: 13, iron_boots: 9,
});

export async function recycleItem(itemId, count = 1) {
  const price = RECYCLE_PRICES[itemId];
  const amount = Math.max(1, Math.floor(Number(count) || 1));
  if (!price) return { ok: false, reason: '这个物品无法回收' };
  const recovery = await recoverHubTransaction();
  if (!recovery.ok) return { ok: false, reason: recovery.reason };
  return withLock(async () => {
    const beforeHub = loadHub();
    const beforeShared = loadSharedInventory();
    const available = countSharedItem(beforeShared, itemId);
    if (available < amount) return { ok: false, reason: '物品不足' };
    const afterHub = JSON.parse(JSON.stringify(beforeHub));
    const afterShared = JSON.parse(JSON.stringify(beforeShared));
    removeSharedItem(afterShared, itemId, amount);
    afterHub.coins += price * amount;
    const tx = {
      version: 1, id: `recycle-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      type: 'recycle', status: 'pending', worldId: null,
      beforeSave: null, afterSave: null, beforeShared, afterShared, beforeHub, afterHub,
    };
    try {
      writeTx(tx);
      saveSharedInventory(afterShared);
      saveHub(afterHub);
      tx.status = 'committed'; writeTx(tx); removeTx();
      return { ok: true, amount, total: price * amount, itemId };
    } catch (error) {
      try {
        await rollbackExchange(tx);
        removeTx();
        return { ok: false, reason: `回收失败，物品已恢复：${error.message}` };
      } catch (rollbackError) {
        return { ok: false, reason: `回收未完成，已保留恢复记录：${rollbackError.message}` };
      }
    }
  });
}

export async function bankRunCoins(runId, amount) {
  if (typeof runId !== 'string' || !runId) return { ok: false, reason: '远征编号无效' };
  const recovery = await recoverHubTransaction();
  if (!recovery.ok) return { ok: false, reason: recovery.reason };
  return withLock(async () => {
    const beforeHub = loadHub();
    const coins = Math.max(0, Math.floor(Number(amount) || 0));
    const previous = Math.max(0, Math.floor(Number(beforeHub.coinLedger[runId]) || 0));
    if (coins <= previous) return { ok: true, alreadyBanked: true, amount: previous };
    const afterHub = JSON.parse(JSON.stringify(beforeHub));
    afterHub.coins += coins - previous;
    afterHub.coinLedger[runId] = coins;
    try {
      saveHub(afterHub);
      return { ok: true, amount: coins, total: afterHub.coins };
    } catch (error) {
      return { ok: false, reason: `金币存入失败：${error.message}` };
    }
  });
}

export function reserveSupplies(runId) {
  if (readTx()) return { ok: false, reason: '仓库交易尚未恢复，请稍后重试' };
  const beforeHub = loadHub();
  const supplies = { planks: beforeHub.warehouse.planks, crystal_round: beforeHub.warehouse.crystal_round, medkit: beforeHub.warehouse.medkit };
  const afterHub = emptyHub();
  afterHub.warehouse.relic_fragment = beforeHub.warehouse.relic_fragment;
  afterHub.coins = beforeHub.coins;
  afterHub.coinLedger = beforeHub.coinLedger;
  const tx = {
    version: 1, id: `claim-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    type: 'claim', status: 'pending', runId, supplies, beforeHub, afterHub,
  };
  try {
    writeTx(tx);
    saveHub(afterHub);
    return { ok: true, supplies };
  } catch (error) {
    try { saveHub(beforeHub); removeTx(); } catch { /* Keep the journal for recovery. */ }
    return { ok: false, reason: `仓库物资取用失败：${error.message}` };
  }
}

export function commitSuppliesClaim(runId) {
  const tx = readTx();
  if (!tx || tx.type !== 'claim' || tx.runId !== runId) return false;
  tx.status = 'committed';
  writeTx(tx);
  removeTx();
  return true;
}

export function cancelSuppliesClaim(runId) {
  const tx = readTx();
  if (!tx || tx.type !== 'claim' || tx.runId !== runId) return false;
  saveHub(tx.beforeHub);
  removeTx();
  return true;
}
