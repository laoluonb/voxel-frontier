import * as THREE from 'three';
import { BLOCK } from './world.js';

export const MONSTER = Object.freeze({
  name: '荒野腐尸',
  maxHealth: 10,
  damage: 3,
  speed: 1.7,
  attackRange: 1.45,
  attackCooldown: 1.25,
  spawnDistance: 18,
  torchSuppressionRadius: 7,
  maxCount: 8,
});

export const SKELETON = Object.freeze({ name: '骸骨弓手', maxHealth: 10, damage: 4, speed: 1.45, attackRange: 13, attackCooldown: 2.1 });

const geometry = {
  head: new THREE.BoxGeometry(0.52, 0.52, 0.52),
  body: new THREE.BoxGeometry(0.52, 0.72, 0.28),
  arm: new THREE.BoxGeometry(0.18, 0.72, 0.18),
  leg: new THREE.BoxGeometry(0.2, 0.72, 0.2),
};

const materialColors = {
  skin: '#5f8652',
  shirt: '#356b70',
  pants: '#413b62',
};

const entityKey = (x, y, z) => `${x},${y},${z}`;

export function hasTorchNearby(world, x, y, z, radius = MONSTER.torchSuppressionRadius) {
  const centerX = Math.floor(x);
  const centerY = Math.floor(y);
  const centerZ = Math.floor(z);
  const squared = radius * radius;
  for (let dz = -radius; dz <= radius; dz++) {
    for (let dx = -radius; dx <= radius; dx++) {
      if (dx * dx + dz * dz > squared) continue;
      for (let dy = -2; dy <= 3; dy++) {
        if (world.getBlock(centerX + dx, centerY + dy, centerZ + dz) === BLOCK.TORCH) return true;
      }
    }
  }
  return false;
}

export function isDarkSpawnLocation(world, x, y, z, night = true) {
  if (!world.canEntityFit(x, y, z, 0.3, 1.74)) return false;
  if (!world.blocksMovement(x, y - 1, z)) return false;
  if (world.getBlock(x, y, z) === BLOCK.WATER || world.getBlock(x, y + 1, z) === BLOCK.WATER) return false;
  if (hasTorchNearby(world, x, y, z)) return false;
  const covered = Boolean(world.raycast(new THREE.Vector3(x, y + 0.5, z), new THREE.Vector3(0, 1, 0), WORLD_RAY_DISTANCE, true));
  return night || covered;
}

const WORLD_RAY_DISTANCE = 128;

