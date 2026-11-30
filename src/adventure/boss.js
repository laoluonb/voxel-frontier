import * as THREE from 'three';
import { BLOCK } from './voxel.js';
import { EASY_MODE } from './config.js';

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const BOSS_PROFILES = {
  hanako: {
    name: '华子橙', maxHp: 115, spawnZ: 125, twoPhases: false,
    hitbox: { halfWidth: 0.62, halfDepth: 0.43, height: 2.65 },
    sweepRadius: 3.5, chargeWidth: 1.45, chargeDistance: 6,
    sweepTime: [2.3, 1.85], chargeTime: [2.45, 2], recovery: [1.9, 1.5],
    sweepDamage: [8, 11], chargeDamage: [10, 14],
  },
  colossus: {
    name: '矿脉巨像', maxHp: 310, spawnZ: 129, twoPhases: true,
    hitbox: { halfWidth: 1.18, halfDepth: 0.72, height: 3.45 },
    sweepRadius: 4.55, chargeWidth: 1.85, chargeDistance: 9,
    sweepTime: [1.6, 1.1], chargeTime: [1.75, 1.25], recovery: [1.2, 0.9],
    sweepDamage: [16, 23], chargeDamage: [18, 26],
    fissureTime: [1.9, 1.45], fissureDamage: [24, 32], railTime: [2.05, 1.5], railDamage: [22, 30],
  },
};
const balance = (values) => values[EASY_MODE ? 0 : 1];
const FISSURE_HALF_WIDTH = 10.5;
const FISSURE_HALF_DEPTH = 1.5;
const ARENA_BOUNDS = { minX: -11.5, maxX: 11.5, minY: 58.5, maxY: 64, minZ: 113, maxZ: 133 };

function makeBossMesh(kind) {
  if (kind === 'colossus') {
    const group = new THREE.Group();
    const stone = new THREE.MeshLambertMaterial({ color: '#647477' });
    const armor = new THREE.MeshLambertMaterial({ color: '#353e47' });
    const crystal = new THREE.MeshLambertMaterial({ color: '#66e3dc', emissive: '#22847e' });
    const part = (size, position, material) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
      mesh.position.set(...position);
      mesh.castShadow = true;
      group.add(mesh);
      return mesh;
    };
    part([1.55, 1.35, 0.92], [0, 1.9, 0], stone);
    part([0.83, 0.64, 0.68], [0, 2.89, 0], armor);
    part([0.48, 0.13, 0.08], [0, 2.92, 0.36], crystal);
    part([0.47, 0.47, 0.22], [0, 1.96, 0.49], crystal).rotation.z = Math.PI / 4;
    for (const side of [-1, 1]) {
      part([0.64, 0.72, 1.03], [side * 0.44, 0.36, 0.18], armor);
      part([0.51, 0.74, 0.59], [side * 0.42, 0.98, 0], stone);
      part([0.72, 0.43, 0.87], [side * 0.97, 2.34, 0], armor);
      part([0.51, 0.97, 0.64], [side * 1.08, 1.63, 0], stone);
      part([0.19, 0.53, 0.19], [side * 0.98, 2.71, -0.08], crystal).rotation.z = side * -0.25;
    }
    return group;
  }
  const group = new THREE.Group();
  const orange = new THREE.MeshLambertMaterial({ color: '#e8873f', emissive: '#4b1d08' });
  const dark = new THREE.MeshLambertMaterial({ color: '#5a3530' });
  const crystal = new THREE.MeshLambertMaterial({ color: '#ffd36a', emissive: '#b45b13' });
  const torso = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.35, 0.62), orange); torso.position.y = 1.25; torso.castShadow = true;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.72, 0.68), orange); head.position.y = 2.28; head.castShadow = true;
  const flower = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.18, 0.3), crystal); flower.position.set(0, 2.5, -0.42); flower.rotation.z = 0.18;
  for (const x of [-0.34, 0.34]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.72, 0.32), dark); leg.position.set(x, 0.36, 0); group.add(leg);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.15, 0.3), orange); arm.position.set(x * 1.65, 1.25, 0); group.add(arm);
  }
  group.add(torso, head, flower);
  return group;
}

