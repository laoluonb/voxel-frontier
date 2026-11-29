import * as THREE from 'three';
import { BLOCK } from './world.js';

const cartBodyGeometry = new THREE.BoxGeometry(0.9, 0.42, 0.65);
const cartRimGeometry = new THREE.BoxGeometry(0.98, 0.12, 0.73);
const cartWheelGeometry = new THREE.BoxGeometry(0.16, 0.16, 0.08);
const cartBodyMaterial = new THREE.MeshLambertMaterial({ color: '#7d878a' });
const cartRimMaterial = new THREE.MeshLambertMaterial({ color: '#424b4e' });
const cartWheelMaterial = new THREE.MeshLambertMaterial({ color: '#272d2f' });

function createCartMesh() {
  const group = new THREE.Group();
  const body = new THREE.Mesh(cartBodyGeometry, cartBodyMaterial);
  body.position.y = 0.38;
  body.castShadow = true;
  const rim = new THREE.Mesh(cartRimGeometry, cartRimMaterial);
  rim.position.y = 0.62;
  rim.castShadow = true;
  group.add(body, rim);
  for (const x of [-0.31, 0.31]) for (const z of [-0.36, 0.36]) {
    const wheel = new THREE.Mesh(cartWheelGeometry, cartWheelMaterial);
    wheel.position.set(x, 0.16, z);
    group.add(wheel);
  }
  return group;
}

function cloneCargo(cargo) {
  return Array.isArray(cargo) ? cargo.filter((stack) => stack && Number.isFinite(stack.count) && stack.count > 0).slice(0, 16).map((stack) => ({ id: String(stack.id), count: Math.floor(stack.count) })) : [];
}

export class MinecartManager {
  constructor(scene) {
    this.scene = scene;
    this.entities = [];
    this.nextId = 1;
  }

  clear() {
    for (const entity of this.entities) entity.group.removeFromParent();
    this.entities.length = 0;
    this.nextId = 1;
  }

  spawnAt(x, y, z, options = {}) {
    const group = createCartMesh();
    group.position.set(x + 0.5, y + 0.02, z + 0.5);
    this.scene.add(group);
    const entity = {
      id: this.nextId++,
      type: 'minecart',
      group,
      cell: { x, y, z },
      direction: options.direction ? { ...options.direction } : { x: 1, z: 0 },
      nextCell: null,
      progress: 0,
      speed: options.speed || 3.2,
      moving: options.moving === true,
      autoRun: options.autoRun === true,
      playerOwned: options.playerOwned === true,
      quest: options.quest === true,
      destination: options.destination ? { ...options.destination } : null,
      cargo: cloneCargo(options.cargo),
    };
    group.traverse((child) => { child.userData.minecart = entity; });
    this.entities.push(entity);
    return entity;
  }

  removeEntity(entity) {
    entity.group.removeFromParent();
    const index = this.entities.indexOf(entity);
    if (index >= 0) this.entities.splice(index, 1);
  }

  raycast(origin, direction, maxDistance = 4.2) {
    const ray = new THREE.Ray(origin, direction);
    const hit = new THREE.Vector3();
    let nearest = null;
    for (const entity of this.entities) {
      const box = new THREE.Box3(
        new THREE.Vector3(entity.group.position.x - 0.55, entity.group.position.y, entity.group.position.z - 0.45),
        new THREE.Vector3(entity.group.position.x + 0.55, entity.group.position.y + 1, entity.group.position.z + 0.45),
      );
      if (!ray.intersectBox(box, hit)) continue;
      const distance = origin.distanceTo(hit);
      if (distance > maxDistance || (nearest && distance >= nearest.distance)) continue;
      nearest = { type: 'minecart', entity, distance };
    }
    return nearest;
  }

  start(entity, direction = null) {
    if (!this.entities.includes(entity)) return false;
    if (direction) entity.direction = { ...direction };
    entity.moving = true;
    entity.autoRun = true;
    return true;
  }

  update(delta, world, onArrive = () => {}) {
    if (!Number.isFinite(delta) || delta <= 0) return;
    for (const entity of this.entities) {
      if (!entity.moving) continue;
      if (!world.isChunkLoaded(entity.cell.x, entity.cell.z)) continue;
      if (!entity.nextCell) {
        const forward = { x: entity.cell.x + entity.direction.x, y: entity.cell.y, z: entity.cell.z + entity.direction.z };
        const left = { x: entity.cell.x + entity.direction.z, y: entity.cell.y, z: entity.cell.z - entity.direction.x };
        const right = { x: entity.cell.x - entity.direction.z, y: entity.cell.y, z: entity.cell.z + entity.direction.x };
        const back = { x: entity.cell.x - entity.direction.x, y: entity.cell.y, z: entity.cell.z - entity.direction.z };
        const candidates = [forward, left, right, back];
        const next = candidates.find((cell) => world.getBlock(cell.x, cell.y, cell.z) === BLOCK.RAIL);
        if (!next) { entity.moving = false; continue; }
        entity.nextCell = next;
        entity.progress = 0;
      }
      entity.progress += delta * entity.speed;
      const from = new THREE.Vector3(entity.cell.x + 0.5, entity.cell.y + 0.02, entity.cell.z + 0.5);
      const to = new THREE.Vector3(entity.nextCell.x + 0.5, entity.nextCell.y + 0.02, entity.nextCell.z + 0.5);
      entity.group.position.lerpVectors(from, to, Math.min(1, entity.progress));
      entity.group.rotation.y = Math.atan2(entity.nextCell.x - entity.cell.x, entity.nextCell.z - entity.cell.z);
      if (entity.progress < 1) continue;
      const dx = entity.nextCell.x - entity.cell.x;
      const dz = entity.nextCell.z - entity.cell.z;
      entity.cell = { ...entity.nextCell };
      entity.direction = { x: dx, z: dz };
      entity.nextCell = null;
      entity.progress = 0;
      if (entity.quest && entity.destination && entity.cell.x === entity.destination.x && entity.cell.z === entity.destination.z) {
        entity.moving = false;
        entity.autoRun = false;
        onArrive(entity);
      } else if (entity.playerOwned && entity.autoRun) {
        const ahead = world.getBlock(entity.cell.x + entity.direction.x, entity.cell.y, entity.cell.z + entity.direction.z) === BLOCK.RAIL;
        if (!ahead) entity.direction = { x: -entity.direction.x, z: -entity.direction.z };
      }
    }
  }

  serialize() {
    return this.entities.map((entity) => ({
      id: entity.id,
      cell: entity.cell,
      direction: entity.direction,
      playerOwned: entity.playerOwned,
      quest: entity.quest,
      destination: entity.destination,
      autoRun: entity.autoRun,
      moving: entity.moving,
      cargo: cloneCargo(entity.cargo),
    }));
  }

  restore(data) {
    this.clear();
    for (const saved of Array.isArray(data) ? data.slice(0, 128) : []) {
      if (!saved?.cell || ![saved.cell.x, saved.cell.y, saved.cell.z].every(Number.isInteger)) continue;
      const entity = this.spawnAt(saved.cell.x, saved.cell.y, saved.cell.z, {
        direction: saved.direction,
        playerOwned: saved.playerOwned === true,
        quest: saved.quest === true,
        destination: saved.destination,
        autoRun: saved.autoRun === true,
        moving: saved.moving === true,
        cargo: saved.cargo,
      });
      entity.id = Number.isInteger(saved.id) && saved.id > 0 ? saved.id : entity.id;
      this.nextId = Math.max(this.nextId, entity.id + 1);
    }
  }
}
