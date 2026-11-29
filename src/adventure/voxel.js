import * as THREE from 'three';

export const WORLD_HEIGHT = 96;
export const CHUNK_SIZE = 16;
export const BLOCK = Object.freeze({
  AIR: 0,
  GRASS: 1,
  STONE: 3,
  COBBLESTONE: 4,
  WATER: 6,
  LOG: 7,
  LEAVES: 8,
  PLANKS: 9,
  IRON_ORE: 12,
  GLASS: 14,
  STONE_BRICKS: 17,
  TORCH: 19,
  BEDROCK: 20,
  PATH: 23,
  EMERALD_ORE: 24,
  CHEST: 25,
  ANVIL: 27,
  FENCE: 31,
  FENCE_GATE: 32,
  STAIRS: 33,
  STONE_BRICK_STAIRS: 42,
  GRAVEL: 45,
  RAIL: 55,
  BROKEN_RAIL: 56,
});

export const BLOCKS = Object.freeze({
  [BLOCK.GRASS]: { name: '草方块', tiles: [1, 1, 0, 2, 1, 1], color: '#6f9f43' },
  [BLOCK.STONE]: { name: '石头', tiles: [3, 3, 3, 3, 3, 3], color: '#85898b' },
  [BLOCK.COBBLESTONE]: { name: '圆石', tiles: [4, 4, 4, 4, 4, 4], color: '#727779' },
  [BLOCK.WATER]: { name: '水', tiles: [6, 6, 6, 6, 6, 6], color: '#3d83c5', solid: false, transparent: true, fluid: true },
  [BLOCK.LOG]: { name: '橡木原木', tiles: [8, 8, 7, 7, 8, 8], color: '#765437' },
  [BLOCK.LEAVES]: { name: '橡树树叶', tiles: [9, 9, 9, 9, 9, 9], color: '#487d39' },
  [BLOCK.PLANKS]: { name: '橡木木板', tiles: [10, 10, 10, 10, 10, 10], color: '#b68a55' },
  [BLOCK.IRON_ORE]: { name: '铁矿石', tiles: [14, 14, 14, 14, 14, 14], color: '#8e8174' },
  [BLOCK.GLASS]: { name: '玻璃', tiles: [16, 16, 16, 16, 16, 16], color: '#b8dce1', transparent: true },
  [BLOCK.STONE_BRICKS]: { name: '石砖', tiles: [19, 19, 19, 19, 19, 19], color: '#7e8484' },
  [BLOCK.TORCH]: { name: '火把', tiles: [24, 24, 24, 24, 24, 24], color: '#ffc95c', solid: false, emissive: true },
  [BLOCK.BEDROCK]: { name: '基岩', tiles: [3, 3, 3, 3, 3, 3], color: '#35393b' },
  [BLOCK.PATH]: { name: '土路', tiles: [26, 26, 26, 26, 26, 26], color: '#9b885c' },
  [BLOCK.EMERALD_ORE]: { name: '绿宝石矿石', tiles: [28, 28, 28, 28, 28, 28], color: '#5c7166' },
  [BLOCK.CHEST]: { name: '箱子', tiles: [29, 29, 29, 29, 30, 25], color: '#9a6c3e' },
  [BLOCK.ANVIL]: { name: '铁砧', tiles: [23, 23, 23, 19, 20, 20], color: '#586062' },
  [BLOCK.FENCE]: { name: '橡木栅栏', tiles: [10, 10, 10, 10, 10, 10], color: '#9a7046', shape: 'fence' },
  [BLOCK.FENCE_GATE]: { name: '橡木栅栏门', tiles: [10, 10, 10, 10, 10, 10], color: '#9a7046', shape: 'gate' },
  [BLOCK.STAIRS]: { name: '橡木楼梯', tiles: [10, 10, 10, 10, 10, 10], color: '#b68a55', shape: 'stairs' },
  [BLOCK.STONE_BRICK_STAIRS]: { name: '石砖楼梯', tiles: [19, 19, 19, 19, 19, 19], color: '#7e8484', shape: 'stairs' },
  [BLOCK.GRAVEL]: { name: '沙砾', tiles: [5, 5, 5, 5, 5, 5], color: '#8a8780' },
  [BLOCK.RAIL]: { name: '铁轨', tiles: [42, 42, 42, 42, 42, 42], color: '#9aa3a6', solid: false, shape: 'rail' },
  [BLOCK.BROKEN_RAIL]: { name: '断裂铁轨', tiles: [43, 43, 43, 43, 43, 43], color: '#7b6a56', solid: false, shape: 'broken_rail' },
});

export const FACES = Object.freeze([
  { normal: [1, 0, 0], corners: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], shade: 0.83 },
  { normal: [-1, 0, 0], corners: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], shade: 0.76 },
  { normal: [0, 1, 0], corners: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], shade: 1 },
  { normal: [0, -1, 0], corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], shade: 0.58 },
  { normal: [0, 0, 1], corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], shade: 0.9 },
  { normal: [0, 0, -1], corners: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], shade: 0.72 },
]);

const ATLAS_COLUMNS = 8;
const ATLAS_ROWS = 6;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function hash2(x, z, seed = 0) {
  let value = Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263) ^ Math.imul(seed | 0, 1442695041);
  value = Math.imul(value ^ (value >>> 13), 1274126177);
  return ((value ^ (value >>> 16)) >>> 0) / 4294967295;
}

export function hash3(x, y, z, seed = 0) {
  let value = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 1103515245) ^ Math.imul(z | 0, 668265263) ^ Math.imul(seed | 0, 1442695041);
  value = Math.imul(value ^ (value >>> 13), 1274126177);
  return ((value ^ (value >>> 16)) >>> 0) / 4294967295;
}

