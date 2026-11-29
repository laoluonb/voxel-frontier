import * as THREE from 'three';
import { BLOCK } from './world.js';

export function animalCollider(entity) {
  const definition = entity?.species === 'sheep' ? { radius: 0.38, height: 1.2 }
    : entity?.species === 'cow' ? { radius: 0.42, height: 1.35 }
      : { radius: 0.28, height: 1 };
  const scale = entity?.baby ? 0.55 : 1;
  return { radius: definition.radius * scale, height: definition.height * scale };
}

export const SHEEP = Object.freeze({ maxHealth: 6, maxCount: 6, breedLove: 30, breedCooldown: 60, growSeconds: 180, woolRegrowSeconds: 180 });
export const CHICKEN = Object.freeze({ maxHealth: 4, maxCount: 8, breedLove: 20, breedCooldown: 45, growSeconds: 120 });
export const COW = Object.freeze({ maxHealth: 10, maxCount: 6, breedLove: 30, breedCooldown: 60, growSeconds: 240 });

const geometries = {
  body: new THREE.BoxGeometry(0.72, 0.62, 1.05),
  head: new THREE.BoxGeometry(0.42, 0.44, 0.46),
  woolTop: new THREE.BoxGeometry(0.46, 0.16, 0.3),
  leg: new THREE.BoxGeometry(0.16, 0.5, 0.16),
  eye: new THREE.BoxGeometry(0.06, 0.06, 0.02),
  chickenBody: new THREE.BoxGeometry(0.52, 0.48, 0.68),
  chickenHead: new THREE.BoxGeometry(0.3, 0.32, 0.3),
  chickenBeak: new THREE.BoxGeometry(0.16, 0.1, 0.18),
  chickenLeg: new THREE.BoxGeometry(0.07, 0.28, 0.07),
  chickenWing: new THREE.BoxGeometry(0.08, 0.28, 0.42),
  chickenComb: new THREE.BoxGeometry(0.08, 0.14, 0.2),
  cowBody: new THREE.BoxGeometry(0.86, 0.72, 1.28),
  cowHead: new THREE.BoxGeometry(0.5, 0.5, 0.5),
  cowSnout: new THREE.BoxGeometry(0.42, 0.22, 0.18),
  cowLeg: new THREE.BoxGeometry(0.2, 0.56, 0.2),
  cowHorn: new THREE.BoxGeometry(0.1, 0.18, 0.1),
  cowEar: new THREE.BoxGeometry(0.18, 0.08, 0.22),
};

