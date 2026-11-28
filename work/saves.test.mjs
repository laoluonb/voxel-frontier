import assert from 'node:assert/strict';
import {
  WORLD_LIBRARY_KEY,
  WORLD_SAVE_PREFIX,
  LEGACY_SAVE_KEY,
  LEGACY_MIGRATION_KEY,
  DELETED_WORLDS_KEY,
  loadWorldLibrary,
  getWorldSave,
  saveWorld,
  createWorldSlot,
  deleteWorldSlot,
  setLastPlayedWorld,
  WorldSaveConflictError,
  WorldSaveDeletedError,
} from '../src/saves.js';

class MemoryStorage {
  constructor() { this.data = new Map(); this.writable = true; this.failedKeys = new Set(); this.writes = 0; }
  get length() { return this.data.size; }
  key(index) { return [...this.data.keys()][index] ?? null; }
  getItem(key) { return this.data.has(key) ? this.data.get(key) : null; }
  setItem(key, value) {
    this.writes++;
    if (!this.writable || this.failedKeys.has(key)) throw new Error(`storage write blocked: ${key}`);
    this.data.set(key, String(value));
  }
  removeItem(key) { this.data.delete(key); }
}

const makeSave = (seed, day, savedAt, mode = 'survival') => ({
  version: 3,
  savedAt,
  seed,
  mode,
  day,
  world: { version: 3, edits: [] },
  inventory: { slots: [], selected: 0 },
});

const storage = new MemoryStorage();
const legacyBackup = makeSave('831982145', 1, '2026-11-26T16:03:54.530Z');
storage.setItem(LEGACY_SAVE_KEY, JSON.stringify(legacyBackup));

const migrated = loadWorldLibrary(storage);
assert.equal(migrated.worlds.length, 1);
assert.equal(migrated.worlds[0].id, 'legacy');
assert.equal(migrated.worlds[0].seed, '831982145');
assert.equal(migrated.lastPlayedId, 'legacy');
assert.deepEqual(getWorldSave(storage, 'legacy'), legacyBackup);
assert.ok(storage.getItem(LEGACY_SAVE_KEY), 'legacy save remains as a migration backup');
assert.ok(storage.getItem(WORLD_LIBRARY_KEY));

const first = createWorldSlot(storage, makeSave('111', 1, '2026-11-27T01:00:00.000Z'));
const second = createWorldSlot(storage, makeSave('222', 3, '2026-11-27T02:00:00.000Z', 'creative'));
assert.notEqual(first, second);
assert.equal(loadWorldLibrary(storage).worlds.length, 3);
assert.equal(getWorldSave(storage, first).seed, '111');
assert.equal(getWorldSave(storage, second).seed, '222');

saveWorld(storage, first, makeSave('111', 4, '2026-11-27T03:00:00.000Z'));
saveWorld(storage, 'legacy', makeSave('831982145', 8, '2026-11-27T04:00:00.000Z'));
assert.equal(getWorldSave(storage, first).day, 4);
assert.equal(getWorldSave(storage, second).day, 3, 'saving one world does not overwrite another');
assert.equal(getWorldSave(storage, 'legacy').day, 8, 'latest migrated world progress is stored in its own slot');

setLastPlayedWorld(storage, second);
assert.equal(loadWorldLibrary(storage).lastPlayedId, second);

storage.setItem(WORLD_LIBRARY_KEY, '{bad json');
const recovered = loadWorldLibrary(storage);
assert.equal(recovered.worlds.length, 3, 'all world slots are recovered when the index is corrupt');
const recoveredDays = Object.fromEntries(recovered.worlds.map((entry) => [entry.id, entry.day]));
assert.deepEqual(recoveredDays, { [second]: 3, legacy: 8, [first]: 4 });
assert.equal(recovered.lastPlayedId, 'legacy', 'a corrupt index falls back to the most recently saved world');
assert.equal(getWorldSave(storage, 'legacy').day, 8, 'recovery does not roll back to the legacy backup');
assert.deepEqual(JSON.parse(storage.getItem(LEGACY_SAVE_KEY)), legacyBackup);

storage.removeItem(WORLD_LIBRARY_KEY);
const rebuilt = loadWorldLibrary(storage);
assert.equal(rebuilt.worlds.length, 3, 'a missing index is rebuilt from world slots');
assert.equal(rebuilt.worlds.find((entry) => entry.id === 'legacy').day, 8);

const remaining = deleteWorldSlot(storage, first);
assert.equal(remaining.some((entry) => entry.id === first), false);
assert.equal(getWorldSave(storage, first), null);
assert.ok(getWorldSave(storage, second));