export class BossController {
  constructor(scene, world, callbacks = {}) {
    this.scene = scene;
    this.world = world;
    this.callbacks = callbacks;
    this.group = null;
    this.entity = null;
    this.kind = 'hanako';
    this.telegraph = null;
    this.blockedLanes = [];
    this.blockedCells = [];
    this.state = 'dormant';
    this.timer = 0;
    this.attackIndex = 0;
    this.activeLane = 0;
    this.target = new THREE.Vector3();
    this.chargeStart = new THREE.Vector3();
    this.chargeEnd = new THREE.Vector3();
    this.railHit = false;
  }

  clear() {
    this.clearTelegraph();
    this.clearLanes();
    if (this.group) {
      const materials = new Set();
      this.group.traverse((part) => {
        if (part.geometry) part.geometry.dispose();
        if (part.material) materials.add(part.material);
      });
      for (const material of materials) material.dispose();
      this.group.removeFromParent();
    }
    this.group = null;
    this.entity = null;
    this.state = 'dormant';
  }

  get profile() {
    return BOSS_PROFILES[this.kind];
  }

  spawn(variation = 'shift_lanes', kind = 'hanako', announce = true, level = 1) {
    if (this.group && !this.entity?.dead) return false;
    if (this.group) this.clear();
    this.kind = kind === 'colossus' ? 'colossus' : 'hanako';
    this.level = Math.max(1, Math.floor(Number(level) || 1));
    this.damageScale = 1 + (this.level - 1) * 0.08;
    const { name, maxHp, spawnZ, hitbox } = this.profile;
    const scaledMaxHp = Math.round(maxHp * (1 + (this.level - 1) * 0.12));
    this.variation = variation;
    this.group = makeBossMesh(this.kind);
    this.group.position.set(0, 59, spawnZ);
    this.scene.add(this.group);
    this.entity = {
      id: `boss-${this.kind}`, kind: this.kind, name, hp: scaledMaxHp, maxHp: scaledMaxHp, hitbox, elite: true, dead: false,
      position: this.group.position, group: this.group,
    };
    this.state = 'idle';
    this.timer = this.kind === 'hanako' ? 2.2 : 1.55;
    this.attackIndex = 0;
    this.phase = 1;
    this.activeLane = 0;
    this.railHit = false;
    this.target.copy(this.group.position);
    this.chargeStart.copy(this.group.position);
    this.chargeEnd.copy(this.group.position);
    if (announce) this.callbacks.toast?.(this.kind === 'hanako' ? '华子橙现身' : '矿脉巨像苏醒');
    return true;
  }

  playerInArena(player = this.callbacks.player) {
    return Boolean(player && player.position.x >= ARENA_BOUNDS.minX && player.position.x <= ARENA_BOUNDS.maxX
      && player.position.y >= ARENA_BOUNDS.minY && player.position.y <= ARENA_BOUNDS.maxY
      && player.position.z >= ARENA_BOUNDS.minZ && player.position.z <= ARENA_BOUNDS.maxZ);
  }

  hit(amount) {
    if (!this.entity || this.entity.dead || this.state === 'transition' || !Number.isFinite(amount) || !this.playerInArena()) return { applied: 0, died: false };
    const applied = Math.min(this.entity.hp, Math.max(0, Math.round(amount)));
    this.entity.hp -= applied;
    if (this.entity.hp <= 0) {
      this.entity.dead = true;
      this.state = 'defeated';
      this.clearTelegraph();
      this.clearLanes();
      this.group.visible = false;
      this.callbacks.onVictory?.(this.kind);
      return { applied, died: true };
    }
    if (this.profile.twoPhases && this.entity.hp <= this.entity.maxHp / 2 && this.phase === 1) {
      this.phase = 2;
      this.state = 'transition';
      this.timer = 2.2;
      this.clearTelegraph();
      this.clearLanes();
      this.callbacks.toast?.('矿脉巨像：第二阶段 · 铁轨开始震动');
    }
    return { applied, died: false };
  }

