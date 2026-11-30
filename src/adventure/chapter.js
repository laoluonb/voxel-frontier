import * as THREE from 'three';
import { VoxelWorld, BLOCK, CHUNK_SIZE, WORLD_HEIGHT, hash2, hash3 } from './voxel.js';
import { hashSeed } from './rng.js';
import { ROUTE_THEME_VERSION } from './config.js';

export const MAP_BOUNDS = Object.freeze({ minX: -72, maxX: 72, minZ: -40, maxZ: 160 });
export const LANDMARKS = Object.freeze({
  woodland: Object.freeze({ name: '松影林地', x: -57, y: 65, z: 18, entryX: -18, entryZ: 18 }),
  quarry: Object.freeze({ name: '旧石料场', x: 56, y: 61, z: 59, entryX: 18, entryZ: 59 }),
});
export const CHECKPOINTS = Object.freeze({
  camp: { x: 0.5, y: 61, z: -6.5 },
  railway: { x: 0.5, y: 61, z: 28.5 },
  mine: { x: 0.5, y: 54, z: 92.5 },
  dock: { x: 0.5, y: 59, z: 110.5 },
});
export const INTERACTABLES = Object.freeze({
  quartermaster: { x: 0, y: 61, z: 3 },
  campChest: { x: -2, y: 62, z: 2 },
  railChest: { x: 7, y: 62, z: 46 },
  mineChest: { x: -7, y: 55, z: 94 },
  dockChest: { x: 9, y: 59, z: 108 },
  sideChest: { x: 10, y: 62, z: 52 },
  merchant: { x: 7, y: 61, z: 46 },
  upperValve: { x: -4, y: 54, z: 75 },
  lowerValve: { x: 4, y: 54, z: 83 },
  shortcutGate: { x: 8, y: 55, z: 88 },
  bossDoor: { x: 0, y: 59, z: 112 },
});

const WILD_INNER_X = 18;
const LEGACY_MIN_Z = -24;
const LEGACY_MAX_Z = 136;
const WILD_BEDROCK_Y = 43;
const MAX_MINED_BLOCKS = 2048;
const MINEABLE_WILD = new Set([BLOCK.GRASS, BLOCK.STONE, BLOCK.IRON_ORE, BLOCK.EMERALD_ORE, BLOCK.LOG, BLOCK.LEAVES]);

function smooth(t) {
  t = Math.min(1, Math.max(0, t));
  return t * t * (3 - 2 * t);
}

function terrainNoise(x, z, span, seed) {
  const gx = Math.floor(x / span), gz = Math.floor(z / span);
  const tx = smooth(x / span - gx), tz = smooth(z / span - gz);
  const a = hash2(gx, gz, seed), b = hash2(gx + 1, gz, seed);
  const c = hash2(gx, gz + 1, seed), d = hash2(gx + 1, gz + 1, seed);
  return (a + (b - a) * tx) * (1 - tz) + (c + (d - c) * tx) * tz;
}

function distanceOutsideRect(x, z, cx, cz, halfX, halfZ) {
  return Math.max(0, Math.abs(x - cx) - halfX, Math.abs(z - cz) - halfZ);
}

function onSideTrail(x, z, padding = 0) {
  return (x >= -63 - padding && x <= -3 + padding && Math.abs(z - 18) <= 1 + padding) ||
    (x >= 5 - padding && x <= 64 + padding && Math.abs(z - 59) <= 1 + padding);
}

function insideLandmark(x, z, padding = 0) {
  return distanceOutsideRect(x, z, -57, 18, 10 + padding, 10 + padding) === 0 ||
    distanceOutsideRect(x, z, 56, 59, 10 + padding, 10 + padding) === 0;
}

function woodlandPondFloor(x, z) {
  if (x < -62 || x > -53 || z < 9 || z > 13) return null;
  if ((z === 9 || z === 13) && (x <= -61 || x >= -54)) return null;
  return x <= -61 || x >= -54 || z === 9 || z === 13 ? 63 : 62;
}

function groundHeight(x, z) {
  if (z < 24) return 60;
  if (z < 72) return 60;
  if (z < 104) return 53;
  return 58;
}

function topBlock(x, z) {
  if (z < 12) return (x + z) % 3 === 0 ? BLOCK.PATH : BLOCK.GRASS;
  if (z < 72) return BLOCK.GRAVEL;
  if (z < 104) return BLOCK.STONE;
  return BLOCK.PLANKS;
}

export class ChapterWorld extends VoxelWorld {
  constructor(scene, run) {
    super(scene, 117, 1);
    this.run = run;
    this.routeTheme = run.themeVersion === ROUTE_THEME_VERSION && run.routeId !== 'mine_line' ? run.routeId : 'mine_line';
    this.terrainSeed = hashSeed(run.seed ?? 117);
    this.waterTimer = 0;
    this.lastDrainStep = Math.floor(run.progress.water.drained / 24);
    this.restoreBucketWater(run);
  }

