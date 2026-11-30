import * as THREE from 'three';

const steel = new THREE.MeshLambertMaterial({ color: '#d7e1e4', emissive: '#263237' });
const darkSteel = new THREE.MeshLambertMaterial({ color: '#56636a' });
const wood = new THREE.MeshLambertMaterial({ color: '#9b6a3e' });
const leather = new THREE.MeshLambertMaterial({ color: '#5e4030' });
const crystal = new THREE.MeshLambertMaterial({ color: '#79e4dc', emissive: '#2baaa5' });
const violet = new THREE.MeshLambertMaterial({ color: '#b392f0', emissive: '#60459a' });
const gold = new THREE.MeshLambertMaterial({ color: '#e7bc62', emissive: '#5b3b12' });
const stringMaterial = new THREE.LineBasicMaterial({ color: '#e8ddbd' });

function part(group, size, position, material, rotation = [0, 0, 0]) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.position.set(...position);
  mesh.rotation.set(...rotation);
  group.add(mesh);
  return mesh;
}

function buildSword() {
  const group = new THREE.Group();
  part(group, [0.09, 0.62, 0.055], [0, 0.28, 0], steel);
  part(group, [0.28, 0.07, 0.09], [0, -0.04, 0], gold);
  part(group, [0.075, 0.25, 0.075], [0, -0.19, 0], leather);
  part(group, [0.13, 0.08, 0.13], [0, -0.33, 0], gold);
  group.rotation.set(-0.35, 0, -0.28);
  return group;
}

function buildBow() {
  const group = new THREE.Group();
  part(group, [0.055, 0.34, 0.06], [-0.1, 0.18, 0], wood, [0, 0, -0.38]);
  part(group, [0.055, 0.34, 0.06], [0.1, 0.18, 0], wood, [0, 0, 0.38]);
  part(group, [0.055, 0.22, 0.06], [-0.16, -0.12, 0], wood, [0, 0, 0.5]);
  part(group, [0.055, 0.22, 0.06], [0.16, -0.12, 0], wood, [0, 0, -0.5]);
  const stringGeometry = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0.39, 0.035),
    new THREE.Vector3(0, 0.03, 0.035),
    new THREE.Vector3(0, -0.33, 0.035),
  ]);
  const string = new THREE.Line(stringGeometry, stringMaterial);
  group.add(string);
  const arrow = new THREE.Group();
  part(arrow, [0.025, 0.025, 0.74], [0, 0, -0.34], wood);
  part(arrow, [0.07, 0.07, 0.1], [0, 0, -0.75], steel);
  arrow.position.set(0, 0.03, 0);
  group.add(arrow);
  group.userData.string = string;
  group.userData.arrow = arrow;
  group.rotation.set(0.08, -0.12, 0.08);
  return group;
}

function buildPistol(rifle = false) {
  const group = new THREE.Group();
  const length = rifle ? 0.72 : 0.42;
  part(group, [rifle ? 0.14 : 0.12, rifle ? 0.16 : 0.13, length], [0, 0.08, -length / 2], darkSteel);
  part(group, [0.1, 0.24, 0.13], [0, -0.1, 0.02], leather, [-0.18, 0, 0]);
  part(group, [0.13, 0.08, 0.18], [0, 0.17, -0.1], rifle ? violet : crystal);
  const magazine = part(group, [rifle ? 0.1 : 0.07, 0.2, 0.1], [0, -0.2, -0.02], darkSteel, [-0.12, 0, 0]);
  if (rifle) {
    part(group, [0.16, 0.2, 0.3], [0, -0.03, 0.32], wood);
    part(group, [0.06, 0.08, 0.24], [0, 0.2, -0.34], violet);
  } else {
    part(group, [0.04, 0.06, 0.12], [0, 0.17, -0.26], steel);
  }
  group.userData.magazine = magazine;
  group.userData.magazineY = magazine.position.y;
  group.rotation.set(-0.08, 0, 0);
  return group;
}

function buildShield() {
  const group = new THREE.Group();
  part(group, [0.5, 0.7, 0.09], [0, 0, 0], darkSteel);
  part(group, [0.38, 0.58, 0.04], [0, 0, 0.07], steel);
  part(group, [0.12, 0.12, 0.05], [0, 0, 0.1], gold);
  group.rotation.set(0.05, 0.35, -0.1);
  return group;
}