const backupOnly = new MemoryStorage();
backupOnly.setItem(LEGACY_SAVE_KEY, JSON.stringify(legacyBackup));
assert.equal(loadWorldLibrary(backupOnly).worlds[0].id, 'legacy', 'legacy backup migrates when no world slots exist');

const slotsOnly = new MemoryStorage();
slotsOnly.setItem(`${WORLD_SAVE_PREFIX}only`, JSON.stringify(makeSave('999', 5, '2026-11-27T05:00:00.000Z')));
slotsOnly.setItem(LEGACY_SAVE_KEY, JSON.stringify(legacyBackup));
const noLegacyMigration = loadWorldLibrary(slotsOnly);
assert.deepEqual(noLegacyMigration.worlds.map((entry) => entry.id), ['only'], 'legacy backup is ignored when independent world slots exist');

const readOnly = new MemoryStorage();
readOnly.setItem(`${WORLD_SAVE_PREFIX}readonly-a`, JSON.stringify(makeSave('readonly-a', 2, '2026-11-27T06:00:00.000Z')));
readOnly.setItem(`${WORLD_SAVE_PREFIX}readonly-b`, JSON.stringify(makeSave('readonly-b', 5, '2026-11-27T07:00:00.000Z')));
readOnly.setItem(WORLD_LIBRARY_KEY, '{bad json');
readOnly.writes = 0;
readOnly.writable = false;
const readOnlyLibrary = loadWorldLibrary(readOnly);
assert.deepEqual(readOnlyLibrary.worlds.map((entry) => entry.id), ['readonly-b', 'readonly-a']);
assert.equal(readOnly.writes, 0, 'reading and rebuilding the library does not attempt to write it');
assert.equal(getWorldSave(readOnly, 'readonly-a').day, 2);
assert.equal(setLastPlayedWorld(readOnly, 'readonly-a').lastPlayedId, 'readonly-a', 'recent-played write failure does not block selection');
assert.throws(() => saveWorld(readOnly, 'readonly-a', makeSave('readonly-a', 3, '2026-11-27T08:00:00.000Z')), /write blocked/);

const readOnlyLegacy = new MemoryStorage();
readOnlyLegacy.setItem(LEGACY_SAVE_KEY, JSON.stringify(legacyBackup));
readOnlyLegacy.writable = false;
const readOnlyMigration = loadWorldLibrary(readOnlyLegacy);
assert.equal(readOnlyMigration.worlds[0].id, 'legacy');
assert.deepEqual(getWorldSave(readOnlyLegacy, 'legacy'), legacyBackup, 'legacy save remains readable when migration writes are blocked');

const indexWriteFailure = new MemoryStorage();
indexWriteFailure.setItem(`${WORLD_SAVE_PREFIX}index-failure`, JSON.stringify(makeSave('index-failure', 1, '2026-11-27T06:00:00.000Z')));
indexWriteFailure.failedKeys.add(WORLD_LIBRARY_KEY);
saveWorld(indexWriteFailure, 'index-failure', makeSave('index-failure', 6, '2026-11-27T09:00:00.000Z'));
assert.equal(loadWorldLibrary(indexWriteFailure).worlds[0].day, 6, 'slot save succeeds and is recovered even when the index cannot be written');

const deletedLegacy = new MemoryStorage();
deletedLegacy.setItem(LEGACY_SAVE_KEY, JSON.stringify(legacyBackup));
loadWorldLibrary(deletedLegacy);
deleteWorldSlot(deletedLegacy, 'legacy');
deletedLegacy.removeItem(WORLD_LIBRARY_KEY);
assert.deepEqual(loadWorldLibrary(deletedLegacy).worlds, [], 'deleted legacy world stays deleted after the index is lost');
assert.deepEqual(JSON.parse(deletedLegacy.getItem(LEGACY_SAVE_KEY)), legacyBackup, 'legacy backup remains available for manual recovery');
assert.equal(JSON.parse(deletedLegacy.getItem(LEGACY_MIGRATION_KEY)).deleted, true);

const blockedLegacyDelete = new MemoryStorage();
blockedLegacyDelete.setItem(LEGACY_SAVE_KEY, JSON.stringify(legacyBackup));
loadWorldLibrary(blockedLegacyDelete);
blockedLegacyDelete.failedKeys.add(LEGACY_MIGRATION_KEY);
assert.throws(() => deleteWorldSlot(blockedLegacyDelete, 'legacy'), /write blocked/);
assert.ok(getWorldSave(blockedLegacyDelete, 'legacy'), 'failed deletion marker write keeps the world slot intact');

