import * as THREE from 'three';
import { CHARACTERS, ENCOUNTERS, WEAPONS, EASY_MODE, isSafeZone } from './config.js';
import { isWeaponOwned, ROOM_IDS } from './run.js';
import { animateEnemyModel, createEnemyModel, intersectEnemyModel } from './enemy-models.js';

const arrowGeometry = new THREE.BoxGeometry(0.05, 0.05, 0.75);
const dropGeometry = new THREE.BoxGeometry(0.22, 0.22, 0.22);
const dropCrystalGeometry = new THREE.OctahedronGeometry(0.18);
const dropMaterials = {
  coin: new THREE.MeshLambertMaterial({ color: '#f2c65e', emissive: '#6b4708' }),
  crystal: new THREE.MeshLambertMaterial({ color: '#72e2dc', emissive: '#1b7775' }),
  relic: new THREE.MeshLambertMaterial({ color: '#c39af2', emissive: '#59348b' }),
};
const ENEMY_WINDUP = EASY_MODE ? 0.42 : 0.32;
const ENEMY_SWING = 0.23;

function segmentRaycast(world, from, to) {
  const direction = to.clone().sub(from);
  const distance = direction.length();
  if (distance < 0.0001) return null;
  return world.raycast(from, direction.multiplyScalar(1 / distance), distance, false);
}

function restoreEnemyRoom(saved) {
  if (ROOM_IDS.includes(saved.room)) return saved.room;
  if (saved.type === 'dock_brute') return 'dock';
  if (saved.type === 'gate_warden') return 'mine';
  const z = saved.position[2];
  if (saved.type === 'elite_orange') return z < 72 ? 'rail_a' : 'mine';
  return z < 14 ? 'camp' : z < 42 ? 'rail_a' : 'rail_b';
}

export class CombatSystem {
  constructor(scene, world, callbacks = {}) {
    this.scene = scene;
    this.world = world;
    this.callbacks = callbacks;
    this.enemies = [];
    this.projectiles = [];
    this.drops = [];
    this.nextDropId = 1;
    this.blocking = false;
    this.counterWindow = 0;
    this.dashPierce = false;
    this.dashTimer = 0;
    this.dashDirection = new THREE.Vector3();
    this.boss = null;
    this.difficultyLevel = 1;
  }

  setDifficulty(level) {
    this.difficultyLevel = Math.max(1, Math.floor(Number(level) || 1));
    const hpScale = 1 + (this.difficultyLevel - 1) * 0.12;
    const damageScale = 1 + (this.difficultyLevel - 1) * 0.08;
    for (const enemy of this.enemies) {
      const definition = ENCOUNTERS[enemy.type];
      if (!definition || enemy.dead) continue;
      const previousMax = enemy.maxHp;
      enemy.maxHp = Math.round(definition.hp * hpScale);
      enemy.hp = Math.max(1, Math.min(enemy.maxHp, enemy.hp * enemy.maxHp / previousMax));
      enemy.damage = Math.round(definition.damage * damageScale);
      enemy.speed = definition.speed * (1 + (this.difficultyLevel - 1) * 0.015);
    }
  }

  setBoss(boss) {
    this.boss = boss;
  }

  clear() {
    for (const enemy of this.enemies) {
      enemy.group.removeFromParent();
      enemy.model.material.dispose();
    }
    for (const projectile of this.projectiles) projectile.mesh.removeFromParent();
    for (const drop of this.drops) drop.mesh.removeFromParent();
    this.enemies.length = 0;
    this.projectiles.length = 0;
    this.drops.length = 0;
    this.nextDropId = 1;
    this.nextId = 1;
  }