function createSheepMesh(baby) {
  const group = new THREE.Group();
  const wool = new THREE.MeshLambertMaterial({ color: '#e8e4d8' });
  const skin = new THREE.MeshLambertMaterial({ color: '#b7a18d' });
  const dark = new THREE.MeshBasicMaterial({ color: '#27231f' });
  const materials = [wool, skin, dark];
  const add = (geometry, material, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  const body = add(geometries.body, wool, 0, 0.78, 0);
  add(geometries.head, skin, 0, 0.9, -0.66);
  const woolTop = add(geometries.woolTop, wool, 0, 1.12, -0.61);
  for (const x of [-0.24, 0.24]) for (const z of [-0.34, 0.34]) add(geometries.leg, skin, x, 0.25, z);
  for (const x of [-0.12, 0.12]) add(geometries.eye, dark, x, 0.96, -0.9);
  group.scale.setScalar(baby ? 0.55 : 1);
  return { group, materials, woolMeshes: [body, woolTop] };
}

function createChickenMesh(baby) {
  const group = new THREE.Group();
  const feathers = new THREE.MeshLambertMaterial({ color: '#f1efe4' });
  const beak = new THREE.MeshLambertMaterial({ color: '#d99a35' });
  const legs = new THREE.MeshLambertMaterial({ color: '#c58b2d' });
  const comb = new THREE.MeshLambertMaterial({ color: '#b83f36' });
  const dark = new THREE.MeshBasicMaterial({ color: '#27231f' });
  const materials = [feathers, beak, legs, comb];
  const add = (geometry, material, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  add(geometries.chickenBody, feathers, 0, 0.55, 0);
  add(geometries.chickenHead, feathers, 0, 0.82, -0.36);
  add(geometries.chickenBeak, beak, 0, 0.78, -0.57);
  add(geometries.chickenComb, comb, 0, 1.01, -0.34);
  add(geometries.chickenWing, feathers, -0.29, 0.57, 0.02);
  add(geometries.chickenWing, feathers, 0.29, 0.57, 0.02);
  for (const x of [-0.14, 0.14]) add(geometries.chickenLeg, legs, x, 0.17, 0.02);
  for (const x of [-0.09, 0.09]) add(geometries.eye, dark, x, 0.87, -0.52);
  group.scale.setScalar(baby ? 0.55 : 1);
  return { group, materials };
}

function createCowMesh(baby) {
  const group = new THREE.Group();
  const hide = new THREE.MeshLambertMaterial({ color: '#5b4030' });
  const white = new THREE.MeshLambertMaterial({ color: '#e6e0cf' });
  const dark = new THREE.MeshBasicMaterial({ color: '#27231f' });
  const horn = new THREE.MeshLambertMaterial({ color: '#cfc5a5' });
  const materials = [hide, white, horn];
  const add = (geometry, material, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  add(geometries.cowBody, hide, 0, 0.82, 0);
  add(geometries.cowBody, white, 0, 0.84, 0.18).scale.set(0.92, 0.82, 0.55);
  add(geometries.cowHead, hide, 0, 1.02, -0.78);
  add(geometries.cowSnout, white, 0, 0.9, -1.08);
  for (const x of [-0.3, 0.3]) {
    add(geometries.cowEar, hide, x, 1.18, -0.74);
    add(geometries.cowHorn, horn, x * 0.55, 1.32, -0.76);
  }
  for (const x of [-0.28, 0.28]) for (const z of [-0.42, 0.42]) add(geometries.cowLeg, hide, x, 0.28, z);
  for (const x of [-0.16, 0.16]) add(geometries.eye, dark, x, 1.08, -1.04);
  group.scale.setScalar(baby ? 0.55 : 1);
  return { group, materials };
}

export class SheepManager {
  constructor(scene, hooks = {}) {
    this.scene = scene;
    this.hooks = hooks;
    this.entities = [];
    this.spawnTimer = 4;
    this.nextId = 1;
  }

  clear() {
    for (const entity of this.entities) entity.group.removeFromParent();
    this.entities.length = 0;
    this.spawnTimer = 4;
  }

  spawnAt(position, baby = false) {
    if (this.entities.length >= SHEEP.maxCount) return null;
    const { group, materials, woolMeshes } = createSheepMesh(baby);
    group.position.copy(position);
    this.scene.add(group);
    const entity = {
      id: this.nextId++, type: 'animal', species: 'sheep', position: position.clone(),
      health: SHEEP.maxHealth, maxHealth: SHEEP.maxHealth, velocityY: 0, grounded: false,
      baby, growth: baby ? 0 : SHEEP.growSeconds, love: 0, fleeTimer: 0, wanderTimer: 0,
      sheared: false, woolRegrow: 0, woolMeshes,
      direction: Math.random() * Math.PI * 2, group, materials, hitTimer: 0,
    };
    this.entities.push(entity);
    return entity;
  }

  removeEntity(entity) {
    entity.group.removeFromParent();
    entity.materials.forEach((material) => material.dispose());
    const index = this.entities.indexOf(entity);
    if (index >= 0) this.entities.splice(index, 1);
  }

  serialize() {
    return this.entities.map((entity) => ({
      id: entity.id, x: entity.position.x, y: entity.position.y, z: entity.position.z,
      baby: entity.baby, growth: entity.growth, love: entity.love, health: entity.health,
      sheared: entity.sheared, woolRegrow: entity.woolRegrow,
    }));
  }

  restore(data) {
    this.clear();
    if (!Array.isArray(data)) return;
    for (const entry of data.slice(0, SHEEP.maxCount)) {
      if (!entry || ![entry.x, entry.y, entry.z].every(Number.isFinite)) continue;
      const entity = this.spawnAt(new THREE.Vector3(entry.x, entry.y, entry.z), entry.baby === true);
      if (!entity) break;
      this.nextId = Math.max(this.nextId, entity.id + 1);
      entity.growth = Number.isFinite(entry.growth) ? Math.max(0, Math.min(SHEEP.growSeconds, entry.growth)) : entity.growth;
      entity.love = Number.isFinite(entry.love) ? Math.max(-SHEEP.breedCooldown, Math.min(SHEEP.breedLove, entry.love)) : 0;
      entity.health = Number.isFinite(entry.health) ? Math.max(1, Math.min(SHEEP.maxHealth, entry.health)) : SHEEP.maxHealth;
      entity.sheared = entry.sheared === true;
      entity.woolRegrow = Number.isFinite(entry.woolRegrow) ? Math.max(0, Math.min(SHEEP.woolRegrowSeconds, entry.woolRegrow)) : 0;
      entity.woolMeshes.forEach((mesh) => { mesh.visible = !entity.sheared; });
      entity.group.scale.setScalar(entity.baby ? 0.55 : 1);
    }
  }

  raycast(origin, direction, maxDistance = 4.2) {
    const ray = new THREE.Ray(origin, direction);
    let nearest = null;
    for (const entity of this.entities) {
      const scale = entity.baby ? 0.55 : 1;
      const box = new THREE.Box3(
        new THREE.Vector3(entity.position.x - 0.45 * scale, entity.position.y, entity.position.z - 0.65 * scale),
        new THREE.Vector3(entity.position.x + 0.45 * scale, entity.position.y + 1.3 * scale, entity.position.z + 0.65 * scale),
      );
      const point = ray.intersectBox(box, new THREE.Vector3());
      if (!point) continue;
      const distance = origin.distanceTo(point);
      if (distance <= maxDistance && (!nearest || distance < nearest.distance)) nearest = { type: 'animal', entity, distance };
    }
    return nearest;
  }

  feed(entity) {
    if (!this.entities.includes(entity) || entity.baby || entity.love !== 0) return false;
    entity.love = SHEEP.breedLove;
    return true;
  }

  shear(entity) {
    if (!this.entities.includes(entity) || entity.baby || entity.sheared) return 0;
    entity.sheared = true;
    entity.woolRegrow = 0;
    entity.woolMeshes.forEach((mesh) => { mesh.visible = false; });
    return 1 + Math.floor(Math.random() * 3);
  }

  hit(entity, damage, source) {
    if (!this.entities.includes(entity) || entity.health <= 0) return { applied: 0, died: false };
    const applied = Math.min(entity.health, Math.max(0, Math.floor(damage)));
    entity.health -= applied;
    entity.hitTimer = 0.22;
    entity.fleeTimer = 4;
    const push = entity.position.clone().sub(source);
    push.y = 0;
    if (push.lengthSq() > 0) entity.direction = Math.atan2(push.x, push.z);
    if (entity.health === 0) {
      this.hooks.onDeath?.(entity);
      this.removeEntity(entity);
    }
    return { applied, died: entity.health === 0 };
  }

  trySpawn(world, player, daylight, random = Math.random) {
    if (!daylight || this.entities.length >= SHEEP.maxCount) return null;
    for (let attempt = 0; attempt < 12; attempt++) {
      const angle = random() * Math.PI * 2;
      const distance = 12 + random() * 16;
      const x = Math.floor(player.x + Math.cos(angle) * distance) + 0.5;
      const z = Math.floor(player.z + Math.sin(angle) * distance) + 0.5;
      const y = world.getSurfaceY(Math.floor(x), Math.floor(z)) + 1;
      if (world.getBlock(Math.floor(x), y - 1, Math.floor(z)) !== BLOCK.GRASS || !world.canEntityFit(x, y, z, 0.4, 1.25)) continue;
      return this.spawnAt(new THREE.Vector3(x, y, z));
    }
    return null;
  }

  update(delta, world, player, { daylight = true, active = true } = {}) {
    if (!active || delta <= 0) return;
    this.spawnTimer -= delta;
    if (daylight && this.spawnTimer <= 0) {
      this.trySpawn(world, player, daylight);
      this.spawnTimer = 9;
    }
    for (const entity of [...this.entities]) {
      if (world.isChunkLoaded && !world.isChunkLoaded(entity.position.x, entity.position.z)) continue;
      const collider = animalCollider(entity);
      entity.hitTimer = Math.max(0, entity.hitTimer - delta);
      entity.materials.forEach((material) => {
        if ('emissive' in material) material.emissive.set(entity.hitTimer > 0 ? '#5a1e14' : '#000000');
      });
      if (!entity.baby) {
        entity.growth = Math.min(SHEEP.growSeconds, entity.growth + delta);
      } else {
        entity.growth += delta;
        if (entity.growth >= SHEEP.growSeconds) {
          entity.baby = false;
          entity.group.scale.setScalar(1);
        }
      }
      entity.fleeTimer = Math.max(0, entity.fleeTimer - delta);
      if (entity.sheared) {
        entity.woolRegrow += delta;
        if (entity.woolRegrow >= SHEEP.woolRegrowSeconds) {
          entity.sheared = false;
          entity.woolRegrow = 0;
          entity.woolMeshes.forEach((mesh) => { mesh.visible = true; });
        }
      }
      entity.wanderTimer -= delta;
      if (entity.wanderTimer <= 0) {
        entity.direction += (Math.random() - 0.5) * 2.4;
        entity.wanderTimer = 2 + Math.random() * 4;
      }
      if (entity.love > 0) {
        entity.love = Math.max(0, entity.love - delta);
        if (entity.love === 0) {
          const mate = this.entities.find((other) => other !== entity && !other.baby && other.love > 0 && other.position.distanceTo(entity.position) < 6);
          if (mate && this.entities.length < SHEEP.maxCount) {
            const babyPosition = entity.position.clone();
            babyPosition.x += 0.8;
            this.spawnAt(babyPosition, true);
            entity.love = -SHEEP.breedCooldown;
            mate.love = -SHEEP.breedCooldown;
          }
        }
      } else if (entity.love < 0) entity.love = Math.min(0, entity.love + delta);
      if (entity.fleeTimer <= 0 && entity.love <= 0 && Math.random() < delta * 0.15) entity.direction += Math.PI * 0.5;
      const speed = entity.fleeTimer > 0 ? 2.6 : entity.love > 0 ? 1.35 : 0.85;
      const step = speed * delta;
      const next = entity.position.clone();
      next.x += Math.sin(entity.direction) * step;
      next.z += Math.cos(entity.direction) * step;
      const supported = world.blocksMovement(Math.floor(next.x), Math.floor(next.y - 0.1), Math.floor(next.z));
      if (supported && world.canEntityFit(next.x, next.y, next.z, collider.radius, collider.height)) entity.position.copy(next);
      else entity.direction += Math.PI * 0.75;
      entity.velocityY = Math.max(-16, entity.velocityY - 18 * delta);
      const nextY = entity.position.y + entity.velocityY * delta;
      if (world.canEntityFit(entity.position.x, nextY, entity.position.z, collider.radius, collider.height)) {
        entity.position.y = nextY;
        entity.grounded = false;
      } else {
        entity.grounded = entity.velocityY < 0;
        entity.velocityY = 0;
      }
      entity.group.position.copy(entity.position);
      entity.group.rotation.y = entity.direction + Math.PI;
    }
  }
}

export class ChickenManager {
  constructor(scene, hooks = {}) {
    this.scene = scene;
    this.hooks = hooks;
    this.entities = [];
    this.spawnTimer = 7;
    this.nextId = 1;
  }

  clear() {
    for (const entity of this.entities) entity.group.removeFromParent();
    this.entities.length = 0;
    this.spawnTimer = 7;
  }

  spawnAt(position, baby = false) {
    if (this.entities.length >= CHICKEN.maxCount) return null;
    const { group, materials } = createChickenMesh(baby);
    group.position.copy(position);
    this.scene.add(group);
    const entity = {
      id: this.nextId++, type: 'animal', species: 'chicken', position: position.clone(),
      health: CHICKEN.maxHealth, maxHealth: CHICKEN.maxHealth, velocityY: 0, grounded: false,
      baby, growth: baby ? 0 : CHICKEN.growSeconds, love: 0, fleeTimer: 0, wanderTimer: 0,
      direction: Math.random() * Math.PI * 2, group, materials, hitTimer: 0,
    };
    this.entities.push(entity);
    return entity;
  }

  removeEntity(entity) {
    entity.group.removeFromParent();
    entity.materials.forEach((material) => material.dispose());
    const index = this.entities.indexOf(entity);
    if (index >= 0) this.entities.splice(index, 1);
  }

  serialize() {
    return this.entities.map((entity) => ({
      id: entity.id, x: entity.position.x, y: entity.position.y, z: entity.position.z,
      baby: entity.baby, growth: entity.growth, love: entity.love, health: entity.health,
    }));
  }

  restore(data) {
    this.clear();
    if (!Array.isArray(data)) return;
    for (const entry of data.slice(0, CHICKEN.maxCount)) {
      if (!entry || ![entry.x, entry.y, entry.z].every(Number.isFinite)) continue;
      const entity = this.spawnAt(new THREE.Vector3(entry.x, entry.y, entry.z), entry.baby === true);
      if (!entity) break;
      this.nextId = Math.max(this.nextId, entity.id + 1);
      entity.growth = Number.isFinite(entry.growth) ? Math.max(0, Math.min(CHICKEN.growSeconds, entry.growth)) : entity.growth;
      entity.love = Number.isFinite(entry.love) ? Math.max(-CHICKEN.breedCooldown, Math.min(CHICKEN.breedLove, entry.love)) : 0;
      entity.health = Number.isFinite(entry.health) ? Math.max(1, Math.min(CHICKEN.maxHealth, entry.health)) : CHICKEN.maxHealth;
      entity.group.scale.setScalar(entity.baby ? 0.55 : 1);
    }
  }

  raycast(origin, direction, maxDistance = 4.2) {
    const ray = new THREE.Ray(origin, direction);
    let nearest = null;
    for (const entity of this.entities) {
      const scale = entity.baby ? 0.55 : 1;
      const box = new THREE.Box3(
        new THREE.Vector3(entity.position.x - 0.32 * scale, entity.position.y, entity.position.z - 0.42 * scale),
        new THREE.Vector3(entity.position.x + 0.32 * scale, entity.position.y + 1.05 * scale, entity.position.z + 0.42 * scale),
      );
      const point = ray.intersectBox(box, new THREE.Vector3());
      if (!point) continue;
      const distance = origin.distanceTo(point);
      if (distance <= maxDistance && (!nearest || distance < nearest.distance)) nearest = { type: 'animal', entity, distance };
    }
    return nearest;
  }

  feed(entity) {
    if (!this.entities.includes(entity) || entity.baby || entity.love !== 0) return false;
    entity.love = CHICKEN.breedLove;
    return true;
  }

  hit(entity, damage, source) {
    if (!this.entities.includes(entity) || entity.health <= 0) return { applied: 0, died: false };
    const applied = Math.min(entity.health, Math.max(0, Math.floor(damage)));
    entity.health -= applied;
    entity.hitTimer = 0.22;
    entity.fleeTimer = 4;
    const push = entity.position.clone().sub(source);
    push.y = 0;
    if (push.lengthSq() > 0) entity.direction = Math.atan2(push.x, push.z);
    if (entity.health === 0) {
      this.hooks.onDeath?.(entity);
      this.removeEntity(entity);
    }
    return { applied, died: entity.health === 0 };
  }

  trySpawn(world, player, daylight, random = Math.random) {
    if (!daylight || this.entities.length >= CHICKEN.maxCount) return null;
    for (let attempt = 0; attempt < 12; attempt++) {
      const angle = random() * Math.PI * 2;
      const distance = 10 + random() * 16;
      const x = Math.floor(player.x + Math.cos(angle) * distance) + 0.5;
      const z = Math.floor(player.z + Math.sin(angle) * distance) + 0.5;
      const y = world.getSurfaceY(Math.floor(x), Math.floor(z)) + 1;
      if (world.getBlock(Math.floor(x), y - 1, Math.floor(z)) !== BLOCK.GRASS || !world.canEntityFit(x, y, z, 0.3, 1)) continue;
      return this.spawnAt(new THREE.Vector3(x, y, z));
    }
    return null;
  }

  update(delta, world, player, { daylight = true, active = true } = {}) {
    if (!active || delta <= 0) return;
    this.spawnTimer -= delta;
    if (daylight && this.spawnTimer <= 0) {
      this.trySpawn(world, player, daylight);
      this.spawnTimer = 11;
    }
    for (const entity of [...this.entities]) {
      if (world.isChunkLoaded && !world.isChunkLoaded(entity.position.x, entity.position.z)) continue;
      const collider = animalCollider(entity);
      entity.hitTimer = Math.max(0, entity.hitTimer - delta);
      entity.materials.forEach((material) => {
        if ('emissive' in material) material.emissive.set(entity.hitTimer > 0 ? '#5a1e14' : '#000000');
      });
      if (!entity.baby) entity.growth = Math.min(CHICKEN.growSeconds, entity.growth + delta);
      else {
        entity.growth += delta;
        if (entity.growth >= CHICKEN.growSeconds) {
          entity.baby = false;
          entity.group.scale.setScalar(1);
        }
      }
      entity.fleeTimer = Math.max(0, entity.fleeTimer - delta);
      entity.wanderTimer -= delta;
      if (entity.wanderTimer <= 0) {
        entity.direction += (Math.random() - 0.5) * 2.4;
        entity.wanderTimer = 1.5 + Math.random() * 3;
      }
      if (entity.love > 0) {
        entity.love = Math.max(0, entity.love - delta);
        if (entity.love === 0) {
          const mate = this.entities.find((other) => other !== entity && !other.baby && other.love > 0 && other.position.distanceTo(entity.position) < 5);
          if (mate && this.entities.length < CHICKEN.maxCount) {
            const babyPosition = entity.position.clone();
            babyPosition.x += 0.6;
            this.spawnAt(babyPosition, true);
            entity.love = -CHICKEN.breedCooldown;
            mate.love = -CHICKEN.breedCooldown;
          }
        }
      } else if (entity.love < 0) entity.love = Math.min(0, entity.love + delta);
      if (entity.fleeTimer <= 0 && entity.love <= 0 && Math.random() < delta * 0.2) entity.direction += Math.PI * 0.5;
      const speed = entity.fleeTimer > 0 ? 2.4 : entity.love > 0 ? 1.2 : 0.75;
      const step = speed * delta;
      const next = entity.position.clone();
      next.x += Math.sin(entity.direction) * step;
      next.z += Math.cos(entity.direction) * step;
      const supported = world.blocksMovement(Math.floor(next.x), Math.floor(next.y - 0.1), Math.floor(next.z));
      if (supported && world.canEntityFit(next.x, next.y, next.z, collider.radius, collider.height)) entity.position.copy(next);
      else entity.direction += Math.PI * 0.75;
      entity.velocityY = Math.max(-16, entity.velocityY - 18 * delta);
      const nextY = entity.position.y + entity.velocityY * delta;
      if (world.canEntityFit(entity.position.x, nextY, entity.position.z, collider.radius, collider.height)) {
        entity.position.y = nextY;
        entity.grounded = false;
      } else {
        entity.grounded = entity.velocityY < 0;
        entity.velocityY = 0;
      }
      entity.group.position.copy(entity.position);
      entity.group.rotation.y = entity.direction + Math.PI;
    }
  }
}

export class CowManager {
  constructor(scene, hooks = {}) {
    this.scene = scene;
    this.hooks = hooks;
    this.entities = [];
    this.spawnTimer = 8;
    this.nextId = 1;
  }

  clear() {
    for (const entity of this.entities) entity.group.removeFromParent();
    this.entities.length = 0;
    this.spawnTimer = 8;
  }

  spawnAt(position, baby = false) {
    if (this.entities.length >= COW.maxCount) return null;
    const { group, materials } = createCowMesh(baby);
    group.position.copy(position);
    this.scene.add(group);
    const entity = {
      id: this.nextId++, type: 'animal', species: 'cow', position: position.clone(),
      health: COW.maxHealth, maxHealth: COW.maxHealth, velocityY: 0, grounded: false,
      baby, growth: baby ? 0 : COW.growSeconds, love: 0, fleeTimer: 0, wanderTimer: 0,
      direction: Math.random() * Math.PI * 2, group, materials, hitTimer: 0,
    };
    this.entities.push(entity);
    return entity;
  }

  removeEntity(entity) {
    entity.group.removeFromParent();
    entity.materials.forEach((material) => material.dispose());
    const index = this.entities.indexOf(entity);
    if (index >= 0) this.entities.splice(index, 1);
  }

  serialize() {
    return this.entities.map((entity) => ({
      id: entity.id, x: entity.position.x, y: entity.position.y, z: entity.position.z,
      baby: entity.baby, growth: entity.growth, love: entity.love, health: entity.health,
    }));
  }

  restore(data) {
    this.clear();
    if (!Array.isArray(data)) return;
    for (const entry of data.slice(0, COW.maxCount)) {
      if (!entry || ![entry.x, entry.y, entry.z].every(Number.isFinite)) continue;
      const entity = this.spawnAt(new THREE.Vector3(entry.x, entry.y, entry.z), entry.baby === true);
      if (!entity) break;
      this.nextId = Math.max(this.nextId, entity.id + 1);
      entity.growth = Number.isFinite(entry.growth) ? Math.max(0, Math.min(COW.growSeconds, entry.growth)) : entity.growth;
      entity.love = Number.isFinite(entry.love) ? Math.max(-COW.breedCooldown, Math.min(COW.breedLove, entry.love)) : 0;
      entity.health = Number.isFinite(entry.health) ? Math.max(1, Math.min(COW.maxHealth, entry.health)) : COW.maxHealth;
      entity.group.scale.setScalar(entity.baby ? 0.55 : 1);
    }
  }

  raycast(origin, direction, maxDistance = 4.2) {
    const ray = new THREE.Ray(origin, direction);
    let nearest = null;
    for (const entity of this.entities) {
      const scale = entity.baby ? 0.55 : 1;
      const box = new THREE.Box3(
        new THREE.Vector3(entity.position.x - 0.5 * scale, entity.position.y, entity.position.z - 0.78 * scale),
        new THREE.Vector3(entity.position.x + 0.5 * scale, entity.position.y + 1.45 * scale, entity.position.z + 0.78 * scale),
      );
      const point = ray.intersectBox(box, new THREE.Vector3());
      if (!point) continue;
      const distance = origin.distanceTo(point);
      if (distance <= maxDistance && (!nearest || distance < nearest.distance)) nearest = { type: 'animal', entity, distance };
    }
    return nearest;
  }

  feed(entity) {
    if (!this.entities.includes(entity) || entity.baby || entity.love !== 0) return false;
    entity.love = COW.breedLove;
    return true;
  }

  hit(entity, damage, source) {
    if (!this.entities.includes(entity) || entity.health <= 0) return { applied: 0, died: false };
    const applied = Math.min(entity.health, Math.max(0, Math.floor(damage)));
    entity.health -= applied;
    entity.hitTimer = 0.22;
    entity.fleeTimer = 4;
    const push = entity.position.clone().sub(source);
    push.y = 0;
    if (push.lengthSq() > 0) entity.direction = Math.atan2(push.x, push.z);
    if (entity.health === 0) {
      this.hooks.onDeath?.(entity);
      this.removeEntity(entity);
    }
    return { applied, died: entity.health === 0 };
  }

  trySpawn(world, player, daylight, random = Math.random) {
    if (!daylight || this.entities.length >= COW.maxCount) return null;
    for (let attempt = 0; attempt < 12; attempt++) {
      const angle = random() * Math.PI * 2;
      const distance = 14 + random() * 18;
      const x = Math.floor(player.x + Math.cos(angle) * distance) + 0.5;
      const z = Math.floor(player.z + Math.sin(angle) * distance) + 0.5;
      const y = world.getSurfaceY(Math.floor(x), Math.floor(z)) + 1;
      if (world.getBlock(Math.floor(x), y - 1, Math.floor(z)) !== BLOCK.GRASS || !world.canEntityFit(x, y, z, 0.45, 1.4)) continue;
      return this.spawnAt(new THREE.Vector3(x, y, z));
    }
    return null;
  }

  update(delta, world, player, { daylight = true, active = true } = {}) {
    if (!active || delta <= 0) return;
    this.spawnTimer -= delta;
    if (daylight && this.spawnTimer <= 0) {
      this.trySpawn(world, player, daylight);
      this.spawnTimer = 13;
    }
    for (const entity of [...this.entities]) {
      if (world.isChunkLoaded && !world.isChunkLoaded(entity.position.x, entity.position.z)) continue;
      const collider = animalCollider(entity);
      entity.hitTimer = Math.max(0, entity.hitTimer - delta);
      entity.materials.forEach((material) => {
        if ('emissive' in material) material.emissive.set(entity.hitTimer > 0 ? '#5a1e14' : '#000000');
      });
      if (!entity.baby) entity.growth = Math.min(COW.growSeconds, entity.growth + delta);
      else {
        entity.growth += delta;
        if (entity.growth >= COW.growSeconds) {
          entity.baby = false;
          entity.group.scale.setScalar(1);
        }
      }
      entity.fleeTimer = Math.max(0, entity.fleeTimer - delta);
      entity.wanderTimer -= delta;
      if (entity.wanderTimer <= 0) {
        entity.direction += (Math.random() - 0.5) * 2.4;
        entity.wanderTimer = 2 + Math.random() * 4;
      }
      if (entity.love > 0) {
        entity.love = Math.max(0, entity.love - delta);
        if (entity.love === 0) {
          const mate = this.entities.find((other) => other !== entity && !other.baby && other.love > 0 && other.position.distanceTo(entity.position) < 6);
          if (mate && this.entities.length < COW.maxCount) {
            const babyPosition = entity.position.clone();
            babyPosition.x += 0.9;
            this.spawnAt(babyPosition, true);
            entity.love = -COW.breedCooldown;
            mate.love = -COW.breedCooldown;
          }
        }
      } else if (entity.love < 0) entity.love = Math.min(0, entity.love + delta);
      if (entity.fleeTimer <= 0 && entity.love <= 0 && Math.random() < delta * 0.12) entity.direction += Math.PI * 0.5;
      const speed = entity.fleeTimer > 0 ? 2.2 : entity.love > 0 ? 1.1 : 0.7;
      const step = speed * delta;
      const next = entity.position.clone();
      next.x += Math.sin(entity.direction) * step;
      next.z += Math.cos(entity.direction) * step;
      const supported = world.blocksMovement(Math.floor(next.x), Math.floor(next.y - 0.1), Math.floor(next.z));
      if (supported && world.canEntityFit(next.x, next.y, next.z, collider.radius, collider.height)) entity.position.copy(next);
      else entity.direction += Math.PI * 0.75;
      entity.velocityY = Math.max(-16, entity.velocityY - 18 * delta);
      const nextY = entity.position.y + entity.velocityY * delta;
      if (world.canEntityFit(entity.position.x, nextY, entity.position.z, collider.radius, collider.height)) {
        entity.position.y = nextY;
        entity.grounded = false;
      } else {
        entity.grounded = entity.velocityY < 0;
        entity.velocityY = 0;
      }
      entity.group.position.copy(entity.position);
      entity.group.rotation.y = entity.direction + Math.PI;
    }
  }
}
