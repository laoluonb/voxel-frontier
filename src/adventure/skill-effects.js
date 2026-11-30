import * as THREE from 'three';
import { CHARACTERS } from './config.js';

const ringGeometry = new THREE.RingGeometry(0.92, 1, 64);
const diskGeometry = new THREE.CircleGeometry(1, 48);
const shardGeometry = new THREE.BoxGeometry(0.13, 0.55, 0.13);
const particleGeometry = new THREE.OctahedronGeometry(0.14);
const beamGeometry = new THREE.CylinderGeometry(0.55, 0.82, 3.4, 12, 1, true);
const laneGeometry = new THREE.PlaneGeometry(1, 1);
const arrowGeometry = new THREE.ConeGeometry(0.28, 0.58, 3);
const streakGeometry = new THREE.BoxGeometry(0.035, 0.035, 1.15);

function material(color, opacity = 1, additive = false) {
  return new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
}

function yawFromDirection(direction) {
  return Math.atan2(-direction.x, -direction.z);
}

export class SkillEffects {
  constructor(scene) {
    this.scene = scene;
    this.effects = [];
    this.time = 0;
    this.mode = null;
    this.preview = new THREE.Group();
    this.preview.visible = false;
    scene.add(this.preview);

    this.previewRingMaterial = material('#e7c56f', 0.62);
    this.previewDiskMaterial = material('#e7c56f', 0.085);
    this.previewRingMaterial.depthTest = false;
    this.previewDiskMaterial.depthTest = false;
    this.previewRing = new THREE.Mesh(ringGeometry, this.previewRingMaterial);
    this.previewRing.rotation.x = -Math.PI / 2;
    this.previewRing.renderOrder = 20;
    this.previewDisk = new THREE.Mesh(diskGeometry, this.previewDiskMaterial);
    this.previewDisk.rotation.x = -Math.PI / 2;
    this.previewDisk.position.y = -0.005;
    this.previewDisk.renderOrder = 19;
    this.preview.add(this.previewRing, this.previewDisk);

    this.previewDash = new THREE.Group();
    this.previewLaneMaterial = material('#72c6b2', 0.12, true);
    this.previewArrowMaterial = material('#72c6b2', 0.55, true);
    this.previewLaneMaterial.depthTest = false;
    this.previewArrowMaterial.depthTest = false;
    this.previewLane = new THREE.Mesh(laneGeometry, this.previewLaneMaterial);
    this.previewLane.rotation.x = -Math.PI / 2;
    this.previewLane.renderOrder = 20;
    this.previewArrow = new THREE.Mesh(arrowGeometry, this.previewArrowMaterial);
    this.previewArrow.rotation.x = -Math.PI / 2;
    this.previewArrow.renderOrder = 21;
    this.previewDash.add(this.previewLane, this.previewArrow);
    this.preview.add(this.previewDash);
  }

  setMode(mode, color) {
    if (this.mode === mode) return;
    this.mode = mode;
    this.previewRingMaterial.color.set(color);
    this.previewDiskMaterial.color.set(color);
    this.previewLaneMaterial.color.set(color);
    this.previewArrowMaterial.color.set(color);
  }

  hidePreview() {
    this.preview.visible = false;
  }