  spawnEnemy(type, position, id = null, room = null) {
    const definition = ENCOUNTERS[type];
    if (!definition) return null;
    const hpScale = 1 + (this.difficultyLevel - 1) * 0.12;
    const damageScale = 1 + (this.difficultyLevel - 1) * 0.08;
    const model = createEnemyModel(type, this.nextId * 2.39);
    const { group } = model;
    group.position.copy(position);
    this.scene.add(group);
    const enemy = {
      id: id || `enemy-${this.nextId++}`,
      type,
      room: ROOM_IDS.includes(room) ? room : null,
      name: definition.name,
      hp: Math.round(definition.hp * hpScale),
      maxHp: Math.round(definition.hp * hpScale),
      damage: Math.round(definition.damage * damageScale),
      speed: definition.speed * (1 + (this.difficultyLevel - 1) * 0.015),
      elite: definition.elite === true,
      position: position.clone(),
      group,
      model,
      attackTimer: 1,
      swingTimer: 0,
      velocityY: 0,
      frozen: 0,
      hitTimer: 0,
      dead: false,
    };
    this.nextId = Math.max(this.nextId, Number(String(enemy.id).replace(/\D/g, '')) + 1 || this.nextId);
    this.enemies.push(enemy);
    return enemy;
  }

  spawnDrop(type, position, id = null) {
    if (!dropMaterials[type]) return null;
    const mesh = new THREE.Mesh(type === 'coin' ? dropGeometry : dropCrystalGeometry, dropMaterials[type]);
    mesh.position.copy(position).add(new THREE.Vector3(0, 0.7, 0));
    this.scene.add(mesh);
    const drop = { id: id || `drop-${this.nextDropId++}`, type, position: mesh.position.clone(), velocityY: 2.2, age: 0, mesh };
    this.drops.push(drop);
    return drop;
  }

  spawnEnemyDrops(enemy) {
    if (enemy.type === 'rail_walker') { this.spawnDrop('coin', enemy.position); this.spawnDrop('relic', enemy.position.clone().add(new THREE.Vector3(-0.3, 0, 0.15))); }
    else if (enemy.type === 'gate_warden') { this.spawnDrop('crystal', enemy.position); this.spawnDrop('relic', enemy.position.clone().add(new THREE.Vector3(0.3, 0, 0.15))); }
    else if (enemy.type === 'dock_brute') { this.spawnDrop('coin', enemy.position); this.spawnDrop('crystal', enemy.position.clone().add(new THREE.Vector3(0.35, 0, 0))); this.spawnDrop('relic', enemy.position.clone().add(new THREE.Vector3(-0.3, 0, 0.2))); }
    else if (enemy.type === 'elite_orange') { this.spawnDrop('relic', enemy.position); this.spawnDrop('relic', enemy.position.clone().add(new THREE.Vector3(0.25, 0, 0.2))); this.spawnDrop('coin', enemy.position.clone().add(new THREE.Vector3(0.3, 0, -0.2))); }
  }

  updateDrops(delta, player) {
    for (let index = this.drops.length - 1; index >= 0; index--) {
      const drop = this.drops[index];
      drop.age += delta;
      drop.velocityY = Math.max(-10, drop.velocityY - 14 * delta);
      const nextY = drop.position.y + drop.velocityY * delta;
      if (this.world.canEntityFit(drop.position.x, nextY, drop.position.z, 0.12, 0.24)) drop.position.y = nextY;
      else { drop.position.y = Math.floor(nextY) + 1; drop.velocityY = 0; }
      drop.mesh.position.copy(drop.position);
      drop.mesh.position.y += Math.sin(drop.age * 4) * 0.08;
      drop.mesh.rotation.y += delta * 2.4;
      drop.mesh.rotation.x += delta * 1.1;
      if (drop.position.distanceTo(player.position) < 1.8) {
        this.callbacks.onPickup?.(drop);
        drop.mesh.removeFromParent();
        this.drops.splice(index, 1);
      }
    }
  }

  removeEnemy(enemy) {
    enemy.group.removeFromParent();
    enemy.model.material.dispose();
    const index = this.enemies.indexOf(enemy);
    if (index >= 0) this.enemies.splice(index, 1);
  }

