import { getWorldSave, loadWorldLibrary, saveWorld } from '../saves.js';
import { loadSharedInventory, saveSharedInventory, countSharedItem, removeSharedItem } from '../shared-inventory.js';

export const HUB_KEY = 'voxel-frontier-hub-v1';
const TX_KEY = 'voxel-frontier-hub-tx-v1';
const RUN_KEY = 'voxel-frontier-adventure-run-v1';

function emptyHub() {
  return { version: 1, warehouse: { planks: 0, crystal_round: 0, medkit: 0, relic_fragment: 0 }, relicLedger: {} };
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
      if (tx.type === 'exchange') await rollbackExchange(tx);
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

export async function exchangeMaterial(recipeId) {
  const recovery = await recoverHubTransaction();
  if (!recovery.ok) return { ok: false, reason: '上一笔交易尚未恢复，请稍后重试' };
  return withLock(async () => {
    const recipes = {
      log: { input: 'log', count: 1, output: 'planks', amount: 4, label: '原木 → 木板' },
      iron_ore: { input: 'iron_ore', count: 2, output: 'crystal_round', amount: 12, label: '铁矿 → 晶石弹' },
      diamond: { input: 'diamond', count: 1, output: 'medkit', amount: 1, label: '晶矿 → 医疗晶' },
      relic_fragment: { input: 'relic_fragment', count: 3, output: 'crystal_round', amount: 18, label: '遗迹碎片 → 晶石弹' },
    };
    const recipe = recipes[recipeId];
    if (!recipe) return { ok: false, reason: '兑换配方不存在' };
    const beforeHub = loadHub();
    const beforeShared = loadSharedInventory();
    const available = countSharedItem(beforeShared, recipe.input);
    if (available < recipe.count) return { ok: false, reason: `${recipe.input === 'relic_fragment' ? '遗迹碎片' : recipe.input === 'log' ? '原木' : recipe.input === 'iron_ore' ? '铁矿' : '晶矿'}不足` };
    const afterHub = JSON.parse(JSON.stringify(beforeHub));
    afterHub.warehouse[recipe.output] += recipe.amount;
    const afterShared = JSON.parse(JSON.stringify(beforeShared));
    removeSharedItem(afterShared, recipe.input, recipe.count);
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
      return { ok: true, amount: recipe.amount, output: recipe.output, label: recipe.label };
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

export function reserveSupplies(runId) {
  if (readTx()) return { ok: false, reason: '仓库交易尚未恢复，请稍后重试' };
  const beforeHub = loadHub();
  const supplies = { planks: beforeHub.warehouse.planks, crystal_round: beforeHub.warehouse.crystal_round, medkit: beforeHub.warehouse.medkit };
  const afterHub = emptyHub();
  afterHub.warehouse.relic_fragment = beforeHub.warehouse.relic_fragment;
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