export function findSpawnPosition(world, player, random = Math.random, night = true) {
  const px = Math.floor(player.x);
  const pz = Math.floor(player.z);
  const surface = world.getSurfaceY(px, pz) + 1;
  const underground = !night && player.y < surface - 3;
  for (let attempt = 0; attempt < 18; attempt++) {
    const angle = random() * Math.PI * 2;
    const distance = 16 + random() * 12;
    const x = Math.floor(player.x + Math.cos(angle) * distance) + 0.5;
    const z = Math.floor(player.z + Math.sin(angle) * distance) + 0.5;
    const y = underground
      ? clamp(Math.floor(player.y + random() * 7 - 3), 8, surface - 1)
      : attempt % 3 === 0
        ? clamp(Math.floor(player.y + random() * 9 - 5), 8, surface - 1)
        : world.getSurfaceY(Math.floor(x), Math.floor(z)) + 1;
    if (Math.hypot(x - player.x, z - player.z) < 14) continue;
    if (isDarkSpawnLocation(world, x, y, z, night)) return new THREE.Vector3(x, y, z);
  }
  return null;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function findPath(world, from, to) {
  const start = { x: Math.floor(from.x), y: Math.floor(from.y), z: Math.floor(from.z) };
  const goal = { x: Math.floor(to.x), y: Math.floor(to.y), z: Math.floor(to.z) };
  const fits = (node) => world.canEntityFit(node.x + 0.5, node.y, node.z + 0.5, 0.3, 1.74);
  if (!fits(start) || !fits(goal)) return [];
  const open = [{ ...start, cost: 0, score: 0 }];
  const best = new Map([[entityKey(start.x, start.y, start.z), 0]]);
  const parents = new Map();
  const closed = new Set();
  const directions = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (let expanded = 0; open.length && expanded < 180; expanded++) {
    let bestIndex = 0;
    for (let index = 1; index < open.length; index++) if (open[index].score < open[bestIndex].score) bestIndex = index;
    const current = open.splice(bestIndex, 1)[0];
    const currentKey = entityKey(current.x, current.y, current.z);
    if (closed.has(currentKey)) continue;
    closed.add(currentKey);
    if (current.x === goal.x && current.y === goal.y && current.z === goal.z) {
      const path = [];
      let key = currentKey;
      while (key !== entityKey(start.x, start.y, start.z)) {
        const [x, y, z] = key.split(',').map(Number);
        path.push(new THREE.Vector3(x + 0.5, y, z + 0.5));
        key = parents.get(key);
      }
      return path.reverse();
    }
    for (const [dx, dz] of directions) {
      for (const dy of [0, 1, -1]) {
        if (dx && dz) continue;
        const next = { x: current.x + dx, y: current.y + dy, z: current.z + dz };
        const key = entityKey(next.x, next.y, next.z);
        if (closed.has(key) || Math.abs(next.y - goal.y) > 4 || !fits(next)) continue;
        if (dy > 0 && !world.blocksMovement(next.x, next.y - 1, next.z)) continue;
        const cost = current.cost + 1 + Math.abs(dy) * 0.35;
        if (cost >= (best.get(key) ?? Infinity)) continue;
        best.set(key, cost);
        parents.set(key, currentKey);
        const heuristic = Math.abs(next.x - goal.x) + Math.abs(next.z - goal.z) + Math.abs(next.y - goal.y) * 0.35;
        open.push({ ...next, cost, score: cost + heuristic });
      }
    }
  }
  return [];
}

function createMonsterMesh(ranged = false) {
  const group = new THREE.Group();
  const materials = [];
  const colors = ranged ? { skin: '#d8d8c8', shirt: '#9aa397', pants: '#777f74' } : materialColors;
  const part = (shape, color, x, y, z) => {
    const material = new THREE.MeshLambertMaterial({ color });
    materials.push({ material, color: new THREE.Color(color) });
    const mesh = new THREE.Mesh(shape, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  part(geometry.head, colors.skin, 0, 1.52, 0);
  part(geometry.body, colors.shirt, 0, 0.91, 0);
  const leftArm = part(geometry.arm, colors.skin, -0.36, 0.93, -0.28);
  const rightArm = part(geometry.arm, colors.skin, 0.36, 0.93, -0.28);
  leftArm.rotation.x = -Math.PI / 2;
  rightArm.rotation.x = -Math.PI / 2;
  part(geometry.leg, colors.pants, -0.15, 0.34, 0);
  part(geometry.leg, colors.pants, 0.15, 0.34, 0);
  const eyeMaterial = new THREE.MeshBasicMaterial({ color: '#182219' });
  for (const x of [-0.13, 0.13]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.07, 0.02), eyeMaterial);
    eye.position.set(x, 1.56, -0.27);
    group.add(eye);
  }
  return { group, materials };
}

export class MonsterManager {
  constructor(scene, hooks = {}) {
    this.scene = scene;
    this.hooks = hooks;
    this.entities = [];
    this.spawnTimer = 0;
    this.nextId = 1;
  }

  clear() {
    for (const entity of this.entities) this.removeEntity(entity);
    this.entities.length = 0;
    this.spawnTimer = 0;
  }

  spawnAt(position, ranged = false) {
    if (this.entities.length >= MONSTER.maxCount) return null;
    const { group, materials } = createMonsterMesh(ranged);
    group.position.copy(position);
    this.scene.add(group);
    const entity = {
      id: this.nextId++,
      type: 'monster',
      name: ranged ? SKELETON.name : MONSTER.name,
      ranged,
      damage: ranged ? SKELETON.damage : MONSTER.damage,
      speed: ranged ? SKELETON.speed : MONSTER.speed,
      position: position.clone(),
      velocityY: 0,
      health: MONSTER.maxHealth,
      maxHealth: MONSTER.maxHealth,
      group,
      materials,
      attackTimer: 0,
      hitTimer: 0,
      pathTimer: 0,
      path: [],
      knockback: new THREE.Vector3(),
      walkPhase: Math.random() * Math.PI * 2,
      grounded: false,
    };
    this.entities.push(entity);
    return entity;
  }

  removeEntity(entity) {
    entity.group.removeFromParent();
    entity.materials.forEach(({ material }) => material.dispose());
    const index = this.entities.indexOf(entity);
    if (index >= 0) this.entities.splice(index, 1);
  }

  trySpawn(world, player, night = true, random = Math.random) {
    if (this.entities.length >= MONSTER.maxCount) return null;
    const position = findSpawnPosition(world, player, random, night);
    if (!position) return null;
    return this.spawnAt(position, random() < 0.28);
  }

  raycast(origin, direction, maxDistance = 4.2) {
    let nearest = null;
    const ray = new THREE.Ray(origin, direction);
    for (const entity of this.entities) {
      const box = new THREE.Box3(
        new THREE.Vector3(entity.position.x - 0.38, entity.position.y, entity.position.z - 0.38),
        new THREE.Vector3(entity.position.x + 0.38, entity.position.y + 1.82, entity.position.z + 0.38),
      );
      const point = ray.intersectBox(box, new THREE.Vector3());
      if (!point) continue;
      const distance = origin.distanceTo(point);
      if (distance <= maxDistance && (!nearest || distance < nearest.distance)) nearest = { type: 'monster', entity, distance };
    }
    return nearest;
  }

  hit(entity, damage, source) {
    if (!this.entities.includes(entity) || entity.health <= 0) return { applied: 0, died: false };
    const applied = Math.min(entity.health, Math.max(0, Math.floor(damage)));
    entity.health -= applied;
    entity.hitTimer = 0.22;
    const push = entity.position.clone().sub(source);
    push.y = 0;
    if (push.lengthSq() > 0) entity.knockback.copy(push.normalize().multiplyScalar(4.2));
    entity.velocityY = 3.4;
    entity.pathTimer = 0;
    if (entity.health === 0) {
      this.hooks.onDeath?.(entity);
      this.removeEntity(entity);
    }
    return { applied, died: entity.health === 0 };
  }

  update(delta, world, player, { night, active = true, onAttack, onRangedAttack } = {}) {
    if (!active || delta <= 0) return;
    this.spawnTimer -= delta;
    const px = Math.floor(player.x);
    const pz = Math.floor(player.z);
    const underground = player.y < world.getSurfaceY(px, pz) - 3;
    if ((night || underground) && this.spawnTimer <= 0) {
      this.trySpawn(world, player, night);
      this.spawnTimer = 5;
    }
    for (let index = this.entities.length - 1; index >= 0; index--) {
      const entity = this.entities[index];
      if (entity.questEncounter && !world.isChunkLoaded(entity.position.x, entity.position.z)) continue;
      if (entity.questEncounter && entity.position.distanceTo(player) > 6) continue;
      entity.attackTimer = Math.max(0, entity.attackTimer - delta);
      entity.hitTimer = Math.max(0, entity.hitTimer - delta);
      entity.pathTimer -= delta;
      entity.materials.forEach(({ material, color }) => {
        material.color.copy(entity.hitTimer > 0 ? new THREE.Color('#e46b5c') : color);
        material.emissive.set(entity.hitTimer > 0 ? '#58170f' : '#000000');
      });
      if (!night && !entity.questEncounter) {
        const exposed = !world.raycast(entity.position.clone().add(new THREE.Vector3(0, 0.5, 0)), new THREE.Vector3(0, 1, 0), WORLD_RAY_DISTANCE, true);
        if (exposed) {
          this.removeEntity(entity);
          continue;
        }
      }
      const distance = entity.position.distanceTo(player);
      if (distance > 48) {
        this.removeEntity(entity);
        continue;
      }
      if (entity.ranged) {
        const horizontal = player.clone().sub(entity.position);
        horizontal.y = 0;
        const direction = horizontal.lengthSq() > 0 ? horizontal.normalize() : new THREE.Vector3(0, 0, 1);
        if (distance < 5 || distance > 14) {
          const moveDirection = distance < 5 ? direction.multiplyScalar(-1) : direction;
          const next = entity.position.clone().addScaledVector(moveDirection, entity.speed * delta);
          if (world.canEntityFit(next.x, next.y, next.z, 0.3, 1.74)) {
            entity.position.copy(next);
            entity.walkPhase += delta * 8;
          }
        }
        if (distance <= SKELETON.attackRange && entity.attackTimer <= 0) {
          const origin = entity.position.clone().add(new THREE.Vector3(0, 1.45, 0));
          const target = player.clone().add(new THREE.Vector3(0, 0.9, 0));
          const shotDirection = target.sub(origin);
          const shotDistance = shotDirection.length();
          shotDirection.normalize();
          const obstruction = world.raycast(origin, shotDirection, shotDistance, false);
          if (!obstruction || obstruction.distance >= shotDistance - 0.4) {
            entity.attackTimer = SKELETON.attackCooldown;
            onRangedAttack?.(entity, shotDirection);
          }
        }
      } else if (distance <= MONSTER.attackRange) {
        if (entity.attackTimer <= 0) {
          entity.attackTimer = MONSTER.attackCooldown;
          onAttack?.(MONSTER.damage, entity.position, entity);
        }
      } else if (distance < 26) {
        if (entity.pathTimer <= 0 || !entity.path.length) {
          entity.path = findPath(world, entity.position, player);
          entity.pathTimer = 1.1 + Math.random() * 0.5;
        }
        const waypoint = entity.path[0];
        if (waypoint) {
          const dx = waypoint.x - entity.position.x;
          const dz = waypoint.z - entity.position.z;
          if (Math.hypot(dx, dz) < 0.16) {
            if (waypoint.y > entity.position.y && world.canEntityFit(entity.position.x, waypoint.y, entity.position.z, 0.3, 1.74)) entity.position.y = waypoint.y;
            entity.path.shift();
          } else {
            const length = Math.hypot(dx, dz);
            const step = Math.min(entity.speed * delta, length);
            for (const [axis, amount] of [['x', dx / length * step], ['z', dz / length * step]]) {
              const next = entity.position.clone();
              next[axis] += amount;
              if (world.canEntityFit(next.x, next.y, next.z, 0.3, 1.74)) entity.position[axis] = next[axis];
              else entity.pathTimer = 0;
            }
            entity.walkPhase += delta * 8;
          }
        } else if (distance > 2) {
          const direction = player.clone().sub(entity.position);
          direction.y = 0;
          direction.normalize();
          const step = entity.speed * delta;
          for (const [axis, amount] of [['x', direction.x * step], ['z', direction.z * step]]) {
            const next = entity.position.clone();
            next[axis] += amount;
            if (world.canEntityFit(next.x, next.y, next.z, 0.3, 1.74)) entity.position[axis] = next[axis];
          }
        }
      }
      if (entity.knockback.lengthSq() > 0) {
        const next = entity.position.clone().addScaledVector(entity.knockback, delta);
        if (world.canEntityFit(next.x, next.y, next.z, 0.3, 1.74)) entity.position.copy(next);
        entity.knockback.multiplyScalar(Math.pow(0.05, delta));
      }
      entity.velocityY = Math.max(-20, entity.velocityY - 20 * delta);
      const nextY = entity.position.y + entity.velocityY * delta;
      if (world.canEntityFit(entity.position.x, nextY, entity.position.z, 0.3, 1.74)) {
        entity.position.y = nextY;
        entity.grounded = false;
      } else {
        if (entity.velocityY < 0) entity.grounded = true;
        entity.velocityY = 0;
      }
      entity.group.position.copy(entity.position);
      entity.group.rotation.y = Math.atan2(player.x - entity.position.x, player.z - entity.position.z) + Math.PI;
      entity.group.position.y += entity.grounded ? Math.abs(Math.sin(entity.walkPhase)) * 0.025 : 0;
    }
  }
}