function noisyFill(ctx, x, y, base, variance, seed, count = 28) {
  ctx.fillStyle = base;
  ctx.fillRect(x, y, 32, 32);
  const color = new THREE.Color(base);
  for (let index = 0; index < count * 8; index++) {
    const shade = (hash2(index, seed, x + y) - 0.5) * variance;
    const pixel = color.clone().offsetHSL(0, 0, shade);
    ctx.fillStyle = `#${pixel.getHexString()}`;
    ctx.fillRect(x + Math.floor(hash2(index, seed, 3) * 32), y + Math.floor(hash2(index, seed, 7) * 32), 1, 1);
  }
}

export function createAtlasTexture() {
  const tileSize = 32;
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_COLUMNS * tileSize;
  canvas.height = ATLAS_ROWS * tileSize;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const tile = (index, draw) => {
    ctx.save();
    ctx.translate((index % ATLAS_COLUMNS) * tileSize, Math.floor(index / ATLAS_COLUMNS) * tileSize);
    draw();
    ctx.restore();
  };
  tile(0, () => noisyFill(ctx, 0, 0, '#699b43', 0.12, 1, 45));
  tile(1, () => {
    noisyFill(ctx, 0, 0, '#886145', 0.13, 2, 35);
    ctx.fillStyle = '#63953e'; ctx.fillRect(0, 0, 32, 7);
    for (let x = 0; x < 32; x++) {
      ctx.fillStyle = x % 3 ? '#6b9b45' : '#547f36';
      ctx.fillRect(x, 5, 1, 3 + Math.floor(hash2(x, 2, 9) * 6));
    }
  });
  tile(2, () => noisyFill(ctx, 0, 0, '#886145', 0.16, 3, 42));
  tile(3, () => noisyFill(ctx, 0, 0, '#85898a', 0.09, 4, 30));
  tile(4, () => {
    noisyFill(ctx, 0, 0, '#62696b', 0.08, 5, 22);
    ctx.strokeStyle = '#454b4d'; ctx.lineWidth = 2;
    for (let y = 0; y < 32; y += 8) for (let x = y % 16 ? -4 : 0; x < 32; x += 12) {
      ctx.strokeRect(x + 1, y + 1, 10, 6); ctx.fillStyle = '#929798'; ctx.fillRect(x + 3, y + 2, 6, 2);
    }
  });
  tile(5, () => noisyFill(ctx, 0, 0, '#d9cc94', 0.07, 6, 26));
  tile(6, () => {
    ctx.fillStyle = '#3d83bd'; ctx.fillRect(0, 0, 32, 32);
    for (let y = 2; y < 32; y += 7) {
      ctx.fillStyle = '#65a5d2'; ctx.fillRect((y * 3) % 18, y, 12, 1);
      ctx.fillStyle = '#2f6fa9'; ctx.fillRect((y * 5) % 22, y + 2, 9, 1);
    }
  });
  tile(7, () => {
    noisyFill(ctx, 0, 0, '#aa8151', 0.06, 7, 18);
    ctx.strokeStyle = '#765231'; ctx.lineWidth = 2;
    for (let radius = 4; radius < 17; radius += 5) ctx.strokeRect(16 - radius, 16 - radius, radius * 2, radius * 2);
    ctx.fillStyle = '#765231'; ctx.fillRect(14, 14, 4, 4);
  });
  tile(8, () => {
    noisyFill(ctx, 0, 0, '#6f4d32', 0.12, 8, 28);
    for (let x = 2; x < 32; x += 7) { ctx.fillStyle = x % 2 ? '#8a6542' : '#563b28'; ctx.fillRect(x, 0, 2, 32); }
  });
  tile(9, () => {
    noisyFill(ctx, 0, 0, '#477b36', 0.2, 9, 60);
    ctx.clearRect(4, 5, 3, 3); ctx.clearRect(22, 10, 2, 3); ctx.clearRect(12, 24, 3, 2); ctx.clearRect(27, 26, 3, 3);
  });
  tile(10, () => {
    noisyFill(ctx, 0, 0, '#b58a54', 0.08, 10, 24);
    ctx.fillStyle = '#805e37';
    for (let y = 7; y < 32; y += 8) ctx.fillRect(0, y, 32, 1);
    ctx.fillRect(9, 0, 1, 7); ctx.fillRect(24, 8, 1, 7); ctx.fillRect(15, 16, 1, 7); ctx.fillRect(5, 24, 1, 8);
  });
  const ore = (index, colorA, colorB, seed) => tile(index, () => {
    noisyFill(ctx, 0, 0, '#85898a', 0.09, seed, 25);
    [[5, 6], [19, 4], [11, 15], [24, 18], [6, 24], [20, 27]].forEach(([x, y], spot) => {
      ctx.fillStyle = spot % 2 ? colorA : colorB; ctx.fillRect(x, y, 5, 4); ctx.fillRect(x + 1, y - 2, 3, 2);
      ctx.fillStyle = '#d6dedc'; ctx.fillRect(x + 1, y, 2, 1);
    });
  });
  ore(14, '#b58c70', '#d3ae8c', 14);
  ore(28, '#1ea45b', '#52ed8b', 28);
  tile(16, () => {
    ctx.clearRect(0, 0, 32, 32); ctx.fillStyle = 'rgba(194,232,238,0.18)'; ctx.fillRect(0, 0, 32, 32);
    ctx.fillStyle = 'rgba(216,247,250,0.8)'; ctx.fillRect(0, 0, 32, 2); ctx.fillRect(0, 30, 32, 2); ctx.fillRect(0, 0, 2, 32); ctx.fillRect(30, 0, 2, 32);
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillRect(5, 5, 2, 10); ctx.fillRect(7, 5, 6, 2);
  });
  tile(19, () => {
    noisyFill(ctx, 0, 0, '#7e8484', 0.08, 19, 20);
    ctx.strokeStyle = '#565d5e'; ctx.lineWidth = 2;
    for (let y = 0; y < 32; y += 16) for (let x = y ? -8 : 0; x < 32; x += 16) ctx.strokeRect(x + 1, y + 1, 14, 14);
  });
  tile(20, () => {
    noisyFill(ctx, 0, 0, '#6b7071', 0.08, 20, 20);
    ctx.fillStyle = '#303637'; ctx.fillRect(5, 7, 22, 18);
    ctx.fillStyle = '#151b1c'; ctx.fillRect(8, 13, 16, 12);
    ctx.fillStyle = '#a76b3d'; ctx.fillRect(10, 17, 12, 3);
    ctx.fillStyle = '#e49a43'; ctx.fillRect(12, 18, 8, 4);
  });
  tile(23, () => noisyFill(ctx, 0, 0, '#686d6e', 0.08, 23, 22));
  tile(24, () => {
    ctx.clearRect(0, 0, 32, 32); ctx.fillStyle = '#765033'; ctx.fillRect(13, 10, 6, 22);
    ctx.fillStyle = '#a27543'; ctx.fillRect(14, 10, 2, 22);
    ctx.fillStyle = '#ffcf55'; ctx.fillRect(10, 5, 12, 8);
    ctx.fillStyle = '#fff0a3'; ctx.fillRect(13, 3, 6, 7);
    ctx.fillStyle = '#f18c32'; ctx.fillRect(12, 10, 8, 3);
  });
  tile(25, () => {
    noisyFill(ctx, 0, 0, '#654832', 0.1, 25, 24); ctx.fillStyle = '#493425';
    for (let x = 3; x < 32; x += 8) ctx.fillRect(x, 0, 2, 32);
  });
  tile(26, () => {
    noisyFill(ctx, 0, 0, '#9b8b61', 0.13, 26, 35); ctx.fillStyle = '#7e714e';
    ctx.fillRect(5, 7, 6, 4); ctx.fillRect(21, 19, 7, 3); ctx.fillRect(12, 26, 4, 3);
  });
  tile(29, () => {
    noisyFill(ctx, 0, 0, '#9a6c3e', 0.1, 29, 24); ctx.fillStyle = '#5d432b';
    ctx.fillRect(0, 0, 32, 4); ctx.fillRect(0, 27, 32, 5); ctx.fillRect(0, 0, 3, 32); ctx.fillRect(29, 0, 3, 32);
  });
  tile(30, () => {
    noisyFill(ctx, 0, 0, '#9a6c3e', 0.1, 30, 24); ctx.fillStyle = '#5d432b';
    ctx.fillRect(0, 0, 32, 4); ctx.fillRect(0, 12, 32, 3); ctx.fillRect(0, 28, 32, 4);
    ctx.fillStyle = '#d8c27a'; ctx.fillRect(13, 7, 6, 5);
  });
  tile(42, () => {
    ctx.clearRect(0, 0, 32, 32); ctx.fillStyle = '#5b4a35';
    for (let x = 3; x < 32; x += 7) ctx.fillRect(x, 0, 3, 32);
    ctx.fillStyle = '#aab3b5'; ctx.fillRect(0, 6, 32, 4); ctx.fillRect(0, 22, 32, 4);
    ctx.fillStyle = '#e0e5e5'; ctx.fillRect(0, 6, 32, 1); ctx.fillRect(0, 22, 32, 1);
  });
  tile(43, () => {
    ctx.clearRect(0, 0, 32, 32); ctx.fillStyle = '#5b4a35';
    for (let x = 3; x < 32; x += 7) ctx.fillRect(x, 0, 3, 32);
    ctx.fillStyle = '#9b805e'; ctx.fillRect(0, 6, 13, 4); ctx.fillRect(19, 22, 13, 4); ctx.fillRect(15, 10, 4, 5); ctx.fillRect(12, 18, 5, 4);
    ctx.fillStyle = '#d0b078'; ctx.fillRect(0, 6, 13, 1); ctx.fillRect(19, 22, 13, 1);
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  return texture;
}

function createGrassTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 32;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = '#3f7634';
  ctx.fillRect(5, 25, 7, 6); ctx.fillRect(12, 27, 9, 4); ctx.fillRect(21, 24, 7, 7);
  ctx.fillRect(8, 20, 4, 8); ctx.fillRect(15, 18, 4, 10); ctx.fillRect(22, 19, 4, 7);
  ctx.fillStyle = '#669d43';
  ctx.fillRect(7, 17, 4, 10); ctx.fillRect(11, 13, 4, 12); ctx.fillRect(16, 10, 4, 15); ctx.fillRect(21, 14, 4, 12); ctx.fillRect(25, 18, 3, 6);
  ctx.fillStyle = '#91b955';
  ctx.fillRect(8, 15, 2, 7); ctx.fillRect(17, 9, 2, 9); ctx.fillRect(22, 13, 2, 7); ctx.fillRect(26, 18, 1, 5);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  return texture;
}

export class VoxelWorld {
  constructor(scene, seed = 117) {
    this.scene = scene;
    this.seed = seed;
    this.chunks = new Map();
    this.edits = new Map();
    this.editsByChunk = new Map();
    this.blockStates = new Map();
    this.activeWater = new Map();
    this.waterTimer = 0;
    this.chunkCenter = null;
    this.desiredChunks = [];
    this.pendingChunks = [];
    this.group = new THREE.Group();
    this.group.name = 'voxel-world';
    this.scene.add(this.group);
    this.atlas = createAtlasTexture();
    this.opaqueMaterial = new THREE.MeshLambertMaterial({ map: this.atlas, vertexColors: true, alphaTest: 0.45 });
    this.transparentMaterial = new THREE.MeshLambertMaterial({ map: this.atlas, vertexColors: true, transparent: true, opacity: 0.82, depthWrite: false, side: THREE.DoubleSide });
    this.grassMaterial = new THREE.MeshLambertMaterial({ map: createGrassTexture(), alphaTest: 0.5, side: THREE.DoubleSide });
    this.grassGeometry = this.createDecorationGeometry();
    this.shapeMaterial = new THREE.MeshLambertMaterial({ map: this.atlas, alphaTest: 0.45 });
    this.stairsGeometries = new Map();
    for (const id of [BLOCK.STAIRS, BLOCK.STONE_BRICK_STAIRS]) {
      this.stairsGeometries.set(id, [0, 1, 2, 3].map((facing) => this.createBoxShapeGeometry([
        [0, 0.25, 0, 1, 0.5, 1],
        ...(facing === 0 ? [[0, 0.75, 0, 1, 0.5, 0.5]] : facing === 1 ? [[0.5, 0.75, 0, 0.5, 0.5, 1]] : facing === 2 ? [[0, 0.75, 0.5, 1, 0.5, 0.5]] : [[0, 0.75, 0, 0.5, 0.5, 1]]),
      ], BLOCKS[id].tiles[0])));
    }
    const fenceParts = [];
    for (const [x, z] of [[0.125, 0.125], [0.625, 0.125], [0.125, 0.625], [0.625, 0.625]]) fenceParts.push([x, 0.75, z, 0.25, 1.5, 0.25]);
    for (const y of [0.5, 1]) fenceParts.push([0.125, y, 0.125, 0.75, 0.25, 0.75]);
    this.fenceGeometry = this.createBoxShapeGeometry(fenceParts);
    this.fenceGateGeometry = this.createBoxShapeGeometry([[-0.4375, 0.6875, -0.0625, 0.875, 1.375, 0.125]]);
    this.railGeometry = this.createBoxShapeGeometry([[0, 0.03125, 0, 1, 0.0625, 1]], 42);
    this.brokenRailGeometry = this.createBoxShapeGeometry([[0, 0.03125, 0, 1, 0.0625, 1]], 43);
    this.sharedGeometries = new Set([this.grassGeometry, this.fenceGeometry, this.fenceGateGeometry, this.railGeometry, this.brokenRailGeometry, ...[...this.stairsGeometries.values()].flat()]);
  }

  chunkKey(cx, cz) { return `${cx},${cz}`; }
  chunkCoords(x, z) { return [Math.floor(x / CHUNK_SIZE), Math.floor(z / CHUNK_SIZE)]; }
  index(lx, y, lz) { return (y * CHUNK_SIZE + lz) * CHUNK_SIZE + lx; }
  inBounds(x, y, z) { return Number.isFinite(x) && Number.isFinite(z) && Number.isInteger(y) && y >= 0 && y < WORLD_HEIGHT; }
  isChunkLoaded(x, z) { return this.chunks.has(this.chunkKey(...this.chunkCoords(x, z))); }

  getBlock(x, y, z) {
    x = Math.floor(x); y = Math.floor(y); z = Math.floor(z);
    if (y < 0 || y >= WORLD_HEIGHT) return BLOCK.AIR;
    const [cx, cz] = this.chunkCoords(x, z);
    const chunk = this.chunks.get(this.chunkKey(cx, cz));
    return chunk ? chunk.data[this.index(x - cx * CHUNK_SIZE, y, z - cz * CHUNK_SIZE)] : BLOCK.AIR;
  }

  setRawBlock(x, y, z, id) {
    x = Math.floor(x); y = Math.floor(y); z = Math.floor(z);
    if (!this.inBounds(x, y, z)) return;
    const [cx, cz] = this.chunkCoords(x, z);
    const chunk = this.chunks.get(this.chunkKey(cx, cz));
    if (chunk) chunk.data[this.index(x - cx * CHUNK_SIZE, y, z - cz * CHUNK_SIZE)] = id;
  }

  getBlockState(x, y, z) {
    const key = `${x},${y},${z}`;
    if (!this.blockStates.has(key)) this.blockStates.set(key, { facing: Math.floor(hash2(x, z, this.seed + 920) * 4), open: false });
    return this.blockStates.get(key);
  }

  getFenceGatePose(x, y, z, state = this.getBlockState(x, y, z)) {
    const hinges = [[1, 0.125], [0.875, 1], [0, 0.875], [0.125, 0]];
    const [hx, hz] = hinges[state.facing & 3];
    return { x: x + hx, y, z: z + hz, rotation: -(state.facing * Math.PI / 2) + (state.open ? Math.PI / 2 : 0) };
  }

  getBlockBoxes(x, y, z, id = this.getBlock(x, y, z)) {
    const shape = BLOCKS[id]?.shape;
    if (shape === 'rail' || shape === 'broken_rail') return [{ minX: x + 0.0625, minY: y, minZ: z + 0.0625, maxX: x + 0.9375, maxY: y + 0.0625, maxZ: z + 0.9375 }];
    if (shape === 'stairs') {
      const { facing } = this.getBlockState(x, y, z);
      const boxes = [{ minX: x, minY: y, minZ: z, maxX: x + 1, maxY: y + 0.5, maxZ: z + 1 }];
      boxes.push(facing === 0 ? { minX: x, minY: y + 0.5, minZ: z, maxX: x + 1, maxY: y + 1, maxZ: z + 0.5 }
        : facing === 1 ? { minX: x + 0.5, minY: y + 0.5, minZ: z, maxX: x + 1, maxY: y + 1, maxZ: z + 1 }
          : facing === 2 ? { minX: x, minY: y + 0.5, minZ: z + 0.5, maxX: x + 1, maxY: y + 1, maxZ: z + 1 }
            : { minX: x, minY: y + 0.5, minZ: z, maxX: x + 0.5, maxY: y + 1, maxZ: z + 1 });
      return boxes;
    }
    if (shape === 'fence') {
      const boxes = [];
      for (const [minX, minZ] of [[0, 0], [0.75, 0], [0, 0.75], [0.75, 0.75]]) boxes.push({ minX: x + minX, minY: y, minZ: z + minZ, maxX: x + minX + 0.25, maxY: y + 1.5, maxZ: z + minZ + 0.25 });
      for (const minY of [0.375, 0.875]) boxes.push({ minX: x + 0.125, minY: y + minY, minZ: z + 0.125, maxX: x + 0.875, maxY: y + minY + 0.25, maxZ: z + 0.875 });
      return boxes;
    }
    if (shape === 'gate') {
      const state = this.getBlockState(x, y, z);
      const pose = this.getFenceGatePose(x, y, z, state);
      const corners = [[-0.875, -0.125], [0, -0.125], [0, 0], [-0.875, 0]].map(([lx, lz]) => ({
        x: pose.x + Math.cos(pose.rotation) * lx + Math.sin(pose.rotation) * lz,
        z: pose.z - Math.sin(pose.rotation) * lx + Math.cos(pose.rotation) * lz,
      }));
      return [{ minX: Math.min(...corners.map((corner) => corner.x)), minY: y, minZ: Math.min(...corners.map((corner) => corner.z)), maxX: Math.max(...corners.map((corner) => corner.x)), maxY: y + 1.375, maxZ: Math.max(...corners.map((corner) => corner.z)) }];
    }
    return [{ minX: x, minY: y, minZ: z, maxX: x + 1, maxY: y + 1, maxZ: z + 1 }];
  }

  blockBoxesIntersectEntity(x, y, z, id, px, py, pz, radius, height) {
    if (BLOCKS[id]?.solid === false) return false;
    return this.getBlockBoxes(x, y, z, id).some((box) => px + radius > box.minX && px - radius < box.maxX && py + height > box.minY && py < box.maxY && pz + radius > box.minZ && pz - radius < box.maxZ);
  }

  blockIdBlocksMovement(id) { return Boolean(id && BLOCKS[id] && BLOCKS[id].solid !== false); }
  blocksMovement(x, y, z) { return y < 0 || y >= WORLD_HEIGHT || this.blockIdBlocksMovement(this.getBlock(x, y, z)); }
  isSolid(x, y, z) {
    x = Math.floor(x); y = Math.floor(y); z = Math.floor(z);
    return y < 0 || y >= WORLD_HEIGHT || !this.isChunkLoaded(x, z) || this.blocksMovement(x, y, z);
  }

  canEntityFit(x, y, z, radius, height, overrides = null) {
    if (![x, y, z, radius, height].every(Number.isFinite) || radius < 0 || height < 0) return false;
    for (let by = Math.floor(y); by <= Math.floor(y + height); by++) {
      if (by < 0 || by >= WORLD_HEIGHT) return false;
      for (let bz = Math.floor(z - radius); bz <= Math.floor(z + radius); bz++) {
        for (let bx = Math.floor(x - radius); bx <= Math.floor(x + radius); bx++) {
          const id = overrides?.has(`${bx},${by},${bz}`) ? overrides.get(`${bx},${by},${bz}`) : this.getBlock(bx, by, bz);
          if (BLOCKS[id]?.shape ? this.blockBoxesIntersectEntity(bx, by, bz, id, x, y, z, radius, height) : this.blockIdBlocksMovement(id)) return false;
        }
      }
    }
    return true;
  }

  canPlayerFit(x, y, z, overrides = null) { return this.canEntityFit(x, y + 0.02, z, 0.29, 1.72, overrides); }

  collectChunksAroundBlock(x, z, chunks) {
    const [cx, cz] = this.chunkCoords(x, z);
    chunks.add(this.chunkKey(cx, cz));
    const localX = x - cx * CHUNK_SIZE;
    const localZ = z - cz * CHUNK_SIZE;
    if (localX === 0) chunks.add(this.chunkKey(cx - 1, cz));
    if (localX === CHUNK_SIZE - 1) chunks.add(this.chunkKey(cx + 1, cz));
    if (localZ === 0) chunks.add(this.chunkKey(cx, cz - 1));
    if (localZ === CHUNK_SIZE - 1) chunks.add(this.chunkKey(cx, cz + 1));
  }

  rebuildChunkKeys(chunks) {
    for (const key of chunks) {
      const [cx, cz] = key.split(',').map(Number);
      this.rebuildChunk(cx, cz);
    }
  }

  rebuildChunksAroundBlock(x, z) {
    const chunks = new Set();
    this.collectChunksAroundBlock(x, z, chunks);
    this.rebuildChunkKeys(chunks);
  }

  isOpaque(x, y, z) {
    const definition = BLOCKS[this.getBlock(x, y, z)];
    return Boolean(definition && !definition.transparent && this.getBlock(x, y, z) !== BLOCK.TORCH);
  }

  terrainHeight() { return 60; }
  getSpawn() { return new THREE.Vector3(0.5, 61, -6.5); }
  generateChunkData() { return new Uint8Array(CHUNK_SIZE * CHUNK_SIZE * WORLD_HEIGHT); }

  updateChunks(position, immediate = false) {
    const centerX = Math.floor(position.x / CHUNK_SIZE);
    const centerZ = Math.floor(position.z / CHUNK_SIZE);
    if (!immediate && this.chunkCenter?.x === centerX && this.chunkCenter.z === centerZ) {
      if (this.pendingChunks.length) { const next = this.pendingChunks.shift(); this.loadChunk(next.cx, next.cz); }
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
      if (this.pendingChunks.length) { const next = this.pendingChunks.shift(); this.loadChunk(next.cx, next.cz); }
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

  loadChunk(cx, cz) {
    const heights = new Int16Array(CHUNK_SIZE * CHUNK_SIZE);
    const data = this.generateChunkData(cx, cz, heights);
    this.chunks.set(this.chunkKey(cx, cz), { cx, cz, data, heights, group: null });
    this.rebuildChunk(cx, cz);
    // Existing neighbors may have rendered faces against the previously unloaded chunk.
    this.rebuildChunk(cx - 1, cz);
    this.rebuildChunk(cx + 1, cz);
    this.rebuildChunk(cx, cz - 1);
    this.rebuildChunk(cx, cz + 1);
  }

  disposeChunk(chunk) {
    if (!chunk?.group) return;
    chunk.group.traverse((object) => { if (object.geometry && !this.sharedGeometries.has(object.geometry)) object.geometry.dispose(); });
    this.group.remove(chunk.group);
    chunk.group = null;
  }

  rebuildChunk(cx, cz) {
    const chunk = this.chunks.get(this.chunkKey(cx, cz));
    if (!chunk) return;
    this.disposeChunk(chunk);
    chunk.group = this.buildChunk(chunk);
    this.group.add(chunk.group);
  }

  recordEdit(x, y, z, id) {
    this.edits.set(`${x},${y},${z}`, id);
    const key = this.chunkKey(...this.chunkCoords(x, z));
    if (!this.editsByChunk.has(key)) this.editsByChunk.set(key, []);
    const entries = this.editsByChunk.get(key);
    const index = entries.findIndex((entry) => entry[0] === x && entry[1] === y && entry[2] === z);
    if (index >= 0) entries[index] = [x, y, z, id]; else entries.push([x, y, z, id]);
  }

  setBlock(x, y, z, id, options = {}) {
    x = Math.floor(x); y = Math.floor(y); z = Math.floor(z);
    if (!this.inBounds(x, y, z) || !this.isChunkLoaded(x, z)) return false;
    const key = `${x},${y},${z}`;
    const wasBucketWater = this.activeWater.has(key);
    const isBucketWater = id === BLOCK.WATER && options.activeFluid;
    this.setRawBlock(x, y, z, id);
    if ([BLOCK.FENCE_GATE, BLOCK.STAIRS, BLOCK.STONE_BRICK_STAIRS].includes(id)) {
      if (!this.blockStates.has(key)) this.blockStates.set(key, { facing: Math.floor(hash2(x, z, this.seed + 920) * 4), open: false });
    } else this.blockStates.delete(key);
    if (isBucketWater) this.activeWater.set(key, clamp(Math.floor(options.waterLevel ?? 7), 1, 7));
    else if (id !== BLOCK.WATER) this.activeWater.delete(key);
    if (!isBucketWater && (id !== BLOCK.AIR || !wasBucketWater)) this.recordEdit(x, y, z, id);
    this.rebuildChunksAroundBlock(x, z);
    return true;
  }

  updateFluids(delta) {
    this.waterTimer += delta;
    if (this.waterTimer < 0.25) return false;
    this.waterTimer = 0;
    for (const [key] of this.activeWater) {
      const [x, y, z] = key.split(',').map(Number);
      if (this.isChunkLoaded(x, z) && this.getBlock(x, y, z) !== BLOCK.WATER) this.activeWater.delete(key);
    }
    const connected = new Set();
    const queue = [];
    for (const [key, level] of this.activeWater) if (level === 7) { connected.add(key); queue.push(key); }
    for (let index = 0; index < queue.length; index++) {
      const [x, y, z] = queue[index].split(',').map(Number);
      for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
        const key = `${x + dx},${y + dy},${z + dz}`;
        if (!this.activeWater.has(key) || connected.has(key)) continue;
        connected.add(key); queue.push(key);
      }
    }
    const changed = new Map();
    for (const key of [...this.activeWater.keys()]) {
      if (connected.has(key)) continue;
      const [x, y, z] = key.split(',').map(Number);
      if (!this.isChunkLoaded(x, z)) continue;
      this.activeWater.delete(key); changed.set(key, BLOCK.AIR);
    }
    let spread = 0;
    for (const [key, level] of [...this.activeWater]) {
      const [x, y, z] = key.split(',').map(Number);
      if (!this.isChunkLoaded(x, z)) continue;
      const candidates = [];
      if (y > 0) candidates.push([x, y - 1, z, Math.min(6, level)]);
      if (level > 1 && this.blocksMovement(x, y - 1, z)) {
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          candidates.push([x + dx, y, z + dz, level - 1]);
        }
      }
      for (const [nx, ny, nz, nextLevel] of candidates) {
        if (spread >= 64 || !this.inBounds(nx, ny, nz) || !this.isChunkLoaded(nx, nz)) continue;
        const nextKey = `${nx},${ny},${nz}`;
        const currentLevel = this.activeWater.get(nextKey);
        if (currentLevel !== undefined) {
          if (currentLevel < nextLevel) { this.activeWater.set(nextKey, nextLevel); spread++; }
          continue;
        }
        if (changed.get(nextKey) !== BLOCK.AIR && this.getBlock(nx, ny, nz) !== BLOCK.AIR) continue;
        changed.set(nextKey, BLOCK.WATER);
        this.activeWater.set(nextKey, nextLevel);
        spread++;
      }
    }
    const chunks = new Set();
    for (const [key, id] of changed) {
      const [x, y, z] = key.split(',').map(Number);
      this.setRawBlock(x, y, z, id);
      this.collectChunksAroundBlock(x, z, chunks);
    }
    this.rebuildChunkKeys(chunks);
    return changed.size > 0;
  }

  buildChunk(chunk) {
    const { cx, cz, data } = chunk;
    const group = new THREE.Group();
    group.name = `chunk-${cx}-${cz}`;
    const buffers = this.createBuffers();
    const startX = cx * CHUNK_SIZE;
    const startZ = cz * CHUNK_SIZE;
    for (let y = 0; y < WORLD_HEIGHT; y++) for (let lz = 0; lz < CHUNK_SIZE; lz++) for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      const x = startX + lx; const z = startZ + lz; const id = data[this.index(lx, y, lz)];
      if (!id || BLOCKS[id]?.shape) continue;
      const definition = BLOCKS[id];
      for (let faceIndex = 0; faceIndex < FACES.length; faceIndex++) {
        const face = FACES[faceIndex];
        const nx = x + face.normal[0]; const ny = y + face.normal[1]; const nz = z + face.normal[2];
        const neighbor = nx >= startX && nx < startX + CHUNK_SIZE && nz >= startZ && nz < startZ + CHUNK_SIZE && ny >= 0 && ny < WORLD_HEIGHT ? data[this.index(nx - startX, ny, nz - startZ)] : this.getBlock(nx, ny, nz);
        if (neighbor === id || (definition.transparent && neighbor && !BLOCKS[neighbor].transparent) ||
            (id === BLOCK.WATER && neighbor && BLOCKS[neighbor].transparent && !BLOCKS[neighbor].shape) ||
            (id === BLOCK.TORCH && faceIndex === 3)) continue;
        this.addFace(buffers[definition.transparent ? 'transparent' : 'opaque'], x, y, z, id, faceIndex);
      }
    }
    const opaque = this.makeMesh(buffers.opaque, this.opaqueMaterial, false);
    const transparent = this.makeMesh(buffers.transparent, this.transparentMaterial, true);
    if (opaque) group.add(opaque);
    if (transparent) group.add(transparent);
    this.buildChunkDecorations(cx, cz, group);
    return group;
  }

  createBuffers() { return { opaque: { positions: [], normals: [], uvs: [], colors: [], indices: [] }, transparent: { positions: [], normals: [], uvs: [], colors: [], indices: [] } }; }

  addFace(buffer, x, y, z, id, faceIndex) {
    const definition = BLOCKS[id]; const face = FACES[faceIndex]; const base = buffer.positions.length / 3; const tile = definition.tiles[faceIndex];
    const tx = tile % ATLAS_COLUMNS; const ty = Math.floor(tile / ATLAS_COLUMNS); const epsilon = 0.001;
    const u0 = tx / ATLAS_COLUMNS + epsilon; const u1 = (tx + 1) / ATLAS_COLUMNS - epsilon;
    const v0 = 1 - (ty + 1) / ATLAS_ROWS + epsilon; const v1 = 1 - ty / ATLAS_ROWS - epsilon;
    const uv = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
    const isTorch = id === BLOCK.TORCH; const variation = 0.96 + hash3(x, y, z, this.seed + 77) * 0.08;
    face.corners.forEach((corner, cornerIndex) => {
      let px = corner[0]; let py = corner[1]; let pz = corner[2];
      if (isTorch) { px = 0.42 + px * 0.16; pz = 0.42 + pz * 0.16; py *= 0.78; }
      buffer.positions.push(x + px, y + py, z + pz); buffer.normals.push(...face.normal); buffer.uvs.push(...uv[cornerIndex]);
      const ao = isTorch || definition.transparent ? 1 : this.vertexAO(x, y, z, faceIndex, corner);
      const shade = face.shade * ao * variation; buffer.colors.push(shade, shade, shade);
    });
    buffer.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  vertexAO(x, y, z, faceIndex, corner) {
    const normal = FACES[faceIndex].normal; const axes = [0, 1, 2].filter((axis) => normal[axis] === 0);
    const base = [x + normal[0], y + normal[1], z + normal[2]]; const offsetA = [0, 0, 0]; const offsetB = [0, 0, 0];
    offsetA[axes[0]] = corner[axes[0]] > 0.5 ? 1 : -1; offsetB[axes[1]] = corner[axes[1]] > 0.5 ? 1 : -1;
    const sideA = this.isOpaque(...base.map((value, axis) => value + offsetA[axis])); const sideB = this.isOpaque(...base.map((value, axis) => value + offsetB[axis]));
    const diagonal = this.isOpaque(...base.map((value, axis) => value + offsetA[axis] + offsetB[axis]));
    return sideA && sideB ? 0.6 : 1 - (Number(sideA) + Number(sideB) + Number(diagonal)) * 0.09;
  }

  makeMesh(buffer, material, transparent) {
    if (!buffer.indices.length) return null;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(buffer.positions, 3)); geometry.setAttribute('normal', new THREE.Float32BufferAttribute(buffer.normals, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(buffer.uvs, 2)); geometry.setAttribute('color', new THREE.Float32BufferAttribute(buffer.colors, 3));
    geometry.setIndex(buffer.indices); geometry.computeBoundingSphere();
    return new THREE.Mesh(geometry, material);
  }

  raycast(origin, direction, maxDistance = 6) {
    let x = Math.floor(origin.x); let y = Math.floor(origin.y); let z = Math.floor(origin.z);
    const stepX = direction.x >= 0 ? 1 : -1; const stepY = direction.y >= 0 ? 1 : -1; const stepZ = direction.z >= 0 ? 1 : -1;
    const deltaX = Math.abs(1 / direction.x); const deltaY = Math.abs(1 / direction.y); const deltaZ = Math.abs(1 / direction.z);
    let maxX = direction.x === 0 ? Infinity : (direction.x > 0 ? x + 1 - origin.x : origin.x - x) * deltaX;
    let maxY = direction.y === 0 ? Infinity : (direction.y > 0 ? y + 1 - origin.y : origin.y - y) * deltaY;
    let maxZ = direction.z === 0 ? Infinity : (direction.z > 0 ? z + 1 - origin.z : origin.z - z) * deltaZ;
    let distance = 0; let previous = { x, y, z };
    for (let steps = 0; steps < 96 && distance <= maxDistance; steps++) {
      const id = this.getBlock(x, y, z);
      if (BLOCKS[id]?.shape) {
        const modelDistance = this.raycastBlockModel(x, y, z, id, origin, direction, distance, Math.min(maxDistance, maxX, maxY, maxZ));
        if (modelDistance !== null) return { type: 'block', x, y, z, id, previous, distance: modelDistance };
      } else if (id && id !== BLOCK.WATER) return { type: 'block', x, y, z, id, previous, distance };
      previous = { x, y, z };
      if (maxX < maxY && maxX < maxZ) { x += stepX; distance = maxX; maxX += deltaX; }
      else if (maxY < maxZ) { y += stepY; distance = maxY; maxY += deltaY; }
      else { z += stepZ; distance = maxZ; maxZ += deltaZ; }
    }
    return null;
  }

  mapGeometryToAtlas(geometry, tiles) {
    const uv = geometry.attributes.uv;
    for (let face = 0; face < tiles.length; face++) {
      const tx = tiles[face] % ATLAS_COLUMNS; const ty = Math.floor(tiles[face] / ATLAS_COLUMNS); const epsilon = 0.001;
      const u0 = tx / ATLAS_COLUMNS + epsilon; const u1 = (tx + 1) / ATLAS_COLUMNS - epsilon;
      const v0 = 1 - (ty + 1) / ATLAS_ROWS + epsilon; const v1 = 1 - ty / ATLAS_ROWS - epsilon;
      for (let corner = 0; corner < 4; corner++) {
        const index = face * 4 + corner; const su = uv.getX(index); const sv = uv.getY(index);
        uv.setXY(index, u0 + su * (u1 - u0), v0 + sv * (v1 - v0));
      }
    }
    uv.needsUpdate = true;
    return geometry;
  }

  createBoxShapeGeometry(parts, tile = 10) {
    const positions = []; const normals = []; const uvs = [];
    for (const part of parts) {
      const box = new THREE.BoxGeometry(part[3], part[4], part[5]); this.mapGeometryToAtlas(box, [tile, tile, tile, tile, tile, tile]); box.translate(part[0], part[1], part[2]);
      const geometry = box.toNonIndexed(); positions.push(...geometry.attributes.position.array); normals.push(...geometry.attributes.normal.array); uvs.push(...geometry.attributes.uv.array); geometry.dispose(); box.dispose();
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)); geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3)); geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.computeBoundingSphere(); return geometry;
  }

  rayBoxDistance(origin, direction, box, near, far) {
    const min = { x: box.minX, y: box.minY, z: box.minZ }; const max = { x: box.maxX, y: box.maxY, z: box.maxZ };
    for (const axis of ['x', 'y', 'z']) {
      if (direction[axis] === 0) { if (origin[axis] < min[axis] || origin[axis] > max[axis]) return null; continue; }
      const first = (min[axis] - origin[axis]) / direction[axis]; const second = (max[axis] - origin[axis]) / direction[axis];
      near = Math.max(near, Math.min(first, second)); far = Math.min(far, Math.max(first, second)); if (near > far) return null;
    }
    return near <= far ? near : null;
  }

  raycastBlockModel(x, y, z, id, origin, direction, distance, far) {
    let nearest = null;
    for (const box of this.getBlockBoxes(x, y, z, id)) {
      const hit = this.rayBoxDistance(origin, direction, box, distance, far);
      if (hit !== null && (nearest === null || hit < nearest)) nearest = hit;
    }
    return nearest;
  }

  createDecorationGeometry() {
    const plane = (rotation) => { const geometry = new THREE.PlaneGeometry(0.85, 0.85); geometry.translate(0, 0.425, 0); geometry.rotateY(rotation); return geometry; };
    const first = plane(Math.PI / 4); const second = plane(-Math.PI / 4);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([...first.attributes.position.array, ...second.attributes.position.array], 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute([...first.attributes.normal.array, ...second.attributes.normal.array], 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute([...first.attributes.uv.array, ...second.attributes.uv.array], 2));
    geometry.setIndex([...first.index.array, ...second.index.array.map((index) => index + first.attributes.position.count)]); first.dispose(); second.dispose(); return geometry;
  }

  buildChunkDecorations(cx, cz, group) {
    const chunk = this.chunks.get(this.chunkKey(cx, cz)); const startX = cx * CHUNK_SIZE; const startZ = cz * CHUNK_SIZE;
    const grass = []; const shapes = [];
    for (let y = 0; y < WORLD_HEIGHT; y++) for (let lz = 0; lz < CHUNK_SIZE; lz++) for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      const id = chunk.data[this.index(lx, y, lz)]; if (!id) continue;
      if (BLOCKS[id]?.shape) shapes.push({ x: startX + lx, y, z: startZ + lz, id, state: this.getBlockState(startX + lx, y, startZ + lz) });
    }
    for (let z = startZ; z < startZ + CHUNK_SIZE; z++) for (let x = startX; x < startX + CHUNK_SIZE; x++) {
      const ground = chunk.heights[(z - startZ) * CHUNK_SIZE + x - startX];
      if (this.getBlock(x, ground, z) !== BLOCK.GRASS || this.getBlock(x, ground + 1, z) || hash2(x, z, this.seed + 600) > 0.105) continue;
      grass.push({ x, ground, z, rotation: hash2(x, z, this.seed + 602) * Math.PI, scale: 0.7 + hash2(x, z, this.seed + 603) * 0.45 });
    }
    if (grass.length) {
      const mesh = new THREE.InstancedMesh(this.grassGeometry, this.grassMaterial, grass.length); const matrix = new THREE.Matrix4(); const quaternion = new THREE.Quaternion(); const scale = new THREE.Vector3();
      grass.forEach((placement, index) => {
        quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), placement.rotation); scale.setScalar(placement.scale);
        matrix.compose(new THREE.Vector3(placement.x + 0.5, placement.ground + 0.98, placement.z + 0.5), quaternion, scale); mesh.setMatrixAt(index, matrix);
      });
      mesh.instanceMatrix.needsUpdate = true; mesh.frustumCulled = false; group.add(mesh);
    }
    for (const { x, y, z, id, state } of shapes) {
      const geometry = BLOCKS[id].shape === 'stairs' ? this.stairsGeometries.get(id)?.[state.facing] : id === BLOCK.RAIL ? this.railGeometry : id === BLOCK.BROKEN_RAIL ? this.brokenRailGeometry : id === BLOCK.FENCE ? this.fenceGeometry : this.fenceGateGeometry;
      const mesh = new THREE.Mesh(geometry, this.shapeMaterial); mesh.position.set(x, y, z);
      if (id === BLOCK.FENCE_GATE) { const pose = this.getFenceGatePose(x, y, z, state); mesh.position.set(pose.x, pose.y, pose.z); mesh.rotation.y = pose.rotation; }
      group.add(mesh);
    }
  }

  encodeData() {
    return {
      version: 1,
      edits: [...this.edits].map(([key, id]) => [...key.split(',').map(Number), id]),
      blockStates: [...this.blockStates].map(([key, state]) => [...key.split(',').map(Number), state.facing, state.open]),
      waterFlows: [...this.activeWater].map(([key, level]) => [...key.split(',').map(Number), level]),
    };
  }
}