const conflictStorage = new MemoryStorage();
conflictStorage.setItem(`${WORLD_SAVE_PREFIX}shared`, JSON.stringify(makeSave('shared', 1, '2026-11-27T09:00:00.000Z')));
saveWorld(conflictStorage, 'shared', { ...makeSave('shared', 7, '2026-11-27T10:00:00.000Z'), baseRevision: 0, revision: 1 });
const staleTabSave = { ...makeSave('shared', 2, '2026-11-27T11:00:00.000Z'), baseRevision: 0, revision: 1 };
assert.throws(() => saveWorld(conflictStorage, 'shared', staleTabSave), WorldSaveConflictError);
assert.equal(getWorldSave(conflictStorage, 'shared').day, 7, 'a stale tab cannot overwrite newer progress even with a later timestamp');
assert.equal(getWorldSave(conflictStorage, 'shared').revision, 1);
saveWorld(conflictStorage, 'shared', { ...makeSave('shared', 8, '2026-11-27T12:00:00.000Z'), baseRevision: 1, revision: 2 });
assert.equal(getWorldSave(conflictStorage, 'shared').day, 8, 'the tab that owns the latest revision can continue saving');
assert.equal(getWorldSave(conflictStorage, 'shared').revision, 2);

const lockedStorage = new MemoryStorage();
lockedStorage.setItem(`${WORLD_SAVE_PREFIX}shared`, JSON.stringify(makeSave('shared', 1, '2026-11-27T13:00:00.000Z')));
const previousLocks = navigator.locks;
const previousLocalStorage = globalThis.localStorage;
globalThis.localStorage = lockedStorage;
const queues = new Map();
let activeLocks = 0;
let maximumLocks = 0;
Object.defineProperty(navigator, 'locks', { configurable: true, value: {
  request(name, options, callback) {
    if (options.mode !== 'exclusive') throw new Error('world mutations require exclusive locks');
    const previous = queues.get(name) || Promise.resolve();
    const current = previous.then(async () => {
      activeLocks++;
      maximumLocks = Math.max(maximumLocks, activeLocks);
      try { return await callback(); }
      finally { activeLocks--; }
    });
    queues.set(name, current.catch(() => {}));
    return current;
  },
} });
const simultaneous = [
  saveWorld(lockedStorage, 'shared', { ...makeSave('shared', 7, '2026-11-27T14:00:00.000Z'), baseRevision: 0, revision: 1 }),
  saveWorld(lockedStorage, 'shared', { ...makeSave('shared', 2, '2026-11-27T15:00:00.000Z'), baseRevision: 0, revision: 1 }),
];
const simultaneousResults = await Promise.allSettled(simultaneous);
assert.equal(simultaneousResults[0].status, 'fulfilled');
assert.equal(simultaneousResults[1].status, 'rejected');
assert.ok(simultaneousResults[1].reason instanceof WorldSaveConflictError);
assert.equal(getWorldSave(lockedStorage, 'shared').day, 7, 'simultaneous saves are rechecked after acquiring the world lock');
assert.equal(maximumLocks, 1, 'same-world critical sections never overlap');
await Promise.all(simultaneousResults.filter((result) => result.status === 'fulfilled'));
await deleteWorldSlot(lockedStorage, 'shared');
await assert.rejects(saveWorld(lockedStorage, 'shared', { ...makeSave('shared', 10, '2026-11-27T17:00:00.000Z'), baseRevision: 1, revision: 2 }), WorldSaveDeletedError);
assert.equal(getWorldSave(lockedStorage, 'shared'), null, 'an old tab cannot recreate a deleted world');
assert.deepEqual(loadWorldLibrary(lockedStorage).worlds, []);
assert.ok(JSON.parse(lockedStorage.getItem(DELETED_WORLDS_KEY)).includes('shared'), 'deletion tombstone survives independently of the library index');

const tombstoneFailure = new MemoryStorage();
tombstoneFailure.setItem(`${WORLD_SAVE_PREFIX}kept`, JSON.stringify(makeSave('kept', 1, '2026-11-27T18:00:00.000Z')));
tombstoneFailure.failedKeys.add(DELETED_WORLDS_KEY);
await assert.rejects(deleteWorldSlot(tombstoneFailure, 'kept'), /write blocked/);
assert.ok(getWorldSave(tombstoneFailure, 'kept'), 'a failed tombstone write must not remove the slot');
Object.defineProperty(navigator, 'locks', { configurable: true, value: previousLocks });
if (previousLocalStorage === undefined) delete globalThis.localStorage;
else globalThis.localStorage = previousLocalStorage;

console.log('Save tests passed: legacy migration, independent slots, latest-progress recovery, missing/corrupt index rebuild, deletion, migration fallback rules, read-only storage, deleted-world persistence, atomic cross-tab locks, simultaneous saves, and stale-tab autosave rejection.');
