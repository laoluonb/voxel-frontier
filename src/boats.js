import * as THREE from 'three';
import { BLOCK } from './world.js';

export const BOAT = Object.freeze({ maxCount: 8, maxSpeed: 7, reverseSpeed: 2.2, turnSpeed: 1.8 });

const geometries = {
  bottom: new THREE.BoxGeometry(0.9, 0.16, 1.8),
  side: new THREE.BoxGeometry(0.14, 0.38, 1.8),
  end: new THREE.BoxGeometry(0.9, 0.38, 0.14),
  seat: new THREE.BoxGeometry(0.62, 0.12, 0.28),
};

function createBoatMesh() {
  const group = new THREE.Group();
  const wood = new THREE.MeshLambertMaterial({ color: '#9a7046' });
  const trim = new THREE.MeshLambertMaterial({ color: '#6f4d32' });
  const add = (geometry, material, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  add(geometries.bottom, wood, 0, 0.08, 0);
  add(geometries.side, wood, -0.45, 0.3, 0);
  add(geometries.side, wood, 0.45, 0.3, 0);
  add(geometries.end, trim, 0, 0.3, -0.86);
  add(geometries.end, trim, 0, 0.3, 0.86);
  add(geometries.seat, trim, 0, 0.32, 0.12);
  return { group, materials: [wood, trim] };
}

export class BoatManager {
  constructor(scene) {
    this.scene = scene;
    this.entities = [];
    this.nextId = 1;
    this.occupiedId = null;
  }

  clear() {
    for (const entity of this.entities) entity.group.removeFromParent();
    this.entities.length = 0;
    this.occupiedId = null;
  }

  spawnAt(position, yaw = 0) {
    if (this.entities.length >= BOAT.maxCount) return null;
    const { group, materials } = createBoatMesh();
    group.position.copy(position);
    group.rotation.y = yaw;
    this.scene.add(group);
    const entity = {
      id: this.nextId++, type: 'boat', position: position.clone(), yaw,
      speed: 0, velocityY: 0, group, materials,
    };
    this.entities.push(entity);
    return entity;
  }

  removeEntity(entity) {
    entity.group.removeFromParent();
    entity.materials.forEach((material) => material.dispose());
    const index = this.entities.indexOf(entity);
    if (index >= 0) this.entities.splice(index, 1);
    if (this.occupiedId === entity.id) this.occupiedId = null;
  }

  serialize() {
    return this.entities.map((entity) => ({
      id: entity.id, x: entity.position.x, y: entity.position.y, z: entity.position.z,
      yaw: entity.yaw, speed: entity.speed,
    }));
  }

  restore(data) {
    this.clear();
    if (!Array.isArray(data)) return;
    for (const entry of data.slice(0, BOAT.maxCount)) {
      if (!entry || ![entry.x, entry.y, entry.z].every(Number.isFinite)) continue;
      const entity = this.spawnAt(new THREE.Vector3(entry.x, entry.y, entry.z), Number(entry.yaw) || 0);
      if (!entity) break;
      this.nextId = Math.max(this.nextId, entity.id + 1);
      entity.speed = Number.isFinite(entry.speed) ? Math.max(-BOAT.reverseSpeed, Math.min(BOAT.maxSpeed, entry.speed)) : 0;
    }
  }

  raycast(origin, direction, maxDistance = 4.5) {
    const ray = new THREE.Ray(origin, direction);
    let nearest = null;
    for (const entity of this.entities) {
      const box = new THREE.Box3(
        new THREE.Vector3(entity.position.x - 0.55, entity.position.y, entity.position.z - 1),
        new THREE.Vector3(entity.position.x + 0.55, entity.position.y + 0.75, entity.position.z + 1),
      );
      const point = ray.intersectBox(box, new THREE.Vector3());
      if (!point) continue;
      const distance = origin.distanceTo(point);
      if (distance <= maxDistance && (!nearest || distance < nearest.distance)) nearest = { type: 'boat', entity, distance };
    }
    return nearest;
  }

  update(delta, world, keys, active = true) {
    if (!active || delta <= 0) return;
    for (const entity of [...this.entities]) {
      if (world.isChunkLoaded && !world.isChunkLoaded(entity.position.x, entity.position.z)) continue;
      const occupied = this.occupiedId === entity.id;
      const inWater = world.getBlock(Math.floor(entity.position.x), Math.floor(entity.position.y), Math.floor(entity.position.z)) === BLOCK.WATER
        || world.getBlock(Math.floor(entity.position.x), Math.floor(entity.position.y - 0.2), Math.floor(entity.position.z)) === BLOCK.WATER;
      if (inWater) {
        const targetY = Math.floor(entity.position.y) + 0.62;
        entity.position.y += (targetY - entity.position.y) * Math.min(1, delta * 5);
        entity.velocityY = 0;
      } else {
        entity.velocityY = Math.max(-12, entity.velocityY - 18 * delta);
        const nextY = entity.position.y + entity.velocityY * delta;
        if (world.canEntityFit(entity.position.x, nextY, entity.position.z, 0.5, 0.55)) {
          entity.position.y = nextY;
        } else {
          entity.velocityY = 0;
        }
      }
      if (occupied) {
        const forward = Number(keys.has('KeyW')) - Number(keys.has('KeyS'));
        const turn = Number(keys.has('KeyA')) - Number(keys.has('KeyD'));
        entity.yaw += turn * BOAT.turnSpeed * delta;
        entity.speed += forward * 5.5 * delta;
        entity.speed *= Math.pow(0.32, delta);
        entity.speed = Math.max(-BOAT.reverseSpeed, Math.min(BOAT.maxSpeed, entity.speed));
      } else {
        entity.speed *= Math.pow(0.08, delta);
      }
      const next = entity.position.clone();
      next.x += Math.sin(entity.yaw) * entity.speed * delta;
      next.z += Math.cos(entity.yaw) * entity.speed * delta;
      if (world.canEntityFit(next.x, next.y + 0.15, next.z, 0.5, 0.55)) {
        entity.position.x = next.x;
        entity.position.z = next.z;
      } else entity.speed *= -0.15;
      if (entity.position.y < -8) {
        this.removeEntity(entity);
        continue;
      }
      entity.group.position.copy(entity.position);
      entity.group.rotation.y = entity.yaw + Math.PI;
    }
  }
}
