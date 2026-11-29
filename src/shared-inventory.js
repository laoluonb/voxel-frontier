import { getWorldSave, loadWorldLibrary } from './saves.js';

export const SHARED_INVENTORY_KEY = 'voxel-frontier-shared-inventory-v1';
const MAX_STACK = 64;

function cleanStack(stack) {
  if (!stack || typeof stack.id !== 'string' || !Number.isFinite(stack.count) || stack.count <= 0) return null;
  return { ...stack, count: Math.min(MAX_STACK, Math.floor(stack.count)) };
}

export function normalizeSharedInventory(data) {
  const source = data && typeof data === 'object' ? data : {};
  return {
    slots: Array.from({ length: 36 }, (_, index) => cleanStack(source.slots?.[index])),
    offhand: cleanStack(source.offhand),
    armor: Array.from({ length: 4 }, (_, index) => cleanStack(source.armor?.[index])),
    selected: Math.max(0, Math.min(8, Number(source.selected) || 0)),
  };
}

function starterInventory() {
  return normalizeSharedInventory({
    slots: [
      { id: 'wooden_pickaxe', count: 1, durability: 60 },
      { id: 'planks', count: 16, durability: null },
      { id: 'torch', count: 8, durability: null },
    ],
    selected: 0,
  });
}

export function loadSharedInventory(storage = globalThis.localStorage) {
  try {
    const raw = storage.getItem(SHARED_INVENTORY_KEY);
    if (raw) return normalizeSharedInventory(JSON.parse(raw));
  } catch { /* Fall through to the legacy world inventory. */ }
  try {
    const library = loadWorldLibrary(storage);
    const save = library.lastPlayedId ? getWorldSave(storage, library.lastPlayedId) : null;
    const inventory = save?.inventory ? normalizeSharedInventory(save.inventory) : starterInventory();
    try {
      const hub = JSON.parse(storage.getItem('voxel-frontier-hub-v1') || '{}');
      addSharedItem(inventory, 'relic_fragment', Math.max(0, Math.floor(Number(hub.warehouse?.relic_fragment) || 0)));
    } catch { /* The original warehouse data remains untouched if it cannot be read. */ }
    return inventory;
  } catch { /* A fresh player receives the starter kit. */ }
  return starterInventory();
}

export function saveSharedInventory(inventory, storage = globalThis.localStorage) {
  const normalized = normalizeSharedInventory(inventory);
  storage.setItem(SHARED_INVENTORY_KEY, JSON.stringify(normalized));
  return normalized;
}

export function countSharedItem(inventory, id) {
  return (inventory.slots || []).reduce((total, stack) => total + (stack?.id === id ? stack.count : 0), inventory.offhand?.id === id ? inventory.offhand.count : 0);
}

export function addSharedItem(inventory, id, count = 1, durability = null) {
  let remaining = Math.max(0, Math.floor(count));
  for (const stack of inventory.slots) {
    if (!remaining) break;
    if (stack?.id !== id || stack.count >= MAX_STACK) continue;
    const moved = Math.min(MAX_STACK - stack.count, remaining);
    stack.count += moved; remaining -= moved;
  }
  for (let index = 0; index < inventory.slots.length && remaining; index++) {
    if (inventory.slots[index]) continue;
    const moved = Math.min(MAX_STACK, remaining);
    inventory.slots[index] = { id, count: moved, durability };
    remaining -= moved;
  }
  return remaining;
}

export function removeSharedItem(inventory, id, count = 1) {
  let remaining = Math.max(0, Math.floor(count));
  for (let index = inventory.slots.length - 1; index >= 0 && remaining; index--) {
    const stack = inventory.slots[index];
    if (stack?.id !== id) continue;
    const removed = Math.min(stack.count, remaining);
    stack.count -= removed; remaining -= removed;
    if (stack.count <= 0) inventory.slots[index] = null;
  }
  if (remaining && inventory.offhand?.id === id) {
    const removed = Math.min(inventory.offhand.count, remaining);
    inventory.offhand.count -= removed; remaining -= removed;
    if (inventory.offhand.count <= 0) inventory.offhand = null;
  }
  return remaining;
}

export function setSharedItemCount(inventory, id, count) {
  removeSharedItem(inventory, id, Number.MAX_SAFE_INTEGER);
  return addSharedItem(inventory, id, count);
}

export function ensureSharedItem(inventory, id, count = 1, durability = null) {
  const current = countSharedItem(inventory, id);
  return current >= count ? current : addSharedItem(inventory, id, count - current, durability);
}