export class WeaponView {
  constructor(camera) {
    this.camera = camera;
    this.root = new THREE.Group();
    this.root.position.set(0.4, -0.34, -0.68);
    this.camera.add(this.root);
    this.models = {
      iron_sword: buildSword(),
      bow: buildBow(),
      crystal_pistol: buildPistol(false),
      crystal_rifle: buildPistol(true),
    };
    for (const model of Object.values(this.models)) {
      model.visible = false;
      model.userData.baseRotation = model.rotation.clone();
      this.root.add(model);
    }
    this.shield = buildShield();
    this.shield.position.set(-0.48, -0.38, -0.62);
    this.shield.visible = false;
    this.camera.add(this.shield);
    this.offhand = new THREE.Group();
    this.offhand.position.set(-0.42, -0.32, -0.66);
    this.camera.add(this.offhand);
    this.offhandId = null;
    this.offhandModel = null;
    this.offhandBaseRotation = new THREE.Euler();
    this.offhandTimer = 0;
    this.blocking = false;
    this.current = 'iron_sword';
    this.action = null;
    this.nockTimer = 0;
    this.nockDuration = 0;
    this.time = 0;
    this.setWeapon('iron_sword');
  }

  setCharacter(characterId) {
    this.characterId = characterId;
  }

  setOffhand(weaponId) {
    this.offhandId = weaponId || null;
    this.offhand.clear();
    this.offhandModel = null;
    this.shield.visible = weaponId === 'shield';
    if (!weaponId || weaponId === 'shield' || !this.models[weaponId]) return;
    const model = this.models[weaponId].clone(true);
    model.visible = true;
    model.scale.setScalar(0.72);
    model.rotation.set(-0.2, 0.2, 0.35);
    this.offhandBaseRotation.copy(model.rotation);
    this.offhand.add(model);
    this.offhandModel = model;
  }

  setBlocking(value) {
    this.blocking = Boolean(value) && this.offhandId === 'shield';
  }

  offhandAttack() {
    if (!this.offhandId || this.offhandId === 'shield') return;
    this.offhandTimer = 0.32;
  }

  setWeapon(weaponId) {
    if (!this.models[weaponId]) return;
    this.current = weaponId;
    this.action = null;
    this.nockTimer = 0;
    this.nockDuration = 0;
    for (const [id, model] of Object.entries(this.models)) {
      model.visible = id === weaponId;
      model.rotation.copy(model.userData.baseRotation);
    }
    this.resetBow();
  }

  attack(weaponId = this.current) {
    if (weaponId !== this.current) this.setWeapon(weaponId);
    this.action = {
      type: weaponId === 'iron_sword' ? 'stab' : weaponId === 'bow' ? 'bow_release' : 'gun',
      duration: weaponId === 'iron_sword' ? 0.38 : weaponId === 'bow' ? 0.2 : 0.18,
      elapsed: 0,
    };
  }

  startDraw(duration = 0.32) {
    if (this.current !== 'bow') return;
    this.nockTimer = 0;
    this.action = { type: 'bow_draw', duration, elapsed: 0 };
  }

  startReload(duration = 1.25) {
    if (!['crystal_pistol', 'crystal_rifle'].includes(this.current)) return;
    this.action = { type: 'reload', duration, elapsed: 0 };
  }

  startNock(duration = 0.45) {
    if (this.current !== 'bow') return;
    this.nockDuration = Math.max(0.2, duration);
    this.nockTimer = this.nockDuration;
  }

  cancelAction() {
    this.action = null;
    this.nockTimer = 0;
    this.nockDuration = 0;
    this.resetBow();
  }

  resetBow() {
    const bow = this.models.bow;
    const positions = bow.userData.string.geometry.attributes.position;
    positions.setZ(1, 0.035);
    positions.needsUpdate = true;
    bow.userData.arrow.visible = true;
    bow.userData.arrow.position.z = 0;
  }