  showTelegraph(position, size, color = '#ff9b45', rotationY = 0) {
    this.clearTelegraph();
    const geometry = new THREE.BoxGeometry(size.x, 0.08, size.z);
    const material = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.38, depthWrite: false });
    this.telegraph = new THREE.Mesh(geometry, material);
    this.telegraph.position.copy(position);
    this.telegraph.rotation.y = rotationY;
    this.scene.add(this.telegraph);
  }

  clearTelegraph() {
    if (!this.telegraph) return;
    this.telegraph.geometry.dispose();
    this.telegraph.material.dispose();
    this.telegraph.removeFromParent();
    this.telegraph = null;
  }

  setLanes(activeLane) {
    this.clearLanes();
    this.activeLane = activeLane;
    const chunks = new Set();
    for (const lane of [-6, 0, 6]) {
      if (lane === activeLane) continue;
      this.blockedLanes.push(lane);
      for (let z = 114; z <= 132; z++) {
        if (this.world.getBlock(lane, 59, z) !== BLOCK.RAIL) continue;
        this.world.setRawBlock(lane, 59, z, BLOCK.FENCE);
        this.blockedCells.push([lane, z]);
        chunks.add(this.world.chunkKey(...this.world.chunkCoords(lane, z)));
      }
    }
    for (const key of chunks) { const [cx, cz] = key.split(',').map(Number); this.world.rebuildChunk(cx, cz); }
  }

  clearLanes() {
    const chunks = new Set();
    for (const [lane, z] of this.blockedCells) {
      if (this.world.getBlock(lane, 59, z) !== BLOCK.FENCE) continue;
      this.world.setRawBlock(lane, 59, z, BLOCK.RAIL);
      chunks.add(this.world.chunkKey(...this.world.chunkCoords(lane, z)));
    }
    for (const key of chunks) { const [cx, cz] = key.split(',').map(Number); this.world.rebuildChunk(cx, cz); }
    this.blockedLanes = [];
    this.blockedCells = [];
  }

  strike(amount, source, attack, blockable) {
    this.callbacks.onDamage?.(Math.round(amount * this.damageScale), source, `${this.profile.name}${attack}`, { blockable, bossKind: this.kind });
  }

  damageSweep(player) {
    const horizontal = player.position.clone().sub(this.group.position); horizontal.y = 0;
    if (horizontal.length() <= this.profile.sweepRadius && Math.abs(player.position.y - this.group.position.y) < 2) {
      this.strike(balance(this.profile.sweepDamage), this.group.position, '横扫', true);
    }
  }

  damageCharge(player) {
    const segment = this.chargeEnd.clone().sub(this.chargeStart); segment.y = 0;
    const lengthSq = segment.lengthSq();
    const t = lengthSq ? clamp(player.position.clone().sub(this.chargeStart).dot(segment) / lengthSq, 0, 1) : 0;
    const nearest = this.chargeStart.clone().addScaledVector(segment, t);
    if (Math.hypot(player.position.x - nearest.x, player.position.z - nearest.z) <= this.profile.chargeWidth && Math.abs(player.position.y - nearest.y) < 1.8) {
      this.strike(balance(this.profile.chargeDamage), this.chargeStart, '冲撞', true);
    }
  }

  showAttackTelegraph() {
    const position = this.group.position;
    if (this.state === 'rail-telegraph') {
      this.showTelegraph(new THREE.Vector3(this.activeLane, 59.09, 123), new THREE.Vector3(3.2, 0.06, 20), '#ffb14d');
    } else if (this.state === 'sweep-telegraph') {
      const radius = this.profile.sweepRadius;
      this.clearTelegraph();
      const geometry = new THREE.CircleGeometry(radius, 24);
      const material = new THREE.MeshBasicMaterial({ color: '#ffb14d', transparent: true, opacity: 0.42, depthWrite: false });
      this.telegraph = new THREE.Mesh(geometry, material);
      this.telegraph.rotation.x = -Math.PI / 2;
      this.telegraph.position.set(position.x, 59.09, position.z);
      this.scene.add(this.telegraph);
    } else if (this.state === 'charge-telegraph') {
      const direction = this.chargeEnd.clone().sub(this.chargeStart);
      const midpoint = this.chargeStart.clone().add(this.chargeEnd).multiplyScalar(0.5).setY(59.09);
      this.showTelegraph(midpoint, new THREE.Vector3(this.profile.chargeWidth * 2, 0.06, Math.max(0.1, direction.length())), '#ff795c', Math.atan2(direction.x, direction.z));
    } else if (this.state === 'fissure-telegraph') {
      this.showTelegraph(new THREE.Vector3(0, 59.09, this.target.z), new THREE.Vector3(FISSURE_HALF_WIDTH * 2, 0.06, FISSURE_HALF_DEPTH * 2), '#46ece1');
    }
  }

  update(delta, player) {
    if (!this.group || this.state === 'dormant' || this.state === 'defeated') return;
    this.callbacks.player = player;
    if (!this.playerInArena(player)) return;
    const profile = this.profile;
    this.timer -= delta;
    if (this.state === 'transition') {
      this.group.rotation.y += delta * 4;
      if (this.timer <= 0) { this.state = 'idle'; this.timer = 0.8; }
      return;
    }
    if (this.state === 'idle') {
      this.group.rotation.y = Math.atan2(player.position.x - this.group.position.x, player.position.z - this.group.position.z);
      if (this.timer <= 0) {
        this.attackIndex++;
        const railAttack = profile.twoPhases && this.phase === 2 && this.attackIndex % 4 === 0;
        const fissureAttack = profile.twoPhases && this.attackIndex % 4 === 3;
        if (railAttack) {
          this.state = 'rail-telegraph';
          const laneIndex = this.variation === 'shift_lanes' ? (Math.floor(this.attackIndex / 4) + 1) % 3 : 1;
          this.activeLane = [-6, 0, 6][laneIndex];
          this.railHit = false;
          this.setLanes(this.activeLane);
          this.timer = balance(profile.railTime);
          this.callbacks.toast?.(`矿脉巨像 · ${this.activeLane < 0 ? '左' : this.activeLane > 0 ? '右' : '中'}轨冲车`);
        } else if (fissureAttack) {
          this.state = 'fissure-telegraph';
          this.target.set(0, 59, clamp(player.position.z, 115, 130));
          this.timer = balance(profile.fissureTime);
          this.callbacks.toast?.('矿脉巨像 · 地裂');
        } else if (this.attackIndex % 2 === 0) {
          this.state = 'charge-telegraph';
          this.target.copy(player.position);
          const direction = this.target.clone().sub(this.group.position); direction.y = 0; direction.normalize();
          this.chargeStart.copy(this.group.position);
          this.chargeEnd.copy(this.chargeStart).addScaledVector(direction, profile.chargeDistance);
          this.chargeEnd.x = clamp(this.chargeEnd.x, -10, 10); this.chargeEnd.z = clamp(this.chargeEnd.z, 114, 132);
          this.timer = balance(profile.chargeTime);
          this.callbacks.toast?.(`${profile.name} · 冲撞`);
        } else {
          this.state = 'sweep-telegraph';
          this.timer = balance(profile.sweepTime);
          this.callbacks.toast?.(`${profile.name} · 横扫`);
        }
        this.showAttackTelegraph();
      }
      return;
    }
    if (this.state === 'charge-telegraph') {
      if (this.timer <= 0) {
        this.group.position.copy(this.chargeEnd);
        this.clearTelegraph();
        this.state = 'idle'; this.timer = balance(profile.recovery);
        this.damageCharge(player);
      }
      return;
    }
    if (this.state === 'sweep-telegraph') {
      if (this.timer <= 0) {
        this.clearTelegraph();
        this.state = 'idle'; this.timer = balance(profile.recovery);
        this.damageSweep(player);
      }
      return;
    }
    if (this.state === 'fissure-telegraph') {
      if (this.timer <= 0) {
        this.clearTelegraph();
        this.state = 'idle'; this.timer = balance(profile.recovery);
        if (Math.abs(player.position.x) <= FISSURE_HALF_WIDTH && Math.abs(player.position.z - this.target.z) <= FISSURE_HALF_DEPTH && Math.abs(player.position.y - 59) < 1.8) {
          this.strike(balance(profile.fissureDamage), this.target, '地裂', false);
        }
      }
      return;
    }
    if (this.state === 'rail-telegraph') {
      if (this.timer <= 0) {
        this.group.position.set(this.activeLane, 59, 132);
        this.state = 'rail-charge';
        this.timer = 1.1;
        this.clearTelegraph();
      }
      return;
    }
    if (this.state === 'rail-charge') {
      this.group.position.z -= delta * 20;
      const laneDistance = Math.abs(player.position.x - this.group.position.x);
      if (!this.railHit && laneDistance < 1.6 && Math.abs(player.position.z - this.group.position.z) < 2 && Math.abs(player.position.y - this.group.position.y) < 1.8) {
        this.railHit = true;
        this.strike(balance(profile.railDamage), this.group.position, '铁轨冲车', false);
      }
      if (!this.group) return;
      if (this.group.position.z < 113 || this.timer <= 0) {
        this.group.position.z = Math.max(114, this.group.position.z);
        this.clearLanes();
        this.state = 'idle'; this.timer = balance(profile.recovery);
      }
    }
  }

  serialize() {
    return {
      spawned: Boolean(this.group), kind: this.kind, hp: this.entity?.hp ?? this.profile.maxHp, maxHp: this.entity?.maxHp ?? this.profile.maxHp, level: this.level || 1, phase: this.phase || 1,
      state: this.state, timer: this.timer, attackIndex: this.attackIndex,
      activeLane: this.activeLane, variation: this.variation,
      position: this.group ? this.group.position.toArray() : [0, 59, this.profile.spawnZ],
      blockedLanes: [...this.blockedLanes],
      target: this.target.toArray(), chargeStart: this.chargeStart.toArray(), chargeEnd: this.chargeEnd.toArray(), railHit: this.railHit,
    };
  }

  restore(data) {
    this.clear();
    if (!data?.spawned) return;
    this.spawn(data.variation || 'shift_lanes', data.kind, false, data.level || 1);
    const hp = Number.isFinite(data.hp) ? data.hp : NaN;
    this.entity.dead = data.state === 'defeated' || hp === 0;
    this.entity.hp = this.entity.dead ? 0 : Number.isFinite(hp)
      ? clamp(Math.ceil(!data.kind ? hp * this.entity.maxHp / 220 : hp), 1, this.entity.maxHp)
      : this.entity.maxHp;
    this.phase = this.profile.twoPhases && data.phase === 2 ? 2 : 1;
    if (this.entity.dead) {
      this.state = 'defeated';
      this.group.visible = false;
      return;
    }
    const states = ['idle', 'charge-telegraph', 'sweep-telegraph'];
    if (this.profile.twoPhases) states.push('transition', 'rail-telegraph', 'rail-charge', 'fissure-telegraph');
    this.state = states.includes(data.state) ? data.state : 'idle';
    this.timer = Math.max(0, Number(data.timer) || 0);
    this.attackIndex = Math.max(0, Number(data.attackIndex) || 0);
    this.activeLane = [-6, 0, 6].includes(data.activeLane) ? data.activeLane : 0;
    const validPoint = (value) => Array.isArray(value) && value.length === 3 && value.every(Number.isFinite);
    if (validPoint(data.position)) this.group.position.fromArray(data.position);
    if (validPoint(data.target)) this.target.fromArray(data.target);
    if (validPoint(data.chargeStart)) this.chargeStart.fromArray(data.chargeStart);
    if (validPoint(data.chargeEnd)) this.chargeEnd.fromArray(data.chargeEnd);
    this.railHit = data.railHit === true;
    if (this.state === 'rail-telegraph' || this.state === 'rail-charge') this.setLanes(this.activeLane);
    this.showAttackTelegraph();
  }
}