  raycastEnemies(origin, direction, maxDistance) {
    const ray = new THREE.Ray(origin, direction);
    const point = new THREE.Vector3();
    const hits = [];
    const targets = [...this.enemies, ...(this.boss?.entity ? [this.boss.entity] : [])];
    for (const enemy of targets) {
      if (enemy.dead) continue;
      if (enemy.model) {
        const distance = intersectEnemyModel(enemy.model, ray, maxDistance, point);
        if (Number.isFinite(distance)) hits.push({ enemy, distance, point: point.clone() });
        continue;
      }
      const { halfWidth = 0.48, halfDepth = 0.4, height = 2.25 } = enemy.hitbox || {};
      const { x, y, z } = enemy.position;
      const box = new THREE.Box3(
        new THREE.Vector3(x - halfWidth, y, z - halfDepth),
        new THREE.Vector3(x + halfWidth, y + height, z + halfDepth),
      );
      if (!ray.intersectBox(box, point)) continue;
      const distance = origin.distanceTo(point);
      if (distance <= maxDistance) hits.push({ enemy, distance, point: point.clone() });
    }
    return hits.sort((a, b) => a.distance - b.distance);
  }

  visibleHits(origin, direction, maxDistance) {
    const wall = this.world.raycast(origin, direction, maxDistance, false);
    const limit = wall ? wall.distance : maxDistance;
    return this.raycastEnemies(origin, direction, limit).filter((hit) => !wall || hit.distance < wall.distance);
  }

  damageEnemy(enemy, amount, options = {}) {
    if (!enemy || enemy.dead) return { applied: 0, died: false };
    if (this.boss?.entity === enemy) return this.boss.hit(amount);
    const applied = Math.min(enemy.hp, Math.max(0, Math.round(amount)));
    enemy.hp -= applied;
    enemy.hitTimer = 0.18;
    if (options.freeze) enemy.frozen = Math.max(enemy.frozen, 2.5);
    if (enemy.hp <= 0) {
      enemy.dead = true;
      this.spawnEnemyDrops(enemy);
      this.removeEnemy(enemy);
      this.callbacks.onKill?.(enemy);
      return { applied, died: true };
    }
    return { applied, died: false };
  }

  melee(player, camera, run) {
    const weapon = WEAPONS[run.weaponId];
    if (!isWeaponOwned(run, run.weaponId) || weapon.kind !== 'melee' || run.cooldowns.fire > 0 || run.reload) return false;
    const direction = camera.getWorldDirection(new THREE.Vector3());
    const hits = this.visibleHits(camera.position, direction, weapon.range);
    const pierce = this.dashPierce || (run.flags.dashPierce && this.dashTimer > 0) ? 1 : 0;
    const targets = hits.slice(0, 1 + pierce + run.statsMods.pierce);
    const counter = this.counterWindow > 0;
    this.counterWindow = 0;
    this.dashPierce = false;
    run.cooldowns.fire = weapon.cooldown;
    for (const hit of targets) {
      this.damageEnemy(hit.enemy, weapon.damage * run.statsMods.meleeDamage * (hit.enemy.elite ? run.statsMods.bossDamage : 1), { freeze: counter && run.flags.counterFrost });
    }
    this.callbacks.onSound?.('melee');
    return true;
  }