  terrainHeight(x, z) {
    x = Math.floor(x); z = Math.floor(z);
    const base = groundHeight(x, z);
    if (!this.isWildTerrain(x, z)) return base;
    const margin = Math.max(Math.abs(x) - WILD_INNER_X, LEGACY_MIN_Z - z, z - LEGACY_MAX_Z);
    const blend = smooth(margin / 14);
    const slope = 60 - 7 * smooth((z - 65) / 15) + 5 * smooth((z - 97) / 15);
    const rolls = terrainNoise(x, z, 18, this.terrainSeed) * 6 + terrainNoise(x, z, 8, this.terrainSeed + 1) * 2;
    const exterior = Math.max(0, Math.abs(x) - 40, LEGACY_MIN_Z - z, z - LEGACY_MAX_Z);
    const ridges = (terrainNoise(x, z, 29, this.terrainSeed + 2) - 0.28) * 12 * smooth(exterior / 20);
    let ground = base + (slope - base + rolls) * blend + ridges;
    const woods = 1 - smooth(distanceOutsideRect(x, z, -57, 18, 9, 10) / 6);
    const quarry = 1 - smooth(distanceOutsideRect(x, z, 56, 59, 8, 6) / 6);
    ground += (64 - ground) * woods;
    ground += (60 - ground) * quarry;
    if (this.routeTheme === 'woodland') ground += (terrainNoise(x, z, 11, this.terrainSeed + 91) - 0.5) * 5;
    if (this.routeTheme === 'quarry') ground = 53 + Math.floor((ground - 53) / 4) * 4;
    const woodlandTrail = 1 - smooth(distanceOutsideRect(x, z, -34, 18, 30, 1) / 10);
    const quarryTrail = 1 - smooth(distanceOutsideRect(x, z, 35, 59, 28, 1) / 10);
    ground += (60 + 4 * smooth((-x - 18) / 28) - ground) * woodlandTrail;
    ground += (60 - ground) * quarryTrail;
    return woodlandPondFloor(x, z) ?? Math.round(ground);
  }

  isWildTerrain(x, z) {
    x = Math.floor(x); z = Math.floor(z);
    return this.run.terrainVersion !== 0 && this.inBounds(x, WILD_BEDROCK_Y, z) &&
      (Math.abs(x) > WILD_INNER_X || z < LEGACY_MIN_Z || z > LEGACY_MAX_Z);
  }

  inBounds(x, y, z) {
    return super.inBounds(x, y, z) && x >= MAP_BOUNDS.minX && x < MAP_BOUNDS.maxX + 1 &&
      z >= MAP_BOUNDS.minZ && z < MAP_BOUNDS.maxZ + 1;
  }

  canEntityFit(x, y, z, radius, height, overrides = null) {
    if (x - radius < MAP_BOUNDS.minX || x + radius > MAP_BOUNDS.maxX + 1 ||
        z - radius < MAP_BOUNDS.minZ || z + radius > MAP_BOUNDS.maxZ + 1) return false;
    return super.canEntityFit(x, y, z, radius, height, overrides);
  }

  mineWildBlock(x, y, z) {
    if (![x, y, z].every(Number.isInteger) || !this.isWildTerrain(x, z)) return BLOCK.AIR;
    const mined = this.run.minedBlocks ??= [];
    if (mined.length >= MAX_MINED_BLOCKS) return BLOCK.AIR;
    const id = this.getBlock(x, y, z);
    if (!MINEABLE_WILD.has(id) || !this.setBlock(x, y, z, BLOCK.AIR)) return BLOCK.AIR;
    mined.push([x, y, z]);
    return id;
  }

  wildStone(x, y, z, ground) {
    const depth = ground - y;
    if (depth === 0) {
      const gx = Math.floor(x / 7), gz = Math.floor(z / 10);
      const ox = gx * 7 + Math.floor(hash2(gx, gz, this.terrainSeed + 45) * 6);
      const oz = gz * 10 + Math.floor(hash2(gx, gz, this.terrainSeed + 46) * 9);
      if (Math.abs(x) >= 23 && x === ox && z === oz) {
        return hash2(gx, gz, this.terrainSeed + 47) < 0.22 ? BLOCK.EMERALD_ORE : BLOCK.IRON_ORE;
      }
      if (this.routeTheme === 'quarry') {
        const patch = hash2(x, z, this.terrainSeed + 92);
        return patch < 0.24 ? BLOCK.COBBLESTONE : patch > 0.82 ? BLOCK.GRAVEL : BLOCK.STONE;
      }
      return BLOCK.GRASS;
    }
    const group = hash3(Math.floor(x / 3), Math.floor(y / 2), Math.floor(z / 3), this.terrainSeed + 42);
    if (depth >= 4 && group < 0.035 && hash3(x, y, z, this.terrainSeed + 43) < 0.65) return BLOCK.EMERALD_ORE;
    if (group >= 0.035 && group < 0.145 && hash3(x, y, z, this.terrainSeed + 44) < 0.7) return BLOCK.IRON_ORE;
    return BLOCK.STONE;
  }

