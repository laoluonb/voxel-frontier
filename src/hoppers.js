import { ITEMS, SMELTING, createFurnaceState, normalizeEnchantments, enchantmentField } from './items.js';
import { BLOCK } from './world.js';

export const HOPPER_SLOTS = 5;
export const HOPPER_TRANSFER_SECONDS = 0.25;

export function createHopperState(facing = 0, output = 'down') {
  return { facing: ((Math.floor(facing) % 4) + 4) % 4, output: output === 'horizontal' ? 'horizontal' : 'down', slots: Array(HOPPER_SLOTS).fill(null), cooldown: 0 };
}

export function sanitizeHopperState(data) {
  const state = createHopperState(data?.facing, data?.output);
  if (Array.isArray(data?.slots)) {
    state.slots = Array.from({ length: HOPPER_SLOTS }, (_, index) => {
      const stack = data.slots[index];
      if (!stack || !ITEMS[stack.id] || !Number.isFinite(stack.count) || stack.count <= 0) return null;
      return {
        id: stack.id,
        count: Math.min(stack.count, ITEMS[stack.id].maxStack),
        durability: stack.durability ?? ITEMS[stack.id].durability ?? null,
        ...enchantmentField(stack.enchantments),
      };
    });
  }
  state.cooldown = Number.isFinite(data?.cooldown) ? Math.max(0, Math.min(HOPPER_TRANSFER_SECONDS, data.cooldown)) : 0;
  return state;
}

export function getFacingOffset(facing) {
  return [[0, -1], [1, 0], [0, 1], [-1, 0]][((Math.floor(facing) % 4) + 4) % 4];
}

function sameStack(a, b) {
  return a.id === b.id
    && (ITEMS[a.id]?.type !== 'tool' || a.durability === b.durability)
    && JSON.stringify(normalizeEnchantments(a.enchantments)) === JSON.stringify(normalizeEnchantments(b.enchantments));
}

function canAccept(stack, container, index) {
  if (!stack || !ITEMS[stack.id]) return false;
  if (container.type === 'furnace') {
    if (index !== 0 || !SMELTING[stack.id]) return false;
  }
  const target = container.slots[index];
  return !target || (sameStack(target, stack) && target.count < ITEMS[stack.id].maxStack);
}

function resolveContainer(world, hoppers, furnaces, chests, x, y, z, options) {
  const id = world.getBlock(x, y, z);
  const key = `${x},${y},${z}`;
  if (id === BLOCK.FURNACE) {
    if (!furnaces.has(key)) furnaces.set(key, createFurnaceState());
    return { type: 'furnace', key, x, y, z, slots: furnaces.get(key).slots };
  }
  if (id === BLOCK.CHEST) {
    const chestKey = options.chestKeyForBlock?.(x, y, z) || key;
    if (options.canUseChest && !options.canUseChest(chestKey, x, y, z)) return null;
    if (!chests.has(chestKey)) chests.set(chestKey, Array(27).fill(null));
    return { type: 'chest', key: chestKey, x, y, z, slots: chests.get(chestKey) };
  }
  if (id === BLOCK.HOPPER) {
    if (!hoppers.has(key)) {
      const blockState = world.getBlockState(x, y, z);
      hoppers.set(key, createHopperState(blockState.facing, blockState.output));
    }
    return { type: 'hopper', key, x, y, z, slots: hoppers.get(key).slots };
  }
  return null;
}

function findSource(world, hoppers, furnaces, chests, hopper, options) {
  const above = resolveContainer(world, hoppers, furnaces, chests, hopper.x, hopper.y + 1, hopper.z, options);
  if (above && above.key !== hopper.key && (above.type !== 'furnace' || above.slots[2])) {
    return above.type === 'furnace' ? { ...above, slotIndex: 2 } : above;
  }
  const [dx, dz] = getFacingOffset(hopper.state.facing);
  const facing = resolveContainer(world, hoppers, furnaces, chests, hopper.x + dx, hopper.y, hopper.z + dz, options);
  if (facing && facing.key !== hopper.key && facing.type !== 'furnace') return facing;
  const below = resolveContainer(world, hoppers, furnaces, chests, hopper.x, hopper.y - 1, hopper.z, options);
  if (below && below.key !== hopper.key && (below.type !== 'furnace' || below.slots[2])) {
    return below.type === 'furnace' ? { ...below, slotIndex: 2 } : below;
  }
  return null;
}

function findTarget(world, hoppers, furnaces, chests, hopper, options) {
  if (hopper.state.output === 'horizontal') {
    const [dx, dz] = getFacingOffset(hopper.state.facing);
    const facing = resolveContainer(world, hoppers, furnaces, chests, hopper.x + dx, hopper.y, hopper.z + dz, options);
    if (!facing || facing.key === hopper.key) return null;
    return { ...facing, slotIndex: facing.type === 'furnace' ? 0 : null };
  }
  const below = resolveContainer(world, hoppers, furnaces, chests, hopper.x, hopper.y - 1, hopper.z, options);
  if (!below || below.key === hopper.key) return null;
  return { ...below, slotIndex: below.type === 'furnace' ? 0 : null };
}

function transferOne(source, target) {
  const sourceIndexes = source.slotIndex === null || source.slotIndex === undefined
    ? source.slots.map((stack, index) => stack ? index : -1).filter((index) => index >= 0)
    : [source.slotIndex];
  const targetIndexes = target.slotIndex === null || target.slotIndex === undefined
    ? target.slots.map((_, index) => index)
    : [target.slotIndex];
  for (const sourceIndex of sourceIndexes) {
    const stack = source.slots[sourceIndex];
    for (const targetIndex of targetIndexes) {
      if (!canAccept(stack, target, targetIndex)) continue;
      const existing = target.slots[targetIndex];
      if (existing) existing.count++;
      else target.slots[targetIndex] = { ...stack, count: 1, ...enchantmentField(stack.enchantments) };
      stack.count--;
      if (stack.count <= 0) source.slots[sourceIndex] = null;
      return true;
    }
  }
  return false;
}

export function transferHopper(world, hoppers, furnaces, chests, key, options = {}) {
  const state = hoppers.get(key);
  if (!state) return false;
  const [x, y, z] = key.split(',').map(Number);
  if (![x, y, z].every(Number.isInteger) || world.getBlock(x, y, z) !== BLOCK.HOPPER) return false;
  const hopper = { type: 'hopper', key, x, y, z, state, slots: state.slots };
  const target = findTarget(world, hoppers, furnaces, chests, hopper, options);
  if (!target) return false;
  if (world.isChunkLoaded && (!world.isChunkLoaded(x, z) || !world.isChunkLoaded(target.x, target.z))) return false;
  if (transferOne(hopper, target)) return true;
  const source = findSource(world, hoppers, furnaces, chests, hopper, options);
  if (!source || source.key === target.key) return false;
  if (world.isChunkLoaded && !world.isChunkLoaded(source.x, source.z)) return false;
  return transferOne(source, target);
}

export function updateHoppers(delta, world, hoppers, furnaces, chests, options = {}) {
  if (!Number.isFinite(delta) || delta <= 0) return 0;
  let moved = 0;
  for (const [key, state] of hoppers) {
    state.cooldown = Math.max(0, (state.cooldown || 0) - delta);
    if (state.cooldown > 0) continue;
    if (transferHopper(world, hoppers, furnaces, chests, key, options)) {
      state.cooldown = HOPPER_TRANSFER_SECONDS;
      moved++;
    }
  }
  return moved;
}
