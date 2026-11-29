import * as THREE from 'three';
import { VoxelWorld, BLOCK, CHUNK_SIZE, WORLD_HEIGHT } from '../adventure/voxel.js';

export const HUB_NPCS = Object.freeze({
  guide: { name: '生存向导', color: '#7fc98b', x: -8.5, y: 63, z: 1.5 },
  expedition: { name: '远征官', color: '#e3b65f', x: 0.5, y: 63, z: -5.5 },
  merchant: { name: '兑换商', color: '#9b8de0', x: 8.5, y: 63, z: 1.5 },
});

export class HubWorld extends VoxelWorld {
  constructor(scene) {
    super(scene, 1701);
  }

  getSpawn() {
    return new THREE.Vector3(0.5, 61, 12.5);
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
      for (let z = z1; z <= z2; z++) for (let x = x1; x <= x2; x++) for (let y = y1; y <= y2; y++) put(x, y, z, id);
    };
    for (let lz = 0; lz < CHUNK_SIZE; lz++) for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      const x = startX + lx, z = startZ + lz;
      if (Math.abs(x) > 36 || Math.abs(z) > 36) continue;
      heights[lz * CHUNK_SIZE + lx] = 60;
      for (let y = 56; y < 60; y++) put(x, y, z, BLOCK.STONE);
      put(x, 60, z, Math.abs(x) <= 14 && Math.abs(z) <= 14 ? BLOCK.STONE_BRICKS : Math.abs(x) <= 3 || Math.abs(z) <= 3 ? BLOCK.PATH : BLOCK.GRASS);
    }
    box(-3, 60, -30, 3, 60, 30, BLOCK.PATH);
    box(-30, 60, -3, 30, 60, 3, BLOCK.PATH);
    for (const [x, z] of [[-25, -22], [24, -22], [-25, 22], [24, 22]]) {
      box(x - 5, 61, z - 5, x + 5, 64, z + 5, BLOCK.PLANKS);
      box(x - 5, 65, z - 5, x + 5, 65, z + 5, BLOCK.LOG);
      box(x - 4, 62, z - 4, x + 4, 64, z + 4, BLOCK.AIR);
      box(x - 1, 62, z + 5, x + 1, 63, z + 5, BLOCK.AIR);
      box(x - 3, 63, z - 3, x + 3, 63, z + 3, BLOCK.GLASS);
    }
    for (const [id, npc] of Object.entries(HUB_NPCS)) {
      const color = id === 'guide' ? BLOCK.EMERALD_ORE : id === 'expedition' ? BLOCK.IRON_ORE : BLOCK.GLASS;
      box(Math.floor(npc.x) - 1, 61, Math.floor(npc.z) - 1, Math.floor(npc.x) + 1, 61, Math.floor(npc.z) + 1, BLOCK.STONE_BRICKS);
      put(Math.floor(npc.x), 62, Math.floor(npc.z), color);
      put(Math.floor(npc.x) - 2, 62, Math.floor(npc.z), BLOCK.TORCH);
      put(Math.floor(npc.x) + 2, 62, Math.floor(npc.z), BLOCK.TORCH);
    }
    for (const [x, z] of [[-16, -8], [16, -8], [-16, 9], [16, 9], [-10, -20], [10, -20]]) {
      box(x, 61, z, x, 65, z, BLOCK.LOG);
      box(x - 2, 64, z - 2, x + 2, 66, z + 2, BLOCK.LEAVES);
    }
    for (const [x, z] of [[-12, -12], [12, -12], [-12, 12], [12, 12]]) {
      box(x, 61, z, x, 65, z, BLOCK.LOG);
      put(x, 66, z, BLOCK.TORCH);
    }
    box(-2, 61, -29, 2, 61, -27, BLOCK.WATER);
    return data;
  }
}