  updatePreview(player, characterId, ready, camera, paused) {
    const character = CHARACTERS[characterId];
    if (!player || !character || !ready || paused) { this.hidePreview(); return; }
    const mode = character.skill;
    this.setMode(mode, character.color);
    this.preview.visible = true;
    this.preview.position.set(player.position.x, player.position.y + 0.045, player.position.z);
    this.previewRing.visible = mode !== 'dash';
    this.previewDisk.visible = mode !== 'dash';
    this.previewDash.visible = mode === 'dash';
    const pulse = 0.56 + Math.sin(this.time * 3.2) * 0.1;
    this.previewRingMaterial.opacity = pulse;
    this.previewDiskMaterial.opacity = 0.07 + Math.sin(this.time * 3.2) * 0.018;
    if (mode === 'guard') {
      this.previewRing.scale.setScalar(6);
      this.previewDisk.scale.setScalar(6);
    } else if (mode === 'heal') {
      this.previewRing.scale.setScalar(3);
      this.previewDisk.scale.setScalar(3);
    } else {
      const direction = camera.getWorldDirection(new THREE.Vector3());
      direction.y = 0;
      if (direction.lengthSq() < 0.001) direction.set(0, 0, -1);
      direction.normalize();
      const distance = 3.3;
      this.previewDash.rotation.y = yawFromDirection(direction);
      this.previewLane.scale.set(1.15, distance, 1);
      this.previewLane.position.set(0, 0, -distance / 2);
      this.previewArrow.position.set(0, 0.01, -distance);
    }
  }

  trigger(type, data) {
    if (type === 'guard') this.triggerGuard(data);
    else if (type === 'dash') this.triggerDash(data);
    else if (type === 'heal') this.triggerHeal(data);
  }

  triggerGuard({ position, radius = 6 }) {
    const group = new THREE.Group();
    group.position.copy(position);
    group.position.y += 0.06;
    const ringMat = material('#e7c56f', 0.85, true);
    const diskMat = material('#e7c56f', 0.16);
    const shardMat = material('#f0d58b', 0.9, true);
    const ring = new THREE.Mesh(ringGeometry, ringMat);
    ring.rotation.x = -Math.PI / 2;
    const disk = new THREE.Mesh(diskGeometry, diskMat);
    disk.rotation.x = -Math.PI / 2;
    disk.position.y = -0.01;
    group.add(ring, disk);
    const shards = [];
    for (let index = 0; index < 14; index++) {
      const shard = new THREE.Mesh(shardGeometry, shardMat);
      shard.userData.angle = index / 14 * Math.PI * 2;
      shard.userData.height = 0.65 + (index % 4) * 0.22;
      shard.rotation.set(index * 0.31, index * 0.73, index * 0.17);
      group.add(shard);
      shards.push(shard);
    }
    this.scene.add(group);
    this.effects.push({ type: 'guard', group, materials: [ringMat, diskMat, shardMat], age: 0, duration: 1.05, radius, ring, disk, shards });
  }