  stampWildTrees(put, startX, startZ) {
    if (this.run.terrainVersion === 0 || this.routeTheme === 'quarry') return;
    const endX = startX + CHUNK_SIZE - 1, endZ = startZ + CHUNK_SIZE - 1;
    const span = this.routeTheme === 'woodland' ? 6 : 7;
    const edge = this.routeTheme === 'woodland' ? 3 : 2;
    // Include anchors outside this chunk whose leaves overhang into it.
    for (let gz = Math.floor((startZ - edge) / span); gz <= Math.floor((endZ + edge) / span); gz++) {
      for (let gx = Math.floor((startX - edge) / span); gx <= Math.floor((endX + edge) / span); gx++) {
        if (hash2(gx, gz, this.terrainSeed + 50) > (this.routeTheme === 'woodland' ? 0.9 : 0.74)) continue;
        const x = gx * span + 2 + Math.floor(hash2(gx, gz, this.terrainSeed + 51) * Math.max(1, span - 4));
        const z = gz * span + 2 + Math.floor(hash2(gx, gz, this.terrainSeed + 52) * Math.max(1, span - 4));
        if (!this.isWildTerrain(x, z) || Math.abs(x) > MAP_BOUNDS.maxX - 3 || z < MAP_BOUNDS.minZ + 3 || z > MAP_BOUNDS.maxZ - 3) continue;
        if ((Math.abs(x) < 24 && z >= LEGACY_MIN_Z - 2 && z <= LEGACY_MAX_Z + 2) ||
            onSideTrail(x, z, 3) || insideLandmark(x, z, 2)) continue;
        const ground = this.terrainHeight(x, z);
        if (this.wildStone(x, ground, z, ground) !== BLOCK.GRASS) continue;
        const trunk = this.routeTheme === 'woodland' ? 5 + Math.floor(hash2(gx, gz, this.terrainSeed + 53) * 3) : 3 + Math.floor(hash2(gx, gz, this.terrainSeed + 53) * 3);
        if (this.routeTheme === 'woodland') {
          for (let dy = 2; dy <= trunk + 2; dy++) {
            const radius = Math.max(0, Math.floor((trunk + 3 - dy) / 2));
            for (let dz = -radius; dz <= radius; dz++) for (let dx = -radius; dx <= radius; dx++) {
              if (Math.abs(dx) === radius && Math.abs(dz) === radius && radius > 0) continue;
              if (ground + dy <= this.terrainHeight(x + dx, z + dz)) continue;
              put(x + dx, ground + dy, z + dz, BLOCK.LEAVES);
            }
          }
        } else {
          for (let dy = -1; dy <= 1; dy++) {
            const radius = dy === 1 ? 1 : 2;
            for (let dz = -radius; dz <= radius; dz++) for (let dx = -radius; dx <= radius; dx++) {
              if ((Math.abs(dx) === radius && Math.abs(dz) === radius) || ground + trunk + dy <= this.terrainHeight(x + dx, z + dz)) continue;
              put(x + dx, ground + trunk + dy, z + dz, BLOCK.LEAVES);
            }
          }
        }
        for (let dy = 1; dy <= trunk; dy++) put(x, ground + dy, z, dy === 1 && this.routeTheme === 'woodland' ? BLOCK.COBBLESTONE : BLOCK.LOG);
      }
    }
  }

  stampWildScenery(put, startX, startZ) {
    if (this.run.terrainVersion === 0) return;
    for (let z = startZ; z < startZ + CHUNK_SIZE; z++) for (let x = startX; x < startX + CHUNK_SIZE; x++) {
      if (!this.isWildTerrain(x, z) || onSideTrail(x, z, 2) || insideLandmark(x, z, 2)) continue;
      if (Math.abs(x) <= 40 && z >= LEGACY_MIN_Z && z <= LEGACY_MAX_Z) continue;
      const ground = this.terrainHeight(x, z);
      if (this.wildStone(x, ground, z, ground) !== BLOCK.GRASS) continue;
      const scatter = hash2(x, z, this.terrainSeed + 74);
      if (this.routeTheme === 'quarry') {
        if (scatter < 0.045) {
          put(x, ground + 1, z, BLOCK.COBBLESTONE);
          if (scatter < 0.018) put(x, ground + 2, z, BLOCK.STONE);
        } else if (scatter > 0.975) put(x, ground + 1, z, BLOCK.IRON_ORE);
      } else if (scatter < 0.016 && hash2(x, z, this.terrainSeed + 76) > 0.52) put(x, ground + 1, z, BLOCK.LEAVES);
      else if (scatter > 0.982 && hash2(x, z, this.terrainSeed + 77) > 0.57) put(x, ground + 1, z, BLOCK.STONE);
    }
  }

