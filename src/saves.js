export const WORLD_LIBRARY_KEY = 'voxel-frontier-worlds-v1';
export const WORLD_SAVE_PREFIX = 'voxel-frontier-world-v1:';
export const LEGACY_SAVE_KEY = 'voxel-frontier-save-v1';
export const LEGACY_MIGRATION_KEY = 'voxel-frontier-legacy-state-v1';
export const DELETED_WORLDS_KEY = 'voxel-frontier-deleted-worlds-v1';

function makeWorldId() {
  return globalThis.crypto?.randomUUID?.() || `world-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function sanitizeEntry(entry) {
  if (!entry || typeof entry.id !== 'string' || !entry.id || typeof entry.seed !== 'string') return null;
  return {
    id: entry.id,
    name: String(entry.name || entry.seed).slice(0, 60),
    seed: entry.seed.slice(0, 24),
    mode: entry.mode === 'creative' ? 'creative' : 'survival',
    savedAt: String(entry.savedAt || ''),
    day: Math.max(1, Number(entry.day) || 1),
    lastPlayedAt: String(entry.lastPlayedAt || entry.savedAt || ''),
  };
}

function readLegacyState(storage) {
  try {
    const data = JSON.parse(storage.getItem(LEGACY_MIGRATION_KEY) || 'null');
    if (data?.version !== 1) return { version: 1, migrated: false, deleted: false };
    return { version: 1, migrated: data.migrated === true, deleted: data.deleted === true };
  } catch {
    return { version: 1, migrated: false, deleted: false };
  }
}

function tryWriteJSON(storage, key, value) {
  try {
    storage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function readDeletedWorlds(storage) {
  try {
    const ids = JSON.parse(storage.getItem(DELETED_WORLDS_KEY) || '[]');
    return new Set(Array.isArray(ids) ? ids.filter((id) => typeof id === 'string' && id) : []);
  } catch {
    return new Set();
  }
}

function addDeletedWorld(storage, id) {
  const deleted = readDeletedWorlds(storage);
  deleted.add(id);
  storage.setItem(DELETED_WORLDS_KEY, JSON.stringify([...deleted]));
}

function withWorldLock(storage, id, callback) {
  const locks = globalThis.navigator?.locks;
  if (typeof globalThis.localStorage?.getItem !== 'function' || typeof locks?.request !== 'function') return callback();
  return locks.request(`voxel-frontier-world-lock:${id}`, { mode: 'exclusive' }, callback);
}

function writeLibrary(storage, library) {
  return tryWriteJSON(storage, WORLD_LIBRARY_KEY, library);
}

function readLibrary(storage, legacyState, deletedWorlds) {
  try {
    const data = JSON.parse(storage.getItem(WORLD_LIBRARY_KEY) || 'null');
    if (data?.version !== 1 || !Array.isArray(data.worlds)) return null;
    const worlds = data.worlds.map(sanitizeEntry).filter(Boolean)
      .filter((entry) => !(legacyState.deleted && entry.id === 'legacy') && !deletedWorlds.has(entry.id));
    const lastPlayedId = worlds.some((entry) => entry.id === data.lastPlayedId) ? data.lastPlayedId : worlds[0]?.id || null;
    return { version: 1, worlds, lastPlayedId };
  } catch {
    return null;
  }
}

function storageKeys(storage) {
  const keys = [];
  if (typeof storage.key === 'function' && Number.isFinite(storage.length)) {
    for (let index = 0; index < storage.length; index++) {
      const key = storage.key(index);
      if (typeof key === 'string') keys.push(key);
    }
    return keys;
  }
  for (const key of Object.keys(storage)) {
    if (key.startsWith(WORLD_SAVE_PREFIX)) keys.push(key);
  }
  return keys;
}

function entryFromSave(id, save, previous = null) {
  return sanitizeEntry({
    id,
    name: previous?.name || (id === 'legacy' ? `原世界 · ${save.seed}` : `世界 · ${save.seed}`),
    seed: save.seed,
    mode: save.mode,
    savedAt: save.savedAt,
    day: save.day,
    lastPlayedAt: previous?.lastPlayedAt || save.savedAt,
  });
}

function rebuildLibraryFromSaves(storage, existing = null, legacyState = readLegacyState(storage), deletedWorlds = readDeletedWorlds(storage)) {
  const saves = new Map();
  for (const key of storageKeys(storage)) {
    if (!key.startsWith(WORLD_SAVE_PREFIX)) continue;
    const id = key.slice(WORLD_SAVE_PREFIX.length);
    if (!id || deletedWorlds.has(id) || (legacyState.deleted && id === 'legacy')) continue;
    try {
      const save = JSON.parse(storage.getItem(key) || 'null');
      if (save && typeof save.seed === 'string' && save.world) saves.set(id, save);
    } catch {
      // A corrupt slot cannot be reconstructed; other valid worlds remain recoverable.
    }
  }
  if (!saves.size) return null;
  const previousById = new Map((existing?.worlds || []).map((entry) => [entry.id, entry]));
  const worlds = [...saves].map(([id, save]) => entryFromSave(id, save, previousById.get(id)));
  worlds.sort((a, b) => String(b.savedAt).localeCompare(String(a.savedAt)));
  const lastPlayedId = existing?.lastPlayedId && saves.has(existing.lastPlayedId)
    ? existing.lastPlayedId
    : worlds[0]?.id || null;
  return { version: 1, worlds, lastPlayedId };
}

function migrateLegacySave(storage, legacyState = readLegacyState(storage)) {
  if (legacyState.deleted || readDeletedWorlds(storage).has('legacy')) return null;
  const legacy = storage.getItem(LEGACY_SAVE_KEY);
  if (!legacy) return null;
  try {
    const save = JSON.parse(legacy);
    if (!save || typeof save.seed !== 'string' || !save.world) return null;
    const entry = sanitizeEntry({
      id: 'legacy',
      name: `原世界 · ${save.seed}`,
      seed: save.seed,
      mode: save.mode,
      savedAt: save.savedAt,
      day: save.day,
      lastPlayedAt: save.savedAt,
    });
    tryWriteJSON(storage, `${WORLD_SAVE_PREFIX}legacy`, save);
    tryWriteJSON(storage, LEGACY_MIGRATION_KEY, { version: 1, migrated: true, deleted: false });
    const library = { version: 1, worlds: [entry], lastPlayedId: entry.id };
    writeLibrary(storage, library);
    return library;
  } catch {
    return null;
  }
}

export function loadWorldLibrary(storage = globalThis.localStorage) {
  const legacyState = readLegacyState(storage);
  const deletedWorlds = readDeletedWorlds(storage);
  const existing = readLibrary(storage, legacyState, deletedWorlds);
  const rebuilt = rebuildLibraryFromSaves(storage, existing, legacyState, deletedWorlds);
  if (rebuilt) return rebuilt;
  if (existing) return existing;
  if (legacyState.deleted) return { version: 1, worlds: [], lastPlayedId: null };
  return migrateLegacySave(storage, legacyState) || { version: 1, worlds: [], lastPlayedId: null };
}

export function getWorldSave(storage, id) {
  if (typeof id !== 'string' || !id) return null;
  try {
    const slot = storage.getItem(`${WORLD_SAVE_PREFIX}${id}`);
    if (slot) return JSON.parse(slot);
    if (id === 'legacy') return JSON.parse(storage.getItem(LEGACY_SAVE_KEY) || 'null');
    return null;
  } catch {
    return null;
  }
}

export class WorldSaveConflictError extends Error {
  constructor() {
    super('另一标签页已保存较新进度，当前进度未覆盖本地存档');
    this.name = 'WorldSaveConflictError';
  }
}

export class WorldSaveDeletedError extends Error {
  constructor() {
    super('此世界已在其他标签页删除；当前进度已保留，可导出为新副本');
    this.name = 'WorldSaveDeletedError';
  }
}

function saveRevision(save) {
  return Number.isInteger(save?.revision) && save.revision >= 0 ? save.revision : 0;
}

function commitWorldSave(storage, id, save, options = {}) {
  const library = loadWorldLibrary(storage);
  const existingSave = getWorldSave(storage, id);
  if (!options.create && (readDeletedWorlds(storage).has(id) || !existingSave)) throw new WorldSaveDeletedError();
  const existingRevision = saveRevision(existingSave);
  const baseRevision = Number.isInteger(save.baseRevision) && save.baseRevision >= 0 ? save.baseRevision : existingRevision;
  if (existingSave && existingRevision !== baseRevision) throw new WorldSaveConflictError();
  const now = new Date().toISOString();
  const requestedRevision = saveRevision(save);
  const revision = requestedRevision > baseRevision ? requestedRevision : baseRevision + 1;
  const storedSave = { ...save, savedAt: save.savedAt || now, baseRevision, revision };
  const previous = library.worlds.find((entry) => entry.id === id);
  const entry = sanitizeEntry({
    id,
    name: previous?.name || (options.name ? String(options.name).slice(0, 60) : `世界 · ${save.seed}`),
    seed: save.seed,
    mode: save.mode,
    savedAt: storedSave.savedAt,
    day: save.day,
    lastPlayedAt: now,
  });
  storage.setItem(`${WORLD_SAVE_PREFIX}${id}`, JSON.stringify(storedSave));
  const worlds = library.worlds.filter((item) => item.id !== id);
  worlds.unshift(entry);
  writeLibrary(storage, { version: 1, worlds, lastPlayedId: id });
  return entry;
}

export function saveWorld(storage, id, save, options = {}) {
  if (typeof id !== 'string' || !id || !save || typeof save.seed !== 'string') throw new Error('无效的世界存档');
  return withWorldLock(storage, id, () => commitWorldSave(storage, id, save, options));
}

export function createWorldSlot(storage, save) {
  const id = makeWorldId();
  return withWorldLock(storage, id, () => {
    const library = loadWorldLibrary(storage);
    const baseName = `世界 · ${save.seed}`;
    let name = baseName;
    let suffix = 2;
    while (library.worlds.some((entry) => entry.name === name)) name = `${baseName} (${suffix++})`;
    commitWorldSave(storage, id, save, { create: true, name });
    return id;
  });
}

export function deleteWorldSlot(storage, id) {
  if (typeof id !== 'string' || !id) throw new Error('无效的世界编号');
  return withWorldLock(storage, id, () => {
    const library = loadWorldLibrary(storage);
    addDeletedWorld(storage, id);
    if (id === 'legacy') {
      storage.setItem(LEGACY_MIGRATION_KEY, JSON.stringify({ version: 1, migrated: true, deleted: true }));
    }
    storage.removeItem(`${WORLD_SAVE_PREFIX}${id}`);
    const worlds = library.worlds.filter((entry) => entry.id !== id);
    const lastPlayedId = worlds.some((entry) => entry.id === library.lastPlayedId) ? library.lastPlayedId : worlds[0]?.id || null;
    writeLibrary(storage, { version: 1, worlds, lastPlayedId });
    return worlds;
  });
}

export function setLastPlayedWorld(storage, id) {
  const library = loadWorldLibrary(storage);
  if (!library.worlds.some((entry) => entry.id === id)) return library;
  const now = new Date().toISOString();
  const worlds = library.worlds.map((entry) => entry.id === id ? { ...entry, lastPlayedAt: now } : entry);
  const updated = { version: 1, worlds, lastPlayedId: id };
  writeLibrary(storage, updated);
  return updated;
}