  fire(player, camera, run) {
    const weapon = WEAPONS[run.weaponId];
    if (!isWeaponOwned(run, run.weaponId) || !['gun', 'bow'].includes(weapon.kind) || run.cooldowns.fire > 0 || run.reload) return false;
    if (weapon.kind === 'bow') {
      const direction = camera.getWorldDirection(new THREE.Vector3());
      const mesh = new THREE.Mesh(arrowGeometry, new THREE.MeshBasicMaterial({ color: '#d8c89c' }));
      mesh.position.copy(camera.position).addScaledVector(direction, 0.6);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), direction);
      this.scene.add(mesh);
      this.projectiles.push({ mesh, velocity: direction.multiplyScalar(24), damage: weapon.damage * run.statsMods.rangedDamage, life: 2.5, pierce: run.statsMods.pierce + (run.flags.dashPierce && this.dashTimer > 0 ? 1 : 0) });
      run.cooldowns.fire = weapon.cooldown;
      this.callbacks.onSound?.('bow');
      return true;
    }
    const state = run.weapons[run.weaponId];
    if (!state || state.magazine <= 0) { this.reload(run); return false; }
    state.magazine--;
    const direction = camera.getWorldDirection(new THREE.Vector3());
    const hits = this.visibleHits(camera.position, direction, weapon.range);
    const maxTargets = 1 + (weapon.pierce || 0) + run.statsMods.pierce + (run.flags.dashPierce && this.dashTimer > 0 ? 1 : 0);
    run.cooldowns.fire = weapon.cooldown;
    if (state.magazine === 0) this.reload(run);
    for (const hit of hits.slice(0, maxTargets)) {
      this.damageEnemy(hit.enemy, weapon.damage * run.statsMods.crystalDamage * (hit.enemy.elite ? run.statsMods.bossDamage : 1));
    }
    this.callbacks.onSound?.('gun');
    return true;
  }

  reload(run) {
    const weapon = WEAPONS[run.weaponId];
    if (!isWeaponOwned(run, run.weaponId) || weapon.kind !== 'gun' || run.reload) return false;
    const state = run.weapons[run.weaponId];
    if (!state || state.magazine >= weapon.magazine || run.ammoReserve <= 0) return false;
    run.reload = { weaponId: run.weaponId, remaining: weapon.reload / run.statsMods.reloadSpeed, total: weapon.reload / run.statsMods.reloadSpeed };
    return true;
  }

  offhandAttack(player, camera, run) {
    const weapon = WEAPONS[run.offhand];
    if (!weapon || weapon.kind === 'shield' || run.cooldowns.offhand > 0 || run.reload) return false;
    if (weapon.kind === 'gun' && run.ammoReserve <= 0) return false;
    const direction = camera.getWorldDirection(new THREE.Vector3());
    run.cooldowns.offhand = weapon.kind === 'melee' ? 0.8 : weapon.kind === 'bow' ? 0.9 : 1;
    if (weapon.kind === 'bow') {
      const mesh = new THREE.Mesh(arrowGeometry, new THREE.MeshBasicMaterial({ color: '#d8c89c' }));
      mesh.position.copy(camera.position).addScaledVector(direction, 0.45);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), direction);
      this.scene.add(mesh);
      this.projectiles.push({ mesh, velocity: direction.multiplyScalar(22), damage: weapon.damage * run.statsMods.rangedDamage * 0.75, life: 2.2, pierce: run.statsMods.pierce });
    } else {
      const hits = this.visibleHits(camera.position, direction, weapon.range);
      if (weapon.kind === 'gun') run.ammoReserve--;
      for (const hit of hits) {
        const damage = weapon.kind === 'gun' ? weapon.damage * run.statsMods.crystalDamage : weapon.damage * run.statsMods.meleeDamage;
        this.damageEnemy(hit.enemy, damage * 0.75 * (hit.enemy.elite ? run.statsMods.bossDamage : 1));
      }
    }
    this.callbacks.onSound?.('melee');
    return true;
  }

  useSkill(player, camera, run) {
    if (run.cooldowns.skill > 0) return false;
    const character = CHARACTERS[run.characterId];
    const talentCooldown = character.skill === 'dash' && (run.talents?.mobility || 0) >= 2 ? 0.85 : 1;
    const cooldown = character.cooldown * run.statsMods.cooldown * talentCooldown;
    run.cooldowns.skill = cooldown;
    run.cooldowns.dash = cooldown;
    let skillData;
    if (character.skill === 'guard') {
      run.shield = Math.min(60, run.shield + 35);
      this.counterWindow = 2.2;
      let affected = 0;
      for (const enemy of [...this.enemies]) if (enemy.position.distanceTo(player.position) < 6) {
        enemy.frozen = Math.max(enemy.frozen, 1.8);
        this.damageEnemy(enemy, 14 * run.statsMods.meleeDamage, { freeze: run.flags.counterFrost });
        affected++;
      }
      skillData = { position: player.position.clone(), radius: 6, affected };
    } else if (character.skill === 'dash') {
      this.dashDirection.copy(camera.getWorldDirection(new THREE.Vector3())); this.dashDirection.y = 0; this.dashDirection.normalize();
      this.dashTimer = 0.22;
      skillData = { position: player.position.clone(), direction: this.dashDirection.clone(), distance: 3.3 };
    } else {
      const healing = (38 + run.statsMods.healBonus) * (run.statsMods.healing || 1);
      const before = run.hp;
      run.hp = Math.min(run.maxHp, run.hp + healing);
      if (run.flags.overflowShield && run.hp > before) run.shield = Math.min(60, run.shield + (run.hp - before));
      skillData = { position: player.position.clone(), radius: 3, amount: run.hp - before };
    }
    this.callbacks.onSkill?.(character.skill, skillData);
    this.callbacks.onSound?.('skill');
    return true;
  }

  blockDamage(amount, source, player, camera, run) {
    if (!this.blocking || !source) return amount;
    const toSource = source.clone().sub(player.position); toSource.y = 0; toSource.normalize();
    const forward = camera.getWorldDirection(new THREE.Vector3()); forward.y = 0; forward.normalize();
    if (toSource.dot(forward) < 0.25) return amount;
    this.counterWindow = 1.5;
    return Math.max(0, Math.round(amount * 0.2));
  }

  enemyGroundSupport(x, y, z) {
    return this.world.blocksMovement(Math.floor(x), Math.floor(y - 0.06), Math.floor(z));
  }

  moveEnemy(enemy, direction, delta) {
    const step = enemy.speed * delta;
    const tryPosition = (candidate) => {
      if (this.world.canEntityFit(candidate.x, candidate.y, candidate.z, 0.32, 1.8)) { enemy.position.copy(candidate); return true; }
      if (this.world.canEntityFit(candidate.x, candidate.y + 1, candidate.z, 0.32, 1.8)) { candidate.y += 1; enemy.position.copy(candidate); return true; }
      return false;
    };
    let moving = false;
    if (direction.lengthSq() > 0) {
      const next = enemy.position.clone().addScaledVector(direction, step);
      if (tryPosition(next)) moving = true;
      else {
        const sideX = enemy.position.clone(); sideX.x = next.x;
        const sideZ = enemy.position.clone(); sideZ.z = next.z;
        if (tryPosition(sideX) || tryPosition(sideZ)) moving = true;
      }
    }
    if (enemy.velocityY <= 0 && this.enemyGroundSupport(enemy.position.x, enemy.position.y, enemy.position.z)) {
      enemy.position.y = Math.floor(enemy.position.y - 0.06) + 1;
      enemy.velocityY = 0;
    } else {
      enemy.velocityY = Math.max(-24, enemy.velocityY - 18 * delta);
      const nextY = enemy.position.y + enemy.velocityY * delta;
      if (this.world.canEntityFit(enemy.position.x, nextY, enemy.position.z, 0.32, 1.8)) enemy.position.y = nextY;
      else if (enemy.velocityY < 0) { enemy.position.y = Math.floor(nextY) + 1; enemy.velocityY = 0; }
      else enemy.velocityY = 0;
    }
    return moving;
  }

  update(delta, player, camera, run) {
    run.cooldowns.fire = Math.max(0, run.cooldowns.fire - delta);
    run.cooldowns.offhand = Math.max(0, run.cooldowns.offhand - delta);
    run.cooldowns.skill = Math.max(0, run.cooldowns.skill - delta);
    run.cooldowns.dash = Math.max(0, run.cooldowns.dash - delta);
    this.counterWindow = Math.max(0, this.counterWindow - delta);
    this.dashTimer = Math.max(0, this.dashTimer - delta);
    if (run.reload) {
      run.reload.remaining -= delta;
      if (run.reload.remaining <= 0) {
        const weapon = WEAPONS[run.reload.weaponId || run.weaponId];
        const state = run.weapons[run.reload.weaponId || run.weaponId];
        const needed = weapon.magazine - state.magazine;
        const loaded = Math.min(needed, run.ammoReserve);
        state.magazine += loaded;
        run.ammoReserve -= loaded;
        run.reload = null;
      }
    }
    if (this.dashTimer > 0) {
      const step = delta * 15;
      const { x, y, z } = player.position;
      const nextX = x + this.dashDirection.x * step;
      const nextZ = z + this.dashDirection.z * step;
      if (this.world.canPlayerFit(nextX, y, z)) player.position.x = nextX;
      if (this.world.canPlayerFit(player.position.x, y, nextZ)) player.position.z = nextZ;
    }
    const playerSafe = isSafeZone(player.position.x, player.position.z);
    this.updateDrops(delta, player);
    for (const enemy of [...this.enemies]) {
      enemy.attackTimer = Math.max(0, enemy.attackTimer - delta);
      enemy.frozen = Math.max(0, enemy.frozen - delta);
      enemy.hitTimer = Math.max(0, enemy.hitTimer - delta);
      enemy.swingTimer = Math.max(0, enemy.swingTimer - delta);
      if (enemy.frozen > 0) {
        enemy.attackTimer = Math.max(enemy.attackTimer, ENEMY_WINDUP);
        animateEnemyModel(enemy.model, delta, false, 0, 0, enemy.hitTimer, enemy.frozen);
        continue;
      }
      if (playerSafe) {
        animateEnemyModel(enemy.model, delta, false, 0, 0, enemy.hitTimer, 0);
        enemy.group.position.copy(enemy.position);
        continue;
      }
      const toPlayer = player.position.clone().sub(enemy.position); toPlayer.y = 0;
      const distance = toPlayer.length();
      let moving = false;
      if (distance > 0.01) {
        toPlayer.normalize();
        if (distance > 1.6 && distance < 18) moving = this.moveEnemy(enemy, toPlayer, delta);
        else if (this.enemyGroundSupport(enemy.position.x, enemy.position.y, enemy.position.z)) {
          enemy.position.y = Math.floor(enemy.position.y - 0.06) + 1; enemy.velocityY = 0;
        } else this.moveEnemy(enemy, new THREE.Vector3(), delta);
        enemy.group.rotation.y = Math.atan2(toPlayer.x, toPlayer.z);
      }
      let windup = 0;
      let strike = false;
      if (enemy.attackTimer < ENEMY_WINDUP) {
        const canReach = distance < 1.9 && Math.abs(player.position.y - enemy.position.y) < 1.5 &&
          !segmentRaycast(this.world, enemy.position.clone().add(new THREE.Vector3(0, 1.2, 0)), player.position.clone().add(new THREE.Vector3(0, 1.2, 0)));
        if (!canReach) enemy.attackTimer = ENEMY_WINDUP;
        else if (enemy.attackTimer <= 0) {
          enemy.attackTimer = EASY_MODE ? 1.8 : 1.25;
          enemy.swingTimer = ENEMY_SWING;
          strike = true;
        } else windup = 1 - enemy.attackTimer / ENEMY_WINDUP;
      }
      enemy.group.position.copy(enemy.position);
      animateEnemyModel(enemy.model, delta, moving, windup, enemy.swingTimer / ENEMY_SWING, enemy.hitTimer, 0);
      if (strike) {
        const reduced = this.blockDamage(enemy.damage, enemy.position, player, camera, run);
        this.callbacks.onDamage?.(reduced, enemy.position, enemy.name);
        if (run.status !== 'active') return;
      }
    }
    for (let index = this.projectiles.length - 1; index >= 0; index--) {
      const projectile = this.projectiles[index];
      const from = projectile.mesh.position.clone();
      projectile.velocity.y -= 5 * delta;
      const to = from.clone().addScaledVector(projectile.velocity, delta);
      const wall = segmentRaycast(this.world, from, to);
      const hits = this.raycastEnemies(from, to.clone().sub(from).normalize(), from.distanceTo(to));
      const target = hits[0];
      if (target && (!wall || target.distance < wall.distance)) {
        projectile.mesh.removeFromParent(); this.projectiles.splice(index, 1);
        const visible = wall ? hits.filter((hit) => hit.distance < wall.distance) : hits;
        for (const hit of visible.slice(0, 1 + projectile.pierce)) {
          this.damageEnemy(hit.enemy, projectile.damage * (hit.enemy.elite ? run.statsMods.bossDamage : 1));
        }
        if (run.status !== 'active') return;
        continue;
      }
      if (wall) { projectile.mesh.removeFromParent(); this.projectiles.splice(index, 1); continue; }
      projectile.mesh.position.copy(to);
      projectile.life -= delta;
      if (projectile.life <= 0) { projectile.mesh.removeFromParent(); this.projectiles.splice(index, 1); }
    }
  }

  serialize() {
    return {
      nextId: this.nextId,
      counterWindow: this.counterWindow,
      dashTimer: this.dashTimer,
      dashDirection: this.dashDirection.toArray(),
      dashPierce: this.dashPierce,
      enemies: this.enemies.filter((enemy) => !enemy.dead && enemy.hp > 0)
        .map((enemy) => ({ id: enemy.id, type: enemy.type, room: enemy.room, hp: enemy.hp, position: enemy.position.toArray(), velocityY: enemy.velocityY, frozen: enemy.frozen, attackTimer: enemy.attackTimer })),
      projectiles: this.projectiles.map((projectile) => ({ position: projectile.mesh.position.toArray(), velocity: projectile.velocity.toArray(), damage: projectile.damage, life: projectile.life, pierce: projectile.pierce })),
      drops: this.drops.map((drop) => ({ id: drop.id, type: drop.type, position: drop.position.toArray(), velocityY: drop.velocityY, age: drop.age })),
    };
  }

  restore(data) {
    this.clear();
    this.nextId = Number.isSafeInteger(data?.nextId) && data.nextId > 0 ? data.nextId : 1;
    this.counterWindow = Math.max(0, Math.min(2.2, Number(data?.counterWindow) || 0));
    this.dashTimer = Math.max(0, Math.min(0.22, Number(data?.dashTimer) || 0));
    this.dashDirection.set(0, 0, 0);
    if (Array.isArray(data?.dashDirection) && data.dashDirection.length === 3 && data.dashDirection.every(Number.isFinite)) this.dashDirection.fromArray(data.dashDirection);
    this.dashPierce = data?.dashPierce === true;
    for (const saved of Array.isArray(data?.enemies) ? data.enemies : []) {
      if (!saved || !Array.isArray(saved.position) || saved.position.length !== 3 || !saved.position.every(Number.isFinite) || !ENCOUNTERS[saved.type] || (Number.isFinite(saved.hp) && saved.hp <= 0) || isSafeZone(saved.position[0], saved.position[2])) continue;
      const enemy = this.spawnEnemy(saved.type, new THREE.Vector3(...saved.position), saved.id, restoreEnemyRoom(saved));
      if (enemy) {
        enemy.hp = Math.max(1, Math.min(enemy.maxHp, Number(saved.hp) || enemy.maxHp));
        enemy.velocityY = Number(saved.velocityY) || 0;
        enemy.frozen = Math.max(0, Number(saved.frozen) || 0);
        enemy.attackTimer = Number.isFinite(saved.attackTimer) ? Math.max(0, saved.attackTimer) : enemy.attackTimer;
      }
    }
    for (const saved of Array.isArray(data?.projectiles) ? data.projectiles : []) {
      if (!Array.isArray(saved.position) || !Array.isArray(saved.velocity)) continue;
      const mesh = new THREE.Mesh(arrowGeometry, new THREE.MeshBasicMaterial({ color: '#d8c89c' }));
      mesh.position.fromArray(saved.position);
      const velocity = new THREE.Vector3(...saved.velocity);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), velocity.clone().normalize());
      this.scene.add(mesh);
      this.projectiles.push({ mesh, velocity, damage: Number(saved.damage) || 20, life: Number(saved.life) || 1, pierce: Number(saved.pierce) || 0 });
    }
    for (const saved of Array.isArray(data?.drops) ? data.drops : []) {
      if (!saved || !Array.isArray(saved.position) || saved.position.length !== 3 || !saved.position.every(Number.isFinite) || !dropMaterials[saved.type]) continue;
      const drop = this.spawnDrop(saved.type, new THREE.Vector3(...saved.position), saved.id);
      if (drop) {
        drop.position.fromArray(saved.position);
        drop.mesh.position.copy(drop.position);
        drop.velocityY = Number(saved.velocityY) || 0;
        drop.age = Number(saved.age) || 0;
        this.nextDropId = Math.max(this.nextDropId, Number(String(drop.id).replace(/\D/g, '')) + 1 || this.nextDropId);
      }
    }
  }
}