  stampLandmarks(put, box) {
    if (this.run.terrainVersion === 0) return;
    const trails = this.routeTheme === 'woodland' ? [LANDMARKS.woodland]
      : this.routeTheme === 'quarry' ? [LANDMARKS.quarry] : [LANDMARKS.woodland, LANDMARKS.quarry];
    for (const { x: destinationX, z } of trails) {
      const startX = destinationX < 0 ? -3 : 5;
      const endX = destinationX + Math.sign(destinationX) * 7;
      for (let x = Math.min(startX, endX); x <= Math.max(startX, endX); x++) {
        for (let dz = -1; dz <= 1; dz++) {
          put(x, this.terrainHeight(x, z + dz), z + dz, destinationX < 0 ? BLOCK.PATH : BLOCK.GRAVEL);
        }
      }
    }
    for (const [x, z, material] of [[-7, 16, BLOCK.LOG], [-18, 20, BLOCK.LOG], [12, 57, BLOCK.STONE_BRICKS], [18, 61, BLOCK.STONE_BRICKS]]) {
      if (this.routeTheme === 'woodland' && x > 0 || this.routeTheme === 'quarry' && x < 0) continue;
      const floor = this.terrainHeight(x, z);
      box(x, floor + 1, z, x, floor + 3, z, material);
      put(x, floor + 4, z, BLOCK.TORCH);
    }

    if (this.routeTheme !== 'quarry') {
    // The pine clearing has a shallow pool and an open shelter built from timber.
    for (let z = 9; z <= 13; z++) for (let x = -62; x <= -53; x++) {
      const floor = woodlandPondFloor(x, z);
      if (floor === null) continue;
      put(x, floor, z, BLOCK.STONE);
      if (floor < 63) put(x, 63, z, BLOCK.WATER);
    }
    box(-60, 64, 21, -54, 64, 25, BLOCK.PLANKS);
    for (const x of [-60, -54]) for (const z of [21, 25]) box(x, 65, z, x, 68, z, BLOCK.LOG);
    box(-61, 69, 20, -53, 69, 26, BLOCK.PLANKS);
    box(-60, 70, 21, -54, 70, 25, BLOCK.LOG);
    box(-58, 71, 22, -56, 71, 24, BLOCK.PLANKS);
    put(-59, 65, 24, BLOCK.TORCH);
    put(-55, 65, 24, BLOCK.TORCH);
    for (const [x, z, height] of [[-49, 13, 7], [-50, 24, 8], [-58, 7, 8], [-65, 13, 7], [-66, 23, 8], [-63, 27, 6], [-49, 28, 6]]) {
      const floor = this.terrainHeight(x, z);
      for (let dy = 0; dy < 6; dy++) {
        const radius = dy < 2 ? 2 : dy < 5 ? 1 : 0;
        for (let dz = -radius; dz <= radius; dz++) for (let dx = -radius; dx <= radius; dx++) {
          if (radius > 0 && Math.abs(dx) === radius && Math.abs(dz) === radius) continue;
          put(x + dx, floor + height - 3 + dy, z + dz, BLOCK.LEAVES);
        }
      }
      box(x, floor + 1, z, x, floor + height, z, BLOCK.LOG);
    }
    }

    if (this.routeTheme !== 'woodland') {
    // The quarry has exposed stepped walls and a timber frame framing its walkable cut.
    for (const sign of [-1, 1]) for (let x = 47; x <= 66; x++) {
      const wallZ = 59 + 6 * sign;
      const cap = 63 + Math.floor(hash2(x, wallZ, this.terrainSeed + 81) * 3);
      box(x, 60, wallZ, x, cap, wallZ, BLOCK.STONE);
      box(x, 61, wallZ + sign, x, cap + 1, wallZ + sign, BLOCK.STONE);
      if ((x + sign + 3) % 5 === 0) put(x, 62, wallZ, BLOCK.IRON_ORE);
      if ((x - sign) % 9 === 0) put(x, 63, wallZ, BLOCK.EMERALD_ORE);
    }
    for (const x of [47, 61]) {
      for (const z of [56, 62]) {
        box(x, 61, z, x, 64, z, BLOCK.LOG);
        put(x, 65, z, BLOCK.TORCH);
      }
      box(x, 65, 57, x, 65, 61, BLOCK.PLANKS);
    }
    for (let z = 55; z <= 63; z++) put(64, this.terrainHeight(64, z) + 1, z, BLOCK.RAIL);
    }
  }

  stampRouteTheme(put, box) {
    if (this.routeTheme === 'mine_line') return;
    const woodland = this.routeTheme === 'woodland';
    const campFloor = woodland ? BLOCK.PATH : BLOCK.GRAVEL;
    box(-12, 60, -18, 12, 60, 12, campFloor);
    for (let z = 14; z <= 72; z++) for (let x = -5; x <= 5; x++) {
      if (x !== 0) put(x, 60, z, woodland ? BLOCK.GRASS : BLOCK.GRAVEL);
    }
    for (let z = 104; z <= 113; z++) for (let x = -16; x <= 16; x++) {
      if (Math.abs(x) > 12) put(x, 57, z, woodland ? BLOCK.GRASS : BLOCK.GRAVEL);
    }
    box(-7, 61, 72, 7, 72, 88, BLOCK.AIR);
    box(-12, 59, 89, 12, 72, 104, BLOCK.AIR);
    if (woodland) {
      for (const x of [-11, 11]) for (const z of [-15, -9, -3, 4, 9]) {
        box(x, 61, z, x, 65, z, BLOCK.LOG);
        box(x - 2, 64, z - 2, x + 2, 67, z + 2, BLOCK.LEAVES);
      }
      for (const x of [-12, 12]) for (let z = 89; z <= 104; z += 5) {
        box(x, 62, z, x, 66, z, BLOCK.LOG);
        box(x - 1, 65, z - 1, x + 1, 68, z + 1, BLOCK.LEAVES);
      }
      box(-12, 53, 72, -12, 60, 88, BLOCK.STONE_BRICKS);
      box(12, 53, 72, 12, 60, 88, BLOCK.STONE_BRICKS);
      box(-12, 61, 72, -12, 61, 88, BLOCK.GRASS);
      box(12, 61, 72, 12, 61, 88, BLOCK.GRASS);
    } else {
      for (let z = -15; z <= 8; z += 5) for (const x of [-10, 10]) {
        box(x, 61, z, x, 62 + (z + 15) % 3, z, BLOCK.COBBLESTONE);
      }
      box(-10, 61, -15, -6, 64, -12, BLOCK.STONE_BRICKS);
      box(6, 61, -15, 10, 63, -9, BLOCK.STONE_BRICKS);
      box(9, 61, -7, 9, 70, -7, BLOCK.LOG);
      box(5, 70, -7, 13, 70, -7, BLOCK.PLANKS);
      box(12, 68, -7, 12, 69, -7, BLOCK.FENCE);
      for (const sign of [-1, 1]) {
        for (let x = 9; x <= 15; x++) {
          const top = 54 + Math.floor((x - 9) / 2) * 2;
          for (let z = 72; z <= 104; z++) {
            if (z >= 89 && z <= 92 || x <= 10 && z >= 83 && z <= 94) continue;
            box(sign * x, 53, z, sign * x, top, z, x < 12 ? BLOCK.COBBLESTONE : BLOCK.STONE);
            if ((x === 10 || x === 14) && z % 9 === 0) put(sign * x, top + 1, z, BLOCK.IRON_ORE);
          }
        }
      }
      box(-15, 58, 106, -6, 58, 116, BLOCK.GRAVEL);
      box(7, 58, 106, 15, 58, 116, BLOCK.GRAVEL);
      box(-15, 59, 106, -15, 63, 116, BLOCK.COBBLESTONE);
      box(15, 59, 106, 15, 63, 116, BLOCK.COBBLESTONE);
      box(-14, 59, 119, -14, 66, 119, BLOCK.LOG);
      box(-16, 66, 117, -11, 66, 121, BLOCK.PLANKS);
    }
  }

