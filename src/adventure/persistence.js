import { restoreMeta, restoreRun } from './run.js';

export const RUN_KEY = 'voxel-frontier-adventure-run-v1';
export const META_KEY = 'voxel-frontier-adventure-meta-v1';

function read(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function write(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

export function loadRun() {
  return restoreRun(read(RUN_KEY));
}

export function saveRun(run) {
  if (!run) return;
  write(RUN_KEY, run);
}

export function loadMeta() {
  return restoreMeta(read(META_KEY));
}

export function saveMeta(meta) {
  write(META_KEY, meta);
}

export function clearRun() {
  localStorage.removeItem(RUN_KEY);
}

export function hasContinueRun() {
  const run = loadRun();
  return Boolean(run && run.status === 'active');
}