  update(delta) {
    this.time += delta;
    this.offhandTimer = Math.max(0, this.offhandTimer - delta);
    const bob = Math.sin(this.time * 2.2) * 0.008;
    this.offhand.position.set(-0.42, -0.32 + bob, -0.66);
    this.offhand.rotation.set(0, 0, 0);
    this.shield.position.set(-0.48, -0.38 + bob, -0.62);
    this.shield.rotation.set(0.05, 0.35, -0.1);
    if (this.blocking) {
      this.shield.position.set(-0.22, -0.16, -0.52);
      this.shield.rotation.set(0.08, 0.12, 0.04);
    }
    if (this.offhandModel) {
      this.offhandModel.rotation.copy(this.offhandBaseRotation);
      if (this.offhandTimer > 0) {
        const progress = 1 - this.offhandTimer / 0.32;
        const swing = Math.sin(progress * Math.PI);
        this.offhandModel.rotation.x -= swing * 0.9;
        this.offhandModel.rotation.z -= swing * 0.45;
        this.offhand.position.z -= swing * 0.18;
      }
    }
    this.root.position.set(0.4, -0.34 + bob, -0.68);
    this.root.rotation.set(0, 0, 0);
    const model = this.models[this.current];
    if (!model) return;
    model.rotation.copy(model.userData.baseRotation);
    if (model.userData.magazine) model.userData.magazine.position.y = model.userData.magazineY;
    if (this.nockTimer > 0) this.nockTimer = Math.max(0, this.nockTimer - delta);
    if (!this.action) {
      if (this.current === 'bow' && this.nockTimer > 0) {
        const progress = 1 - this.nockTimer / this.nockDuration;
        const lift = Math.sin(progress * Math.PI);
        this.root.position.set(0.22, -0.27 + bob + lift * 0.04, -0.72);
        model.rotation.set(0, 0, 0);
        model.userData.arrow.visible = progress > 0.45;
        model.userData.arrow.position.z = -0.18 * (1 - progress);
      }
      return;
    }

    this.action.elapsed += delta;
    const progress = Math.min(1, this.action.elapsed / this.action.duration);
    if (this.action.type === 'stab') {
      const lunge = Math.sin(progress * Math.PI);
      const twist = Math.sin(progress * Math.PI * 2) * 0.18;
      this.root.position.x -= lunge * 0.13;
      this.root.position.z -= lunge * 0.44;
      this.root.rotation.y = twist;
      model.rotation.x -= lunge * 1.05;
      model.rotation.z -= lunge * 0.22;
    } else if (this.action.type === 'bow_draw') {
      const draw = 1 - (1 - progress) ** 3;
      this.root.position.set(0.22, -0.27 + bob, -0.72);
      model.rotation.set(0, 0, 0);
      const positions = model.userData.string.geometry.attributes.position;
      positions.setZ(1, 0.035 + draw * 0.3);
      positions.needsUpdate = true;
      model.userData.arrow.position.z = draw * 0.27;
    } else if (this.action.type === 'bow_release') {
      const snap = Math.max(0, 1 - progress * 4);
      this.root.position.set(0.22, -0.27 + bob, -0.72 - Math.sin(progress * Math.PI) * 0.08);
      model.rotation.set(0, 0, 0);
      const positions = model.userData.string.geometry.attributes.position;
      positions.setZ(1, 0.035 + snap * 0.3);
      positions.needsUpdate = true;
      model.userData.arrow.position.z = 0.27 - progress * 0.65;
      model.userData.arrow.visible = progress < 0.45;
    } else if (this.action.type === 'gun') {
      const recoil = Math.sin(progress * Math.PI);
      this.root.position.z += recoil * 0.15;
      this.root.rotation.x = -recoil * 0.11;
      model.rotation.x += recoil * 0.04;
    } else if (this.action.type === 'reload') {
      const lower = Math.sin(progress * Math.PI);
      const magazineDrop = Math.sin(Math.min(1, progress * 1.35) * Math.PI);
      this.root.position.y -= lower * 0.18;
      this.root.position.x += lower * 0.06;
      model.rotation.z += lower * 0.48;
      model.rotation.x += lower * 0.3;
      model.userData.magazine.position.y = model.userData.magazineY - magazineDrop * 0.24;
    }
    if (progress >= 1) {
      this.action = null;
      this.resetBow();
    }
  }
}