  getSpawn() {
    return new THREE.Vector3(CHECKPOINTS.camp.x, CHECKPOINTS.camp.y, CHECKPOINTS.camp.z);
  }

  villagesNearChunk() {
    return [];
  }

  updateChunks(position, immediate = false) {
    const centerX = Math.floor(position.x / CHUNK_SIZE);
    const centerZ = Math.floor(position.z / CHUNK_SIZE);
    if (!immediate && this.chunkCenter && centerX === this.chunkCenter.x && centerZ === this.chunkCenter.z) {
      for (let index = 0; index < 1 && this.pendingChunks.length; index++) {
        const next = this.pendingChunks.shift(); this.loadChunk(next.cx, next.cz);
      }
      return;
    }
    this.chunkCenter = { x: centerX, z: centerZ };
    const desired = [];
    for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) desired.push({ cx: centerX + dx, cz: centerZ + dz, distance: dx * dx + dz * dz });
    desired.sort((a, b) => a.distance - b.distance);
    this.desiredChunks = desired;
    for (const [key, chunk] of this.chunks) if (Math.abs(chunk.cx - centerX) > 3 || Math.abs(chunk.cz - centerZ) > 3) {
      this.disposeChunk(chunk); this.chunks.delete(key);
    }
    this.pendingChunks = desired.filter(({ cx, cz }) => !this.chunks.has(this.chunkKey(cx, cz)));
    if (!immediate) {
      for (let index = 0; index < 1 && this.pendingChunks.length; index++) {
        const next = this.pendingChunks.shift(); this.loadChunk(next.cx, next.cz);
      }
      return;
    }
    for (const { cx, cz } of this.pendingChunks) {
      const heights = new Int16Array(CHUNK_SIZE * CHUNK_SIZE);
      const data = this.generateChunkData(cx, cz, heights);
      this.chunks.set(this.chunkKey(cx, cz), { cx, cz, data, heights, group: null });
    }
    this.pendingChunks = [];
    for (const { cx, cz } of desired) this.rebuildChunk(cx, cz);
  }

  generateChunkData(cx, cz, heights = new Int16Array(CHUNK_SIZE * CHUNK_SIZE)) {
    const data = new Uint8Array(CHUNK_SIZE * CHUNK_SIZE * WORLD_HEIGHT);
    const startX = cx * CHUNK_SIZE;
    const startZ = cz * CHUNK_SIZE;
    const put = (x, y, z, id) => {
      if (x < startX || x >= startX + CHUNK_SIZE || z < startZ || z >= startZ + CHUNK_SIZE || y < 0 || y >= WORLD_HEIGHT) return;
      data[this.index(x - startX, y, z - startZ)] = id;
    };
    const box = (x1, y1, z1, x2, y2, z2, id) => {
      for (let z = Math.max(startZ, z1); z <= Math.min(startZ + CHUNK_SIZE - 1, z2); z++) {
        for (let x = Math.max(startX, x1); x <= Math.min(startX + CHUNK_SIZE - 1, x2); x++) {
          for (let y = y1; y <= y2; y++) put(x, y, z, id);
        }
      }
    };

    for (let lz = 0; lz < CHUNK_SIZE; lz++) for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      const x = startX + lx;
      const z = startZ + lz;
      const inside = x >= MAP_BOUNDS.minX && x <= MAP_BOUNDS.maxX && z >= MAP_BOUNDS.minZ && z <= MAP_BOUNDS.maxZ;
      if (!inside) {
        const edgeX = Math.max(MAP_BOUNDS.minX, Math.min(MAP_BOUNDS.maxX, x));
        const edgeZ = Math.max(MAP_BOUNDS.minZ, Math.min(MAP_BOUNDS.maxZ, z));
        const distance = Math.hypot(x - edgeX, z - edgeZ);
        if (distance > 49) continue;
        const edgeHeight = this.terrainHeight(edgeX, edgeZ);
        const rise = 1 - Math.exp(-distance / 17);
        const hills = 4 + terrainNoise(x, z, 17, this.terrainSeed + 87) * 14;
        const height = Math.round(edgeHeight + rise * hills);
        for (let y = WILD_BEDROCK_Y; y < height; y++) put(x, y, z, BLOCK.STONE);
        put(x, height, z, BLOCK.GRASS);
        if (this.routeTheme !== 'quarry' && distance > 3 && distance < 35 && lx > 0 && lx < CHUNK_SIZE - 1 && lz > 0 && lz < CHUNK_SIZE - 1
            && (x + 1001) % 5 === 0 && (z + 1001) % 5 === 0 && hash2(x, z, this.terrainSeed + 88) < 0.36) {
          for (let y = 1; y <= 4; y++) put(x, height + y, z, BLOCK.LOG);
          for (let dy = 3; dy <= 6; dy++) {
            const width = dy < 5 ? 1 : 0;
            if (!width) put(x, height + dy, z, BLOCK.LEAVES);
            else for (const [dx, dz] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]]) put(x + dx, height + dy, z + dz, BLOCK.LEAVES);
          }
        }
        continue;
      }
      const wild = this.isWildTerrain(x, z);
      const ground = this.terrainHeight(x, z);
      heights[lz * CHUNK_SIZE + lx] = ground;
      if (wild) {
        put(x, WILD_BEDROCK_Y, z, BLOCK.BEDROCK);
        for (let y = WILD_BEDROCK_Y + 1; y <= ground; y++) put(x, y, z, this.wildStone(x, y, z, ground));
      } else {
        for (let y = Math.max(0, ground - 5); y < ground; y++) put(x, y, z, BLOCK.STONE);
        put(x, ground, z, topBlock(x, z));
      }
    }
    this.stampWildTrees(put, startX, startZ);
    this.stampWildScenery(put, startX, startZ);
    this.stampLandmarks(put, box);

    this.stampCamp(put, box);
    this.stampRailway(put, box);
    this.stampWaterGate(put, box);
    this.stampMine(put, box);
    this.stampDock(put, box);
    this.stampRouteTheme(put, box);
    this.carveRoute(put);
    this.stampRunState(put);

    for (const [x, y, z] of this.run.minedBlocks ?? []) if (this.isWildTerrain(x, z)) put(x, y, z, BLOCK.AIR);
    for (const [x, y, z, id] of this.run.placedBlocks) if (!this.isProtectedSpawnCell(x, y, z)) put(x, y, z, id);
    for (const [x, y, z, id] of this.editsByChunk.get(this.chunkKey(cx, cz)) || []) if (!this.isProtectedSpawnCell(x, y, z)) put(x, y, z, id);
    for (const [key] of this.activeWater) {
      const [x, y, z] = key.split(',').map(Number);
      put(x, y, z, BLOCK.WATER);
    }
    for (let z = -8; z <= -5; z++) for (let x = -1; x <= 1; x++) for (let y = 61; y <= 63; y++) put(x, y, z, BLOCK.AIR);
    return data;
  }

  stampCamp(put, box) {
    box(-12, 60, -18, 12, 60, 12, BLOCK.PLANKS);
    box(-10, 61, -16, -5, 64, -10, BLOCK.PLANKS);
    box(-10, 65, -16, -5, 65, -10, BLOCK.LOG);
    box(6, 61, -15, 11, 63, -9, BLOCK.PLANKS);
    box(6, 64, -15, 11, 64, -9, BLOCK.LOG);
    box(-3, 61, 1, 3, 61, 6, BLOCK.STONE_BRICKS);
    box(-2, 62, 2, 2, 62, 5, BLOCK.CHEST);
    box(-1, 62, 3, 1, 62, 4, BLOCK.TORCH);
    box(-13, 61, -2, -13, 68, -2, BLOCK.LOG);
    box(-14, 68, -3, -12, 68, -1, BLOCK.PLANKS);
    box(-14, 67, -2, -14, 67, -2, BLOCK.TORCH);
    for (const [x, z] of [[-8, 8], [9, 6], [-16, -14], [16, -16]]) {
      box(x, 61, z, x, 65, z, BLOCK.LOG);
      box(x - 2, 64, z - 2, x + 2, 66, z + 2, BLOCK.LEAVES);
    }
    for (let x = -12; x <= 12; x++) if (Math.abs(x) > 1) put(x, 61, 12, BLOCK.FENCE);
    for (let z = -18; z < 12; z++) { put(-12, 61, z, BLOCK.FENCE); put(12, 61, z, BLOCK.FENCE); }
    for (const x of [-3, 3]) { put(x, 61, 12, BLOCK.LOG); put(x, 62, 12, BLOCK.TORCH); }
    for (let z = -8; z <= -5; z++) for (let x = -1; x <= 1; x++) for (let y = 61; y <= 63; y++) put(x, y, z, BLOCK.AIR);
  }

  stampRailway(put, box) {
    box(-2, 60, 14, 2, 60, 72, BLOCK.GRAVEL);
    for (let z = 14; z <= 72; z++) {
      put(0, 60, z, BLOCK.PLANKS);
      const broken = z === 34 || z === 35 || z === 58 || z === 59;
      put(0, 61, z, broken ? BLOCK.BROKEN_RAIL : BLOCK.RAIL);
    }
    box(6, 60, 28, 10, 60, 62, BLOCK.PATH);
    box(5, 61, 43, 9, 61, 49, BLOCK.PLANKS);
    box(5, 62, 43, 5, 65, 49, BLOCK.LOG);
    box(9, 62, 43, 9, 65, 49, BLOCK.LOG);
    box(5, 66, 43, 9, 66, 49, BLOCK.PLANKS);
    box(7, 62, 46, 7, 62, 46, BLOCK.CHEST);
    for (const z of [20, 40, 64]) for (const x of [-3, 3]) {
      box(x, 61, z, x, 64, z, BLOCK.LOG);
      put(x, 65, z, BLOCK.TORCH);
    }
    box(9, 61, 50, 11, 61, 54, BLOCK.STONE_BRICKS);
    box(10, 62, 52, 10, 62, 52, BLOCK.CHEST);
  }

  stampWaterGate(put, box) {
    box(-7, 53, 72, 7, 53, 88, BLOCK.STONE_BRICKS);
    box(-8, 54, 72, -8, 64, 88, BLOCK.STONE_BRICKS);
    box(8, 54, 72, 8, 64, 88, BLOCK.STONE_BRICKS);
    box(-8, 64, 72, 8, 64, 88, BLOCK.STONE_BRICKS);
    box(-2, 54, 72, 2, 63, 72, BLOCK.AIR);
    for (let y = 53; y <= 61; y++) {
      put(-3, y, 80, BLOCK.IRON_ORE);
      put(3, y, 80, BLOCK.IRON_ORE);
    }
    box(-3, 54, 80, 3, 61, 80, BLOCK.AIR);
    box(-5, 53, 74, -5, 53, 76, BLOCK.STONE_BRICKS);
    box(-4, 54, 73, -2, 56, 76, BLOCK.AIR);
    put(-4, 54, 75, BLOCK.ANVIL);
    box(5, 53, 82, 5, 53, 84, BLOCK.STONE_BRICKS);
    box(2, 54, 82, 5, 56, 84, BLOCK.AIR);
    put(4, 54, 83, BLOCK.ANVIL);
    box(-12, 54, 70, -12, 70, 70, BLOCK.STONE_BRICKS);
    box(-13, 70, 69, -11, 70, 71, BLOCK.PLANKS);
    put(-12, 69, 70, BLOCK.TORCH);
  }

  stampMine(put, box) {
    box(-12, 53, 88, 12, 53, 104, BLOCK.STONE);
    box(-13, 54, 88, -13, 61, 104, BLOCK.COBBLESTONE);
    box(13, 54, 88, 13, 61, 104, BLOCK.COBBLESTONE);
    box(-13, 61, 88, 13, 61, 104, BLOCK.COBBLESTONE);
    box(-3, 54, 89, 3, 58, 103, BLOCK.AIR);
    box(-7, 54, 92, -5, 56, 96, BLOCK.STONE_BRICKS);
    box(-7, 55, 94, -7, 55, 94, BLOCK.CHEST);
    box(-8, 54, 95, -5, 58, 97, BLOCK.AIR);
    for (const [x, z] of [[-9, 91], [9, 96], [-9, 101], [8, 90]]) {
      box(x, 54, z, x, 57, z, BLOCK.EMERALD_ORE);
      put(x, 58, z, BLOCK.TORCH);
    }
    box(-2, 54, 102, 2, 58, 104, BLOCK.AIR);
    box(-3, 54, 103, 3, 58, 103, BLOCK.STONE_BRICKS);
    box(-1, 55, 103, 1, 57, 103, BLOCK.AIR);
  }

  stampDock(put, box) {
    box(-16, 57, 104, 16, 57, 136, BLOCK.PLANKS);
    box(-15, 58, 106, -6, 63, 116, BLOCK.PLANKS);
    box(-15, 64, 106, -6, 64, 116, BLOCK.LOG);
    box(7, 58, 106, 15, 62, 116, BLOCK.PLANKS);
    box(7, 63, 106, 15, 63, 116, BLOCK.LOG);
    box(-14, 58, 106, -14, 70, 106, BLOCK.LOG);
    box(-15, 70, 105, 16, 70, 107, BLOCK.PLANKS);
    box(-13, 69, 106, 13, 69, 106, BLOCK.LOG);
    box(12, 58, 119, 12, 65, 119, BLOCK.LOG);
    box(10, 65, 118, 14, 65, 120, BLOCK.PLANKS);
    for (const x of [-6, 0, 6]) for (let z = 114; z <= 132; z++) put(x, 59, z, BLOCK.RAIL);
    box(-12, 58, 113, 12, 58, 132, BLOCK.STONE_BRICKS);
    box(-12, 58, 112, 12, 62, 112, BLOCK.STONE_BRICKS);
    box(-2, 59, 112, 2, 61, 112, BLOCK.AIR);
    box(9, 59, 108, 11, 59, 110, BLOCK.CHEST);
    box(8, 59, 108, 12, 62, 117, BLOCK.AIR);
    box(9, 59, 108, 11, 59, 110, BLOCK.CHEST);
    for (const [x, z] of [[-14, 120], [14, 128], [-14, 132], [14, 108]]) {
      box(x, 58, z, x, 64, z, BLOCK.LOG);
      put(x, 65, z, BLOCK.TORCH);
    }
    for (let z = 113; z <= 133; z++) { put(-12, 59, z, BLOCK.FENCE); put(12, 59, z, BLOCK.FENCE); }
    for (let x = -12; x <= 12; x++) put(x, 59, 133, BLOCK.FENCE);
  }

  carveRoute(put) {
    for (let z = 72; z <= 79; z++) {
      const floor = z <= 78 ? 60 - (z - 72) : 53;
      for (let x = -2; x <= 2; x++) {
        for (let y = floor + 1; y <= 63; y++) put(x, y, z, BLOCK.AIR);
        put(x, floor, z, z <= 78 ? BLOCK.STONE_BRICK_STAIRS : BLOCK.STONE_BRICKS);
        if (z <= 78) this.blockStates.set(`${x},${floor},${z}`, { facing: 0, open: false });
      }
    }
    for (let z = 72; z <= 78; z++) {
      const floor = 60 - (z - 72);
      for (let x = 5; x <= 7; x++) {
        for (let y = floor + 1; y <= 63; y++) put(x, y, z, BLOCK.AIR);
        put(x, floor, z, BLOCK.STONE_BRICK_STAIRS);
        this.blockStates.set(`${x},${floor},${z}`, { facing: 0, open: false });
      }
    }
    for (let z = 103; z <= 108; z++) {
      const floor = z <= 107 ? 54 + (z - 103) : 58;
      for (let x = -2; x <= 2; x++) {
        for (let y = floor + 1; y <= 63; y++) put(x, y, z, BLOCK.AIR);
        put(x, floor, z, z <= 107 ? BLOCK.STONE_BRICK_STAIRS : BLOCK.STONE_BRICKS);
        if (z <= 107) this.blockStates.set(`${x},${floor},${z}`, { facing: 2, open: false });
      }
    }
    // The lower valve alcove connects to the post-gate mine along the east wall.
    for (let z = 83; z <= 94; z++) {
      for (let x = z <= 87 ? 5 : 8; x <= 10; x++) {
        put(x, 53, z, BLOCK.PATH);
        for (let y = 54; y <= 57; y++) put(x, y, z, BLOCK.AIR);
      }
      for (let y = 54; y <= 58; y++) {
        put(11, y, z, BLOCK.STONE_BRICKS);
        if (z >= 88 && z <= 93) put(7, y, z, BLOCK.STONE_BRICKS);
      }
    }
  }

  isProtectedSpawnCell(x, y, z) {
    return x >= -1 && x <= 1 && z >= -8 && z <= -5 && y >= 61 && y <= 63;
  }

  stampRunState(put) {
    const run = this.run;
    for (let z = 73; z <= 87; z++) for (let x = -4; x <= 4; x++) {
      if ((z <= 79 && Math.abs(x) <= 2) || (z === 80 && Math.abs(x) <= 3)) continue;
      if ((x < -2 && z <= 76) || (x >= 2 && z >= 82 && z <= 84)) continue;
      const top = z <= 79 ? 60 : 58;
      const level = top - Math.floor(run.progress.water.drained / 24);
      for (let y = 54; y <= top; y++) put(x, y, z, y <= level ? BLOCK.WATER : BLOCK.AIR, true);
    }
    for (const key of run.progress.railRepairs) {
      const [x, z] = key.split(',').map(Number);
      if ([34, 35, 58, 59].includes(z) && x === 0) put(x, 61, z, BLOCK.RAIL);
    }
    for (let x = -3; x <= 3; x++) for (let y = 54; y <= 60; y++) put(x, y, 80, run.progress.valves.upper ? BLOCK.AIR : BLOCK.IRON_ORE);
    const shortcutOpen = run.progress.valves.lower || run.progress.shortcutGateOpen;
    for (let x = 8; x <= 10; x++) for (let y = 54; y <= 56; y++) {
      put(x, y, 88, shortcutOpen ? BLOCK.AIR : BLOCK.FENCE_GATE);
      if (!shortcutOpen && !this.blockStates.has(`${x},${y},88`)) this.blockStates.set(`${x},${y},88`, { facing: 0, open: false });
    }
  }

  restoreBucketWater(run) {
    this.activeWater.clear();
    for (const [x, y, z, level] of run.waterFlows) {
      if ([x, z, level].every(Number.isInteger) && this.inBounds(x, y, z) && level > 0 && level < 7) this.activeWater.set(`${x},${y},${z}`, level);
    }
    for (const [x, y, z] of run.waterSources) {
      if ([x, z].every(Number.isInteger) && this.inBounds(x, y, z)) this.activeWater.set(`${x},${y},${z}`, 7);
    }
  }

  applyRunState(run, { restoreFluids = false } = {}) {
    this.run = run;
    this.lastDrainStep = Math.floor(run.progress.water.drained / 24);
    if (restoreFluids) this.restoreBucketWater(run);
    const placedKeys = new Set(run.placedBlocks.map(([x, y, z]) => `${x},${y},${z}`));
    const changedChunks = new Set();
    const put = (x, y, z, id, reservoir = false) => {
      if (!this.isChunkLoaded(x, z)) return;
      const previous = this.getBlock(x, y, z);
      const key = `${x},${y},${z}`;
      if (previous === id || placedKeys.has(key) || this.activeWater.has(key)) return;
      if (reservoir && previous !== BLOCK.AIR && previous !== BLOCK.WATER) return;
      this.setRawBlock(x, y, z, id);
      this.collectChunksAroundBlock(x, z, changedChunks);
    };
    this.stampRunState(put);
    this.rebuildChunkKeys(changedChunks);
  }

  updateWater(delta) {
    if (!this.run || delta <= 0 || !this.run.progress.valves.upper) return;
    const water = this.run.progress.water;
    if (water.gateOpen || water.drained >= 168) return;
    water.drained = Math.min(168, water.drained + delta * 8);
    const step = Math.floor(water.drained / 24);
    if (step !== this.lastDrainStep) {
      this.lastDrainStep = step;
      this.applyRunState(this.run);
    }
    if (water.drained >= 168) water.gateOpen = true;
  }

  encodeData() {
    return { ...super.encodeData(), adventure: { mapId: 'abandoned-mine-line', mapVersion: 1 } };
  }
}