  triggerDash({ position, direction, distance = 3.3 }) {
    const group = new THREE.Group();
    group.position.copy(position);
    group.position.y += 0.12;
    group.rotation.y = yawFromDirection(direction);
    const streakMat = material('#72c6b2', 0.8, true);
    const ringMat = material('#72c6b2', 0.65, true);
    const ring = new THREE.Mesh(ringGeometry, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.scale.setScalar(0.8);
    group.add(ring);
    const streaks = [];
    for (let index = 0; index < 7; index++) {
      const streak = new THREE.Mesh(streakGeometry, streakMat);
      streak.position.set((index % 3 - 1) * 0.22, 0.1 + (index % 2) * 0.28, -index * 0.38);
      streak.scale.z = 0.7 + (index % 3) * 0.35;
      group.add(streak);
      streaks.push(streak);
    }
    this.scene.add(group);
    this.effects.push({ type: 'dash', group, materials: [streakMat, ringMat], age: 0, duration: 0.5, direction: direction.clone(), distance, ring, streaks });
  }

  triggerHeal({ position, radius = 3, amount = 0 }) {
    const group = new THREE.Group();
    group.position.copy(position);
    const ringMat = material('#83d6bd', 0.85, true);
    const diskMat = material('#83d6bd', 0.14);
    const beamMat = material('#83d6bd', 0.28, true);
    const particleMat = material('#b8f3d9', 0.95, true);
    const ring = new THREE.Mesh(ringGeometry, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.05;
    const disk = new THREE.Mesh(diskGeometry, diskMat);
    disk.rotation.x = -Math.PI / 2;
    disk.position.y = 0.04;
    const beam = new THREE.Mesh(beamGeometry, beamMat);
    beam.position.y = 1.7;
    group.add(ring, disk, beam);
    const particles = [];
    for (let index = 0; index < 10; index++) {
      const particle = new THREE.Mesh(particleGeometry, particleMat);
      particle.userData.angle = index / 10 * Math.PI * 2;
      particle.userData.offset = (index % 5) * 0.28;
      group.add(particle);
      particles.push(particle);
    }
    this.scene.add(group);
    this.effects.push({ type: 'heal', group, materials: [ringMat, diskMat, beamMat, particleMat], age: 0, duration: 1.25 + Math.min(0.25, amount / 200), radius, ring, disk, beam, particles });
  }

  updateEffect(effect, delta) {
    effect.age += delta;
    const progress = Math.min(1, effect.age / effect.duration);
    if (effect.type === 'guard') {
      const scale = effect.radius * (0.12 + (1 - (1 - progress) ** 3) * 0.88);
      effect.ring.scale.setScalar(scale);
      effect.disk.scale.setScalar(scale);
      effect.materials[0].opacity = (1 - progress) * 0.85;
      effect.materials[1].opacity = (1 - progress) * 0.16;
      effect.materials[2].opacity = 1 - progress;
      for (const shard of effect.shards) {
        const distance = effect.radius * (0.2 + progress * 0.8);
        shard.position.set(Math.cos(shard.userData.angle) * distance, Math.sin(progress * Math.PI) * shard.userData.height, Math.sin(shard.userData.angle) * distance);
        shard.scale.y = 1 - progress * 0.65;
      }
    } else if (effect.type === 'dash') {
      effect.group.position.addScaledVector(effect.direction, effect.distance * delta / effect.duration);
      effect.materials[0].opacity = (1 - progress) * 0.8;
      effect.materials[1].opacity = (1 - progress) * 0.65;
      effect.ring.scale.setScalar(0.8 + progress * 1.8);
      for (const [index, streak] of effect.streaks.entries()) streak.scale.x = 1 + progress * (1 + index * 0.08);
    } else {
      const scale = effect.radius * (0.25 + progress * 0.75);
      effect.ring.scale.setScalar(scale);
      effect.disk.scale.setScalar(scale);
      effect.beam.scale.y = 0.35 + Math.sin(progress * Math.PI) * 0.65;
      effect.materials[0].opacity = (1 - progress) * 0.85;
      effect.materials[1].opacity = (1 - progress) * 0.14;
      effect.materials[2].opacity = (1 - progress) * 0.28;
      effect.materials[3].opacity = 1 - progress;
      for (const particle of effect.particles) {
        const angle = particle.userData.angle + progress * Math.PI * 1.4;
        const radius = effect.radius * (0.25 + progress * 0.65);
        particle.position.set(Math.cos(angle) * radius, 0.3 + particle.userData.offset + progress * 2.2, Math.sin(angle) * radius);
        particle.rotation.y += delta * 4;
        particle.scale.setScalar(0.8 + Math.sin(progress * Math.PI) * 0.5);
      }
    }
    return progress >= 1;
  }

  update(delta, player, characterId, ready, camera, paused = false) {
    if (!paused) this.time += delta;
    for (let index = this.effects.length - 1; index >= 0; index--) {
      const effect = this.effects[index];
      if (!paused && this.updateEffect(effect, delta)) {
        effect.group.removeFromParent();
        for (const effectMaterial of effect.materials) effectMaterial.dispose();
        this.effects.splice(index, 1);
      }
    }
    this.updatePreview(player, characterId, ready, camera, paused);
  }

  clear() {
    for (const effect of this.effects) {
      effect.group.removeFromParent();
      for (const effectMaterial of effect.materials) effectMaterial.dispose();
    }
    this.effects.length = 0;
    this.hidePreview();
  }
}
