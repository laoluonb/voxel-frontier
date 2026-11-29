import * as THREE from 'three';
import '../adventure.css';
import './interface.css';
import { BLOCK } from './voxel.js';
import { ChapterWorld, CHECKPOINTS, INTERACTABLES, LANDMARKS, MAP_BOUNDS } from './chapter.js';
import { createAtmosphere } from './atmosphere.js';
import { CHARACTERS, WEAPONS, UPGRADES, TALENTS, MERCHANT_STOCK, ZONES, EASY_MODE, isSafeZone } from './config.js';
import { CombatSystem } from './combat.js';
import { BossController } from './boss.js';
import { MAX_PLACED_BLOCKS, createRun, isWeaponOwned, rollUpgradeOffers, chooseUpgrade, clearRoom, openChest, buyItem, spendTalent, settleRun, addCoins } from './run.js';
import { loadRun, saveRun, loadMeta, saveMeta, clearRun, hasContinueRun } from './persistence.js';
import { createRunSeed } from './rng.js';
import { reserveSupplies, commitSuppliesClaim, cancelSuppliesClaim, recoverHubTransaction } from '../hub/state.js';
import { WeaponView } from './viewmodel.js';
import { loadSharedInventory, saveSharedInventory, countSharedItem, setSharedItemCount, ensureSharedItem } from '../shared-inventory.js';
import { ITEMS } from '../items.js';
import { CRAFT_ITEM_NAMES, MAX_BUILDING_BLOCKS, MAX_MATERIAL_STACK, MATERIALS, RECIPES, getMiningDrop, addMaterial, craftItem, canCraft } from './crafting.js';

const $ = (selector) => document.querySelector(selector);
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const ui = {
  loading: $('#loading-screen'), landing: $('#landing-screen'), hud: $('#hud'),
  characterCards: $('#character-cards'), continueBtn: $('#continue-btn'), talentPoints: $('#talent-points'),
  healthFill: $('#health-fill'), healthText: $('#health-text'), shieldFill: $('#shield-fill'),
  skillBtn: $('#skill-btn'), skillLabel: $('#skill-label'), skillCooldown: $('#skill-cooldown'), characterName: $('#character-name'),
  level: $('#player-level'), xp: $('#xp-text'), xpFill: $('#xp-fill'),
  worldTime: $('#world-time'),
  objective: $('#objective-text'), zoneName: $('#zone-name'), floorName: $('#floor-name'),
  weaponName: $('#weapon-name'), ammo: $('#ammo-display'), reload: $('#reload-display'), fireCooldown: $('#fire-cooldown'), coins: $('#coin-display'),
  bossBar: $('#boss-bar'), bossFill: $('#boss-fill'), bossText: $('#boss-text'), bossName: $('#boss-name'),
  crosshair: $('#crosshair'), prompt: $('#interact-prompt'), toastStack: $('#toast-stack'),
  minimap: $('#minimap'), modal: $('#adventure-modal'), modalTitle: $('#modal-title'), modalBody: $('#modal-body'),
  reward: $('#reward-modal'), rewardCards: $('#reward-cards'), settlement: $('#settlement-modal'),
  settlementTitle: $('#settlement-title'), settlementBody: $('#settlement-body'),
};
const scene = new THREE.Scene();
scene.background = new THREE.Color('#8eb6c8');
scene.fog = new THREE.Fog('#8eb6c8', 19, 47);
const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.08, 180);
camera.rotation.order = 'YXZ';
scene.add(camera);
const weaponView = new WeaponView(camera);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.04;
$('#game-canvas').appendChild(renderer.domElement);
const clock = new THREE.Clock();
const hemi = new THREE.HemisphereLight('#d3eef8', '#665744', 1.55); scene.add(hemi);
const sun = new THREE.DirectionalLight('#ffe2ba', 2); sun.position.set(-30, 60, -35); scene.add(sun);
const lantern = new THREE.PointLight('#ffb966', 10, 9, 1.5); lantern.visible = false; scene.add(lantern);
const atmosphere = createAtmosphere(scene);
const daySky = new THREE.Color('#bbd9dd');
const nightSky = new THREE.Color('#253952');
const dawnSky = new THREE.Color('#d3a789');
const daylightBlue = new THREE.Color('#d3eef8');
const nightBlue = new THREE.Color('#8ba3de');
const daylightGold = new THREE.Color('#fff2cd');
const twilightGold = new THREE.Color('#ffbc89');
const wildernessZones = {
  woodland: { name: LANDMARKS.woodland.name, floor: '林地' },
  quarry: { name: LANDMARKS.quarry.name, floor: '采场' },
  wild: { name: '矿线野外', floor: '地表' },
};

const player = { position: new THREE.Vector3(), velocityY: 0, grounded: false, yaw: 0, pitch: -0.12, peakY: -Infinity };
const keys = new Set();
const state = {
  run: null, meta: loadMeta(), world: null, combat: null, boss: null,
  started: false, paused: false, modal: null, selectedSlot: 0, target: null,
  controlDelay: 0, combatReady: false, finished: false,
  npcs: [], animals: [], saveTimer: 0, hudTimer: 0, zone: 'camp', mouseDown: false, bowDraw: null,
};
const raycasterDirection = new THREE.Vector3();
let pointerLockAt = 0;
let selectedCharacter = 'aolan';
let mapSurface = null;
let skyMinutes = 480, skyDaylight = 1, skyInMine = false;
const levelThresholds = [0, 40, 90, 150, 225, 315];
const slotWeapons = ['iron_sword', 'bow', 'crystal_pistol', 'crystal_rifle'];
const inventorySlots = [...document.querySelectorAll('[data-slot]')];

function updateDaylight() {
  const minutes = (8 * 60 + state.run.elapsedMs / 1000 * 3) % 1440;
  const daylight = THREE.MathUtils.smoothstep(Math.sin((minutes - 360) / 1440 * Math.PI * 2), -0.23, 0.22);
  const inMine = state.zone === 'mine' && Math.abs(player.position.x) < 13 && player.position.y < 63;
  const twilight = Math.sin(daylight * Math.PI);
  scene.background.copy(nightSky).lerp(daySky, daylight);
  scene.fog.color.copy(scene.background).lerp(dawnSky, twilight * 0.25);
  scene.fog.near = inMine ? 18 : 25;
  scene.fog.far = inMine ? 40 : 54;
  hemi.color.copy(nightBlue).lerp(daylightBlue, daylight);
  hemi.intensity = inMine ? 1.08 : 0.8 + daylight * 0.68;
  sun.color.copy(twilightGold).lerp(daylightGold, daylight);
  sun.intensity = inMine ? 0.45 : 0.12 + daylight * 1.82;
  lantern.visible = inMine;
  skyMinutes = minutes; skyDaylight = daylight; skyInMine = inMine;
  ui.worldTime.textContent = `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(Math.floor(minutes % 60)).padStart(2, '0')}`;
}

function experience(run) {
  return run.stats.kills * 20 + run.stats.elites * 25 + (run.progress.hanakoDefeated ? 50 : 0);
}

function levelAt(xp) {
  return levelThresholds.filter((threshold) => xp >= threshold).length;
}

function rewardLevelUps(before) {
  const after = levelAt(experience(state.run));
  for (let level = before + 1; level <= after; level++) {
    state.run.hp = Math.min(state.run.maxHp, state.run.hp + 24);
    rollUpgradeOffers(state.run, `level:${level}`);
    toast(`升到 Lv.${level} · 恢复至多 24 点生命`);
  }
}

function toast(message, type = 'info') {
  const element = document.createElement('div');
  element.className = `adventure-toast ${type}`;
  element.textContent = message;
  ui.toastStack.append(element);
  setTimeout(() => element.remove(), 3200);
}

function makeNpc(name, color, position) {
  const group = new THREE.Group();
  const part = (sx, sy, sz, x, y, z, tint) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), new THREE.MeshLambertMaterial({ color: tint }));
    mesh.position.set(x, y, z);
    group.add(mesh);
  };
  part(.64, .75, .4, 0, 1.08, 0, color);
  part(.5, .51, .47, 0, 1.69, 0, '#d4a57e');
  part(.63, .11, .57, 0, 1.91, -.025, '#423e34');
  part(.5, .15, .43, 0, 2.01, 0, '#62503c');
  part(.51, .13, .044, 0, 1.43, -.222, '#ebd0a3');
  part(.68, .11, .43, 0, .83, -.005, '#433a31');
  part(.14, .1, .04, 0, .83, -.24, '#e5b465');
  for (const x of [-.17, .17]) {
    part(.22, .49, .27, x, .47, 0, '#51483c');
    part(.24, .22, .36, x, .17, -.035, '#33312e');
    part(.17, .6, .26, x * 2.34, 1.08, 0, color);
    part(.15, .16, .23, x * 2.34, .74, -.015, '#d4a57e');
    part(.062, .076, .023, x * .63, 1.73, -.247, '#3c3230');
  }
  group.position.copy(position); scene.add(group);
  return { name, group, position: position.clone() };
}

function makeSheep(position) {
  const group = new THREE.Group();
  const wool = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.65, 0.65), new THREE.MeshLambertMaterial({ color: '#e8e4d6' })); wool.position.y = 0.75;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.42, 0.4), new THREE.MeshLambertMaterial({ color: '#b7a58e' })); head.position.set(0, 0.82, -0.5);
  group.add(wool, head); group.position.copy(position); scene.add(group);
  return { group, position: position.clone() };
}

function spawnCampLife() {
  state.npcs = [makeNpc('补给官 · 苓', '#aa8249', new THREE.Vector3(INTERACTABLES.quartermaster.x + 0.5, INTERACTABLES.quartermaster.y + 1, INTERACTABLES.quartermaster.z + 0.5))];
  state.animals = [
    makeSheep(new THREE.Vector3(-7.5, 61, 7.5)), makeSheep(new THREE.Vector3(8.5, 61, 4.5)), makeSheep(new THREE.Vector3(-14.5, 61, -4.5)),
  ];
}

function zoneFromZ(z) {
  if (z < 14) return 'camp';
  if (z < 72) return 'railway';
  if (z < 104) return 'mine';
  return 'dock';
}

function zoneFromPosition(x, z) {
  if (state.run?.terrainVersion !== 0) {
    for (const [id, landmark] of Object.entries(LANDMARKS)) {
      const direction = Math.sign(landmark.x);
      if (x * direction >= 23 && Math.abs(z - landmark.z) <= 13) return id;
    }
  }
  if (Math.abs(x) > 18 || z < -24 || z > 136) return 'wild';
  return zoneFromZ(z);
}

function zoneInfo(id) {
  return wildernessZones[id] || ZONES.find((entry) => entry.id === id) || ZONES[0];
}

function roomForZone(zone, z = player.position.z) {
  return zone === 'wild' ? null : zone === 'railway' ? (z < 42 ? 'rail_a' : 'rail_b') : zone;
}

function enterZone(zone) {
  if (state.zone === zone) return;
  state.zone = zone;
  state.run.progress.zone = zone;
  if (CHECKPOINTS[zone]) state.run.progress.checkpoint = zone;
  const definition = zoneInfo(zone);
  toast(`${definition.name} · ${definition.floor}`);
  saveGame();
}

function spawnRoom(room) {
  const run = state.run;
  if (!room || run.progress.clearedRooms.includes(room) || run.progress.spawnedRooms.includes(room)) return;
  if (room === 'camp' && isSafeZone(player.position.x, player.position.z)) return;
  if (LANDMARKS[room]) {
    const landmark = LANDMARKS[room];
    if (Math.hypot(player.position.x - landmark.x, player.position.z - landmark.z) > 16) return;
    const types = room === 'woodland' ? ['rail_walker', 'rail_walker'] : ['dock_brute', 'gate_warden'];
    let spawned = 0;
    const positions = room === 'woodland'
      ? [[6, -1], [-6, 0], [7, 4], [-8, 7]]
      : [[-5, -1], [4, 1], [-7, 4], [8, -7]];
    for (const [offset, zOffset] of positions) {
      const x = landmark.x + offset + 0.5, z = landmark.z + zOffset + 0.5;
      if (!state.world.isChunkLoaded(x, z)) continue;
      const ground = Math.max(state.world.terrainHeight(x, z), landmark.y);
      for (let y = ground + 2; y >= ground - 5; y--) {
        if (!state.world.blocksMovement(x, y - 1, z) || state.world.getBlock(x, y - 1, z) === BLOCK.LEAVES || !state.world.canEntityFit(x, y, z, 0.44, 2.1)) continue;
        state.combat.spawnEnemy(types[spawned++], new THREE.Vector3(x, y, z), null, room);
        break;
      }
      if (spawned === types.length) break;
    }
    if (spawned === 0) return;
    run.progress.spawnedRooms.push(room);
    saveGame();
    return;
  }
  run.progress.spawnedRooms.push(room);
  const elite = run.layout.eliteAnchor === room;
  const spawn = (type, x, y, z) => state.combat.spawnEnemy(type, new THREE.Vector3(x, y, z), null, room);
  const railMix = run.layout.enemyMix !== 'gate_wardens';
  if (room === 'camp') {
    spawn('rail_walker', -7.5, 61, 15.5);
    spawn(railMix ? 'rail_walker' : 'gate_warden', 7.5, 61, 15.5);
  } else if (room === 'rail_a') {
    spawn(elite ? 'elite_orange' : railMix ? 'rail_walker' : 'gate_warden', 0.5, 61, 24.5);
    spawn(railMix ? 'rail_walker' : 'dock_brute', -2.5, 61, 30.5);
  } else if (room === 'rail_b') {
    spawn(railMix ? 'rail_walker' : 'gate_warden', 0.5, 61, 49.5);
    spawn(railMix ? 'dock_brute' : 'gate_warden', 2.5, 61, 64.5);
  } else if (room === 'mine') {
    spawn(elite ? 'elite_orange' : railMix ? 'gate_warden' : 'dock_brute', -1.5, 54, 96.5);
    spawn(railMix ? 'gate_warden' : 'rail_walker', 2.5, 54, 100.5);
  } else if (room === 'dock') {
    spawn(railMix ? 'dock_brute' : 'gate_warden', -7.5, 59, 118.5);
    spawn(railMix ? 'dock_brute' : 'rail_walker', 7.5, 59, 121.5);
  }
  saveGame();
}

function checkRoomClear(room) {
  if (!room || !state.run.progress.spawnedRooms.includes(room)) return;
  if (state.combat.enemies.some((enemy) => enemy.room === room)) return;
  if (clearRoom(state.run, room, true).ok) toast('区域清理完成');
}

function objectiveText() {
  const run = state.run;
  if (run.status !== 'active') return run.status === 'victory' ? '矿运线已贯通 · 本章完成' : '本次探索结束 · 天赋点已结算';
  if (LANDMARKS[state.zone]) {
    if (run.progress.clearedRooms.includes(state.zone)) return '支线已完成 · 沿原路回到矿运线';
    if (!run.progress.spawnedRooms.includes(state.zone)) return `沿支路进入${zoneInfo(state.zone).name}`;
    return `可选挑战 · 击败${zoneInfo(state.zone).name}的敌人`;
  }
  if (state.zone === 'wild') return '探索野外，或沿小地图回到矿运线';
  if (state.zone === 'camp') return isSafeZone(player.position.x, player.position.z) ? '安全区 · 沿前方出口前往废弃铁路' : '清理营地外的巡轨者';
  if (state.zone === 'railway') {
    if (run.progress.railRepairs.length < 4) return `沿铁路前往矿洞 · 可修断轨 ${run.progress.railRepairs.length}/4`;
    return '进入水闸矿洞';
  }
  if (state.zone === 'mine') {
    if (!run.progress.valves.upper) return '可选：转上层闸阀排水，直达矿脉；也可走东侧台阶绕行';
    if (!run.progress.valves.lower) return '下层闸阀可打开侧路捷径';
    return '穿过矿洞，前往废弃装卸站';
  }
  if (run.progress.bossDefeated) return '最终首领已击败 · 本章通关';
  return `进入装卸站，挑战${run.layout.finalBoss === 'hanako' ? '华子橙' : '矿脉巨像'}`;
}

function updateHud() {
  if (!state.run) return;
  const run = state.run;
  const character = CHARACTERS[run.characterId];
  const zone = zoneInfo(state.zone);
  ui.healthFill.style.width = `${clamp(run.hp / run.maxHp, 0, 1) * 100}%`;
  ui.healthText.textContent = `${Math.ceil(run.hp)} / ${run.maxHp}`;
  ui.shieldFill.style.width = `${clamp(run.shield / 60, 0, 1) * 100}%`;
  ui.characterName.textContent = character.name;
  ui.skillLabel.textContent = `Q · ${character.skillName}`;
  ui.skillCooldown.textContent = run.cooldowns.skill > 0 ? `${run.cooldowns.skill.toFixed(1)}s` : '就绪';
  ui.skillBtn.classList.toggle('cooldown', run.cooldowns.skill > 0);
  ui.objective.textContent = objectiveText();
  ui.zoneName.textContent = zone.name;
  ui.floorName.textContent = zone.floor;
  const weapon = WEAPONS[run.weaponId];
  ui.weaponName.textContent = weapon.name;
  ui.ammo.classList.toggle('hidden', weapon.kind !== 'gun');
  if (weapon.kind === 'gun') ui.ammo.textContent = `${run.weapons[run.weaponId].magazine} / ${run.ammoReserve}`;
  const drawing = state.bowDraw;
  const fireWaiting = run.cooldowns.fire > 0;
  ui.fireCooldown.textContent = drawing ? `拉弓 ${Math.max(0, drawing.remaining).toFixed(1)}s`
    : fireWaiting ? `${weapon.kind === 'bow' ? '取箭' : 'CD'} ${Math.max(0, run.cooldowns.fire).toFixed(1)}s` : '就绪';
  ui.fireCooldown.classList.toggle('active', Boolean(drawing) || fireWaiting);
  ui.reload.classList.toggle('hidden', !run.reload);
  if (run.reload) ui.reload.textContent = `装填 ${Math.max(0, run.reload.remaining).toFixed(1)}s`;
  ui.coins.textContent = `◈ ${run.coins} · 遗 ${run.relicFragments}`;
  const xp = experience(run), level = levelAt(xp);
  const start = levelThresholds[level - 1], end = levelThresholds[level];
  ui.level.textContent = `Lv.${level}`;
  ui.xp.textContent = end ? `${xp - start} / ${end - start} XP` : '满级';
  ui.xpFill.style.width = `${end ? clamp((xp - start) / (end - start), 0, 1) * 100 : 100}%`;
  for (const [index, button] of inventorySlots.entries()) {
    const locked = index < slotWeapons.length && !isWeaponOwned(run, slotWeapons[index]);
    button.disabled = locked;
    button.setAttribute('aria-pressed', String(state.selectedSlot === index));
    if (index === 3) button.textContent = locked ? '4 · 连发晶枪（未取得）' : '4 · 连发晶枪';
  }
  inventorySlots[4].textContent = `5 · 挖掘与建造 · 木板 ×${run.blocks}`;
  document.querySelector('[data-slot="5"]').textContent = `6 · 医疗晶 ×${run.medkits}`;
  document.querySelector('[data-slot="6"]').textContent = `7 · 水桶 ${run.bucketWater}/2`;
  const boss = state.boss;
  const bossActive = boss?.entity && !boss.entity.dead && boss.state !== 'dormant';
  ui.bossBar.classList.toggle('hidden', !bossActive);
  if (bossActive) {
    ui.bossName.textContent = `${boss.entity.name} · 第${boss.phase}阶段`;
    ui.bossText.textContent = `${Math.ceil(boss.entity.hp)} / ${boss.entity.maxHp}`;
    ui.bossFill.style.width = `${clamp(boss.entity.hp / boss.entity.maxHp, 0, 1) * 100}%`;
  }
}

function drawMinimap() {
  const canvas = ui.minimap;
  const ctx = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  const inset = 6;
  const mapX = (x) => inset + (x - MAP_BOUNDS.minX) / (MAP_BOUNDS.maxX - MAP_BOUNDS.minX) * (w - inset * 2);
  const mapY = (z) => inset + (z - MAP_BOUNDS.minZ) / (MAP_BOUNDS.maxZ - MAP_BOUNDS.minZ) * (h - inset * 2);
  if (!mapSurface) {
    mapSurface = document.createElement('canvas');
    mapSurface.width = w; mapSurface.height = h;
    const terrain = mapSurface.getContext('2d');
    terrain.fillStyle = '#14211f'; terrain.fillRect(0, 0, w, h);
    for (let z = MAP_BOUNDS.minZ; z <= MAP_BOUNDS.maxZ; z += 4) for (let x = MAP_BOUNDS.minX; x <= MAP_BOUNDS.maxX; x += 4) {
      const height = state.world.terrainHeight(x, z);
      const region = zoneFromPosition(x, z);
      const tone = clamp((height - 51) * 1.8, 0, 23);
      const stone = region === 'quarry' || region === 'mine';
      terrain.fillStyle = stone ? `rgb(${43 + tone},${53 + tone},${50 + tone})` : `rgb(${24 + tone},${46 + tone},${38 + tone})`;
      terrain.fillRect(mapX(x), mapY(z), mapX(x + 4) - mapX(x) + 0.5, mapY(z + 4) - mapY(z) + 0.5);
    }
    terrain.strokeStyle = '#688177'; terrain.strokeRect(inset, inset, w - inset * 2, h - inset * 2);
  }
  ctx.drawImage(mapSurface, 0, 0);
  ctx.strokeStyle = '#e1c47d'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(mapX(0), mapY(-10)); ctx.lineTo(mapX(0), mapY(122)); ctx.stroke();
  for (const [id, landmark] of Object.entries(LANDMARKS)) {
    if (state.run.terrainVersion === 0) break;
    const done = state.run.progress.clearedRooms.includes(id);
    ctx.strokeStyle = done ? '#a0eab4' : '#79bdb2'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(mapX(0), mapY(landmark.entryZ));
    ctx.lineTo(mapX(landmark.entryX), mapY(landmark.entryZ)); ctx.lineTo(mapX(landmark.x), mapY(landmark.z)); ctx.stroke();
    ctx.fillStyle = done ? '#b9edbf' : '#a8e0d4';
    ctx.fillRect(mapX(landmark.x) - 3, mapY(landmark.z) - 3, 6, 6);
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(id === 'woodland' ? '林地' : '石场', mapX(landmark.x), mapY(landmark.z) - 8);
  }
  if (state.run.progress.shortcut) { ctx.strokeStyle = '#8df0ba'; ctx.beginPath(); ctx.moveTo(mapX(8), mapY(88)); ctx.lineTo(mapX(0), mapY(96)); ctx.stroke(); }
  for (const zone of ZONES) {
    const z = zone.id === 'camp' ? 0 : zone.id === 'railway' ? 42 : zone.id === 'mine' ? 88 : 120;
    ctx.fillStyle = zone.color; ctx.fillRect(mapX(0) - 3, mapY(z) - 3, 6, 6);
    ctx.font = '10px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText({ camp: '营地', railway: '铁路', mine: '水闸', dock: '装卸站' }[zone.id], mapX(0) + 7, mapY(z) + 3);
  }
  ctx.fillStyle = '#fff2b8'; ctx.beginPath(); ctx.arc(mapX(player.position.x), mapY(player.position.z), 4, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#fff2b8'; ctx.beginPath(); ctx.moveTo(mapX(player.position.x), mapY(player.position.z)); ctx.lineTo(mapX(player.position.x - Math.sin(player.yaw) * 8), mapY(player.position.z - Math.cos(player.yaw) * 8)); ctx.stroke();
}

function syncRunFromShared(run) {
  const inventory = loadSharedInventory();
  run.blocks = countSharedItem(inventory, 'planks');
  run.ammoReserve = countSharedItem(inventory, 'crystal_round');
  run.medkits = countSharedItem(inventory, 'medkit');
  run.relicFragments = countSharedItem(inventory, 'relic_fragment');
  for (const id of ['log', 'stone', 'iron_ore', 'crystal_ore']) run.materials[id] = countSharedItem(inventory, id);
  ensureSharedItem(inventory, 'iron_sword', 1, 251);
  ensureSharedItem(inventory, 'bow', 1, 385);
  ensureSharedItem(inventory, 'crystal_pistol', 1);
  if (run.rifleOwned) ensureSharedItem(inventory, 'crystal_rifle', 1);
  saveSharedInventory(inventory);
}

function syncRunToShared(run) {
  const inventory = loadSharedInventory();
  setSharedItemCount(inventory, 'planks', run.blocks);
  setSharedItemCount(inventory, 'crystal_round', run.ammoReserve);
  setSharedItemCount(inventory, 'medkit', run.medkits);
  setSharedItemCount(inventory, 'relic_fragment', run.relicFragments);
  for (const id of ['log', 'stone', 'iron_ore', 'crystal_ore']) setSharedItemCount(inventory, id, run.materials[id] || 0);
  ensureSharedItem(inventory, 'iron_sword', 1, 251);
  ensureSharedItem(inventory, 'bow', 1, 385);
  ensureSharedItem(inventory, 'crystal_pistol', 1);
  if (run.rifleOwned) ensureSharedItem(inventory, 'crystal_rifle', 1);
  saveSharedInventory(inventory);
}

function saveGame() {
  if (state.finished || !state.run || !state.world) return false;
  try {
    syncRunToShared(state.run);
    state.run.player = { position: player.position.toArray(), yaw: player.yaw, pitch: player.pitch };
    state.run.combat = state.combat.serialize();
    state.run.boss = state.boss.serialize();
    state.run.waterFlows = [...state.world.activeWater].map(([key, level]) => [...key.split(',').map(Number), level]);
    saveRun(state.run);
    return true;
  } catch (error) {
    toast(`背包或本局保存失败：${error.message}`, 'error');
    return false;
  }
}

function showModal(title, html) {
  ui.modalTitle.textContent = title;
  ui.modalBody.innerHTML = html;
  ui.modal.classList.remove('hidden');
  state.modal = 'modal';
  state.paused = true;
  if (document.pointerLockElement) document.exitPointerLock();
}

function closeModal() {
  ui.modal.classList.add('hidden');
  $('#inventory-screen').classList.add('hidden');
  state.modal = null;
  state.paused = false;
}

function showReward() {
  const reward = state.run.pendingReward;
  if (!reward) return;
  ui.rewardCards.innerHTML = reward.offers.map((id, index) => {
    const upgrade = UPGRADES.find((entry) => entry.id === id);
    return `<button data-upgrade="${index}"><span>${upgrade.tags.join(' · ')}</span><strong>${upgrade.name}</strong><p>${upgrade.text}</p><b>选择强化</b></button>`;
  }).join('');
  ui.reward.classList.remove('hidden');
  state.modal = 'reward'; state.paused = true;
  if (document.pointerLockElement) document.exitPointerLock();
  saveGame();
}

function showDialog(npc) {
  if (npc.name.includes('补给官')) {
    const claimed = state.run.progress.suppliesClaimed;
    showModal('补给官 · 苓', `<p>“前方的旧铁路又断了。带上晶石武器和修补工具，别在矿洞里逞强。”</p><div class="dialog-actions"><button data-dialog="supply" ${claimed ? 'disabled' : ''}>${claimed ? '补给已领取' : '领取补给'}</button><button data-dialog="swap">切换角色</button><button data-dialog="close">离开</button></div>`);
  } else {
    const stock = state.run.layout.merchantStock.map((id) => {
      const item = MERCHANT_STOCK.find((entry) => entry.id === id);
      const purchased = state.run.merchantPurchases?.[id] || 0;
      const soldOut = purchased >= (item.limit || 1);
      return `<button data-shop="${id}" ${soldOut ? 'disabled' : ''}>${item.name} ×${item.count}<small>◈ ${item.cost} · ${soldOut ? '已售罄' : `余 ${item.limit - purchased}`}</small></button>`;
    }).join('');
    showModal('矿线商人 · 隼', `<p>“风险越大，箱子越鼓。你打算买点补给，还是赌一把？”</p><div class="shop-grid">${stock}</div><button data-dialog="close">离开</button>`);
  }
}

function showTalents() {
  const cards = Object.values(TALENTS).map((talent) => {
    const rank = state.meta.talents[talent.id] || 0;
    const cost = talent.cost[rank] ?? 0;
    return `<button data-talent="${talent.id}" ${rank >= talent.maxRank || state.meta.talentPoints < cost ? 'disabled' : ''}><strong>${talent.name} · ${rank}/${talent.maxRank}</strong><p>${talent.text}</p><b>${rank >= talent.maxRank ? '已满级' : `消耗 ${cost} 天赋点`}</b>${talent.unlock ? `<small>${talent.unlockRank} 级解锁：${talent.unlock === 'rifle_case' ? '商人连发晶枪补给' : talent.unlock === 'field_med' ? '额外医疗晶' : talent.unlock === 'lucky_cache' ? '幸运宝箱' : '技能分支'}</small>` : ''}</button>`;
  }).join('');
  showModal('营地天赋', `<p>永久天赋点：<b>${state.meta.talentPoints}</b> · 晶石：${state.meta.shards}</p><div class="talent-grid">${cards}</div>`);
}

function showSettlement() {
  const settlement = state.run.settlement;
  ui.settlementTitle.textContent = state.run.status === 'victory' ? '矿运线贯通' : '探索终止';
  ui.settlementBody.innerHTML = `<p>${state.run.status === 'victory' ? `${state.run.layout.finalBoss === 'hanako' ? '华子橙' : '矿脉巨像'}已被击败，远征完成。` : '本次远征结束，永久天赋已经保留。'}</p><div class="settlement-stats"><span>用时 <b>${Math.floor(state.run.elapsedMs / 60000)} 分 ${Math.floor(state.run.elapsedMs / 1000) % 60} 秒</b></span><span>击败 <b>${state.run.stats.kills}</b></span><span>等级 <b>Lv.${levelAt(experience(state.run))}</b></span><span>区域 <b>${state.run.progress.clearedRooms.length}</b></span><span>永久天赋点 <b>+${settlement.points}</b></span><span>晶石 <b>+${settlement.shards}</b></span></div>`;
  ui.settlement.classList.remove('hidden');
  state.modal = 'settlement'; state.paused = true;
  if (document.pointerLockElement) document.exitPointerLock();
}

function bankRelics() {
  try {
    syncRunToShared(state.run);
    return true;
  } catch (error) {
    toast(`共享背包保存失败 · 已保留本局记录：${error.message}`, 'error');
    return false;
  }
}

function endRun(status) {
  if (!state.run || state.run.status !== 'active' || !bankRelics()) return;
  state.run.status = status;
  settleRun(state.run, state.meta);
  saveMeta(state.meta);
  if (!saveGame()) {
    state.endingStatus = status;
    state.run.status = 'active';
    showModal('保存失败', '<p>共享背包或本局尚未成功写入，当前不会清理远征。请释放浏览器存储空间后重试。</p><button data-dialog="retry-end" class="primary-button">重试保存并结算</button>');
    return;
  }
  if (window.parent !== window) {
    state.finished = true;
    window.parent.postMessage({ type: 'pve-end', outcome: status, summary: state.run.settlement, relicsPending: false }, '*');
    clearRun();
    return;
  }
  showSettlement();
}

function returnToLanding() {
  cancelBowDraw();
  saveGame();
  state.started = false; state.paused = false; state.modal = null;
  ui.hud.classList.add('hidden'); ui.settlement.classList.add('hidden'); ui.reward.classList.add('hidden'); ui.modal.classList.add('hidden');
  $('#pause-screen').classList.add('hidden');
  $('#inventory-screen').classList.add('hidden');
  keys.clear();
  ui.landing.classList.remove('hidden');
  if (document.pointerLockElement) document.exitPointerLock();
  refreshLanding();
}

function refreshLanding() {
  ui.continueBtn.disabled = !hasContinueRun();
  ui.talentPoints.textContent = `${state.meta.talentPoints} 天赋点`;
  ui.characterCards.innerHTML = Object.values(CHARACTERS).map((character) => `<button data-character="${character.id}" aria-pressed="${character.id === selectedCharacter}" style="--character:${character.color}"><span>${character.title}</span><strong>${character.name}</strong><p>${character.description}</p><b>${character.skillName} · ${character.cooldown}s</b></button>`).join('');
}

function startRun(characterId) {
  if (hasContinueRun()) { continueRun(); return; }
  state.run = createRun(characterId, state.meta, createRunSeed());
  try { syncRunFromShared(state.run); }
  catch (error) { state.run = null; toast(`共享背包读取失败：${error.message}`, 'error'); return; }
  const reservation = reserveSupplies(state.run.id);
  if (!reservation.ok) { state.run = null; toast(reservation.reason, 'error'); return; }
  const supplies = reservation.supplies;
  state.run.blocks += supplies.planks;
  state.run.ammoReserve += supplies.crystal_round;
  state.run.medkits += supplies.medkit;
  try {
    setupWorld();
  } catch (error) {
    cancelSuppliesClaim(state.run.id);
    state.combat?.clear(); state.boss?.clear(); state.world?.group.removeFromParent();
    state.run = null; state.started = false;
    ui.hud.classList.add('hidden'); ui.landing.classList.remove('hidden');
    toast(`远征创建失败，仓库物资已恢复：${error.message}`, 'error');
    return;
  }
  try { commitSuppliesClaim(state.run.id); } catch { /* Recovery commits the reservation from the saved run. */ }
  toast(`探索开始 · ${CHARACTERS[state.run.characterId].name}${supplies.planks + supplies.crystal_round + supplies.medkit ? ' · 仓库物资已取用' : ''}`);
}

function continueRun() {
  const run = loadRun();
  if (!run || run.status !== 'active') return;
  state.run = run;
  try { syncRunFromShared(state.run); }
  catch (error) { state.run = null; toast(`共享背包读取失败：${error.message}`, 'error'); return; }
  setupWorld();
  toast('本局已恢复 · 路线与奖励不会重抽');
}

function setupWorld() {
  for (const entry of [...state.npcs, ...state.animals]) {
    entry.group.traverse((mesh) => { mesh.geometry?.dispose(); mesh.material?.dispose(); });
    entry.group.removeFromParent();
  }
  if (state.world) state.world.group.removeFromParent();
  state.combat?.clear(); state.boss?.clear();
  state.world = new ChapterWorld(scene, state.run);
  mapSurface = null;
  const spawn = state.run.player?.position ? new THREE.Vector3(...state.run.player.position) : state.world.getSpawn();
  player.position.copy(spawn);
  player.yaw = state.run.player?.yaw ?? Math.PI;
  player.pitch = state.run.player?.pitch ?? -0.12;
  player.velocityY = 0; player.grounded = false; player.peakY = -Infinity;
  state.world.updateChunks(player.position, true);
  state.world.applyRunState(state.run, { restoreFluids: true });
  if (!state.world.canPlayerFit(player.position.x, player.position.y, player.position.z)) {
    const checkpoint = CHECKPOINTS[state.run.progress.checkpoint] || CHECKPOINTS.camp;
    const target = new THREE.Vector3(checkpoint.x, checkpoint.y, checkpoint.z);
    state.world.updateChunks(target, true);
    player.position.copy(findSafeStandingPosition(target));
  }
  state.combat = new CombatSystem(scene, state.world, {
    onDamage: (amount, source, label) => damagePlayer(amount, source, label),
    onKill: (enemy) => {
      const before = levelAt(experience(state.run));
      state.run.stats.kills++;
      addCoins(state.run, enemy.elite ? 24 : 8);
      if (enemy.elite) {
        state.run.stats.elites++;
        rollUpgradeOffers(state.run, 'elite');
      }
      rewardLevelUps(before);
      checkRoomClear(enemy.room);
      saveGame();
    },
    onPickup: (drop) => {
      if (drop.type === 'coin') { addCoins(state.run, 6); toast('拾取金币袋 +6'); }
      else if (drop.type === 'crystal') { state.run.materials.crystal_ore = (state.run.materials.crystal_ore || 0) + 1; toast('拾取晶矿 +1'); }
      else if (drop.type === 'relic') { state.run.relicFragments++; toast('拾取遗迹碎片 +1'); }
      saveGame();
    },
    onSound: () => {},
  });
  state.boss = new BossController(scene, state.world, {
    onDamage: (amount, source, label, attack) => {
      const damage = attack?.blockable ? state.combat.blockDamage(amount, source, player, camera, state.run) : amount;
      damagePlayer(damage, source, label);
    },
    onVictory: () => {
      state.run.progress.bossDefeated = true;
      state.run.progress.hanakoDefeated = true;
      state.run.relicFragments += 3;
      endRun('victory');
    },
    toast,
  });
  state.combat.setBoss(state.boss);
  state.combat.restore(state.run.combat);
  if (!(state.run.progress.hanakoDefeated && state.run.boss?.state === 'defeated')) state.boss.restore(state.run.boss);
  spawnCampLife();
  if (state.run.layout.merchantAnchor === 'rail_a') state.npcs.push(makeNpc('矿线商人 · 隼', '#6a9b89', new THREE.Vector3(7.5, 61, 30.5)));
  else state.npcs.push(makeNpc('矿线商人 · 隼', '#6a9b89', new THREE.Vector3(6.5, 62, 46.5)));
  state.zone = zoneFromPosition(player.position.x, player.position.z);
  state.run.progress.zone = state.zone;
  state.started = true; state.paused = false; state.modal = null; state.selectedSlot = Math.max(0, slotWeapons.indexOf(state.run.weaponId));
  weaponView.setCharacter(state.run.characterId);
  weaponView.setWeapon(state.run.weaponId);
  state.bowDraw = null;
  if (state.run.reload) weaponView.startReload(state.run.reload.remaining);
  state.controlDelay = 0.8; state.combatReady = false; state.finished = false;
  state.saveTimer = 0; state.target = null; keys.clear();
  $('#pause-screen').classList.add('hidden');
  $('#inventory-screen').classList.add('hidden');
  ui.landing.classList.add('hidden'); ui.hud.classList.remove('hidden'); ui.settlement.classList.add('hidden'); ui.reward.classList.add('hidden'); ui.modal.classList.add('hidden');
  spawnRoom(roomForZone(state.zone));
  syncCamera(); updateDaylight(); updateHud(); drawMinimap(); saveGame();
  if (state.run.pendingReward) showReward();
}

function damagePlayer(amount, source, label = '') {
  const run = state.run;
  if (!run || run.status !== 'active' || amount <= 0) return;
  if (isSafeZone(player.position.x, player.position.z)) return;
  let remaining = amount;
  if (run.shield > 0) { const absorbed = Math.min(run.shield, remaining); run.shield -= absorbed; remaining -= absorbed; }
  run.hp = Math.max(0, run.hp - remaining);
  run.stats.damageTaken += amount;
  if (run.hp <= 0) endRun('dead');
}

function retryBoss() {
  const run = state.run;
  run.hp = run.maxHp;
  run.shield = Math.min(60, run.shield + 20);
  run.reload = null;
  player.position.set(CHECKPOINTS.dock.x, CHECKPOINTS.dock.y, CHECKPOINTS.dock.z);
  player.velocityY = 0; player.grounded = false; player.peakY = -Infinity;
  state.world.updateChunks(player.position, true);
  state.boss.clear();
  for (const projectile of state.combat.projectiles) projectile.mesh.removeFromParent();
  state.combat.projectiles.length = 0;
  toast('华子橙暂退 · 回到装卸站门口后可重试');
  saveGame();
}

function hasGroundSupport(x, y, z) {
  for (const [dx, dz] of [[0, 0], [-0.29, -0.29], [-0.29, 0.29], [0.29, -0.29], [0.29, 0.29]]) {
    if (state.world.blocksMovement(Math.floor(x + dx), Math.floor(y - 0.06), Math.floor(z + dz))) return true;
  }
  return false;
}

function findSafeStandingPosition(origin, radius = 8) {
  for (let ring = 0; ring <= radius; ring++) {
    for (let dz = -ring; dz <= ring; dz++) for (let dx = -ring; dx <= ring; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dz)) !== ring) continue;
      for (let dy = 3; dy >= -6; dy--) {
        const candidate = origin.clone().add(new THREE.Vector3(dx, dy, dz));
        if (state.world.canPlayerFit(candidate.x, candidate.y, candidate.z) && hasGroundSupport(candidate.x, candidate.y, candidate.z)) return candidate;
      }
    }
  }
  return origin.clone();
}

function isProtectedSpawnCell(x, y, z) {
  return x >= -1 && x <= 1 && z >= -8 && z <= -5 && y >= 61 && y <= 63;
}

function respawnCheckpoint() {
  const checkpoint = CHECKPOINTS[state.run.progress.checkpoint] || CHECKPOINTS.camp;
  const target = new THREE.Vector3(checkpoint.x, checkpoint.y, checkpoint.z);
  state.world.updateChunks(target, true);
  player.position.copy(findSafeStandingPosition(target));
  player.velocityY = 0; player.grounded = false; player.peakY = -Infinity;
  state.world.updateChunks(player.position, true);
  state.boss.clear();
  toast('已回到最近检查点');
  saveGame();
}

function updatePlayer(delta) {
  if (!state.started || state.paused || state.modal || state.run.status !== 'active') return;
  const speed = CHARACTERS[state.run.characterId].speed * (state.run.statsMods.moveSpeed || 1) * (keys.has('ControlLeft') ? 1.35 : keys.has('ShiftLeft') ? 0.45 : 1);
  const forward = Number(keys.has('KeyW')) - Number(keys.has('KeyS'));
  const side = Number(keys.has('KeyD')) - Number(keys.has('KeyA'));
  const direction = new THREE.Vector3(-Math.sin(player.yaw) * forward + Math.cos(player.yaw) * side, 0, -Math.cos(player.yaw) * forward - Math.sin(player.yaw) * side);
  if (direction.lengthSq() > 0) direction.normalize().multiplyScalar(speed * delta);
  const nextX = player.position.x + direction.x;
  const nextZ = player.position.z + direction.z;
  if (state.world.canPlayerFit(nextX, player.position.y, player.position.z)) player.position.x = nextX;
  else if (player.grounded && state.world.canPlayerFit(nextX, player.position.y + 1, player.position.z)) { player.position.x = nextX; player.position.y += 1; }
  if (state.world.canPlayerFit(player.position.x, player.position.y, nextZ)) player.position.z = nextZ;
  else if (player.grounded && state.world.canPlayerFit(player.position.x, player.position.y + 1, nextZ)) { player.position.z = nextZ; player.position.y += 1; }
  if (keys.has('Space') && player.grounded) { player.velocityY = 7.2; player.grounded = false; keys.delete('Space'); }
  const fitsAt = (y) => state.world.canPlayerFit(player.position.x, y, player.position.z);
  if (player.grounded && player.velocityY <= 0 && hasGroundSupport(player.position.x, player.position.y, player.position.z)) {
    player.position.y = Math.floor(player.position.y - 0.06) + 1;
    player.velocityY = 0;
  } else if (!player.grounded || !hasGroundSupport(player.position.x, player.position.y, player.position.z)) {
    player.grounded = false;
    player.peakY = Math.max(player.peakY, player.position.y);
    player.velocityY = Math.max(-32, player.velocityY - 18 * delta);
    const nextY = player.position.y + player.velocityY * delta;
    const stepCount = Math.max(1, Math.ceil(Math.abs(nextY - player.position.y) / 0.24));
    const stepY = (nextY - player.position.y) / stepCount;
    for (let step = 0; step < stepCount; step++) {
      const candidate = player.position.y + stepY;
      if (fitsAt(candidate)) { player.position.y = candidate; continue; }
      let safe = player.position.y, blocked = candidate;
      for (let i = 0; i < 12; i++) {
        const middle = (safe + blocked) / 2;
        if (fitsAt(middle)) safe = middle;
        else blocked = middle;
      }
      player.position.y = safe;
      player.velocityY = 0;
      if (stepY < 0) {
        player.grounded = true;
        const fall = player.peakY - player.position.y;
        player.peakY = player.position.y;
        if (fall > 4) damagePlayer(Math.floor(fall - 3) * 4, player.position, '坠落');
      }
      break;
    }
  }
  if (player.position.y < -5) respawnCheckpoint();
}

function syncCamera() {
  camera.position.set(player.position.x, player.position.y + (keys.has('ShiftLeft') ? 1.35 : 1.62), player.position.z);
  camera.rotation.set(player.pitch, player.yaw, 0, 'YXZ');
}

function npcTarget(position) {
  let nearest = null;
  for (const npc of state.npcs) {
    const distance = camera.position.distanceTo(npc.position.clone().add(new THREE.Vector3(0, 1, 0)));
    if (distance < 5 && (!nearest || distance < nearest.distance)) nearest = { type: 'npc', npc, distance };
  }
  return nearest;
}

function updateTarget() {
  if (!state.started || state.paused || state.modal) { state.target = null; return; }
  camera.getWorldDirection(raycasterDirection);
  const block = state.world.raycast(camera.position, raycasterDirection, 6, false);
  const enemy = state.combat.visibleHits(camera.position, raycasterDirection, 36)[0] || null;
  const npc = npcTarget();
  const limit = block?.distance ?? 6;
  state.target = enemy && enemy.distance < limit ? { type: 'enemy', enemy: enemy.enemy, distance: enemy.distance }
    : npc && npc.distance < limit ? npc
      : block;
  const prompt = ui.prompt;
  if (!state.target) { prompt.classList.add('hidden'); return; }
  let text = '';
  if (state.target.type === 'npc') text = `右键 · 与${state.target.npc.name}交谈`;
  else if (state.target.type === 'enemy') text = `${state.target.enemy.name} · ${Math.ceil(state.target.enemy.hp)} HP`;
  else if (state.target.id === BLOCK.CHEST) text = '右键 · 打开宝箱';
  else if (state.target.id === BLOCK.BROKEN_RAIL) text = `右键 · 修复断轨（修补工具 ${state.run.repairKits}）`;
  else if (state.target.id === BLOCK.ANVIL) text = '右键 · 转动闸阀';
  else if (state.target.id === BLOCK.FENCE_GATE) text = '右键 · 打开捷径';
  else if (state.target.previous && state.world.getBlock(state.target.previous.x, state.target.previous.y, state.target.previous.z) === BLOCK.WATER) text = '右键 / B · 收起桶水';
  else if (state.selectedSlot === 4 && state.target.previous) text = '左键 · 挖掘或回收　右键 · 放置木板';
  else if (state.selectedSlot === 6 && state.target.previous && state.run.bucketWater > 0) text = '右键 / B · 倒出桶水';
  prompt.textContent = text; prompt.classList.toggle('hidden', !text);
}

function chestAnchor(target) {
  return Object.entries(INTERACTABLES).find(([id, point]) => id.endsWith('Chest') || id === 'sideChest'
    ? target.x === point.x && target.y === point.y && target.z === point.z : false)?.[0];
}

function animalBlocksPlacement(x, y, z) {
  return state.animals.some((animal) => x + 1 > animal.position.x - 0.45 && x < animal.position.x + 0.45
    && y + 1 > animal.position.y && y < animal.position.y + 1.1 && z + 1 > animal.position.z - 0.35 && z < animal.position.z + 0.35);
}

function mineBlock() {
  const cell = state.target;
  if (!cell || cell.type !== 'block') return;
  const placed = state.run.placedBlocks.find((entry) => entry[0] === cell.x && entry[1] === cell.y && entry[2] === cell.z);
  if (placed) {
    if (state.run.blocks >= MAX_BUILDING_BLOCKS) { toast('木板已满'); return; }
    if (!state.world.setBlock(cell.x, cell.y, cell.z, BLOCK.AIR)) return;
    state.run.placedBlocks = state.run.placedBlocks.filter((entry) => entry !== placed);
    state.run.blocks++;
    toast('木板已回收'); saveGame(); return;
  }
  if (cell.id === BLOCK.EMERALD_ORE && state.zone === 'mine') {
    if (!state.world.setBlock(cell.x, cell.y, cell.z, BLOCK.AIR)) return;
    state.run.materials.crystal_ore = (state.run.materials.crystal_ore || 0) + 1;
    addCoins(state.run, 6);
    toast('晶矿 +1 · 获得 6 金币'); saveGame(); return;
  }
  const drop = getMiningDrop(cell.id);
  if (!state.world.isWildTerrain(cell.x, cell.z) || (!drop && cell.id !== BLOCK.GRASS && cell.id !== BLOCK.LEAVES)) { toast('可在主路两侧的野地采集'); return; }
  if (drop && (state.run.materials[drop.id] || 0) + drop.count > MAX_MATERIAL_STACK) { toast('材料已满'); return; }
  if (state.world.mineWildBlock(cell.x, cell.y, cell.z)) {
    if (drop) { addMaterial(state.run, drop.id, drop.count); toast(`${MATERIALS[drop.id]} +${drop.count}`); }
    saveGame();
  }
}

function placeBlock() {
  const cell = state.target?.type === 'block' ? state.target.previous : null;
  if (!cell || state.run.blocks <= 0 || state.world.getBlock(cell.x, cell.y, cell.z) !== BLOCK.AIR) return;
  if (isProtectedSpawnCell(cell.x, cell.y, cell.z)) { toast('出生点必须保持两格净空'); return; }
  if (state.run.placedBlocks.length >= MAX_PLACED_BLOCKS) { toast('本局建造上限已到'); return; }
  if (!state.world.canPlayerFit(player.position.x, player.position.y, player.position.z, new Map([[`${cell.x},${cell.y},${cell.z}`, BLOCK.PLANKS]]))) { toast('玩家挡住了'); return; }
  if (animalBlocksPlacement(cell.x, cell.y, cell.z)) { toast('动物挡住了'); return; }
  if (!state.world.setBlock(cell.x, cell.y, cell.z, BLOCK.PLANKS)) return;
  state.run.placedBlocks.push([cell.x, cell.y, cell.z, BLOCK.PLANKS]);
  state.run.blocks--;
  toast('木板已放置'); saveGame();
}

function useBucket() {
  if (!state.target || state.target.type !== 'block') return;
  const cell = state.target.previous;
  if (!cell) return;
  const key = `${cell.x},${cell.y},${cell.z}`;
  if (state.world.getBlock(cell.x, cell.y, cell.z) === BLOCK.WATER && state.run.waterSources.some((point) => point.join(',') === key)) {
    state.world.setBlock(cell.x, cell.y, cell.z, BLOCK.AIR);
    state.run.waterSources = state.run.waterSources.filter((point) => point.join(',') !== key);
    state.run.bucketWater = Math.min(2, state.run.bucketWater + 1);
    toast('桶水已收起 · 下游水流开始退去'); saveGame(); return;
  }
  if (state.run.bucketWater < 2) {
    let nearby = false;
    for (let y = -2; y <= 2 && !nearby; y++) for (let z = -2; z <= 2 && !nearby; z++) for (let x = -2; x <= 2; x++) {
      if (state.world.getBlock(player.position.x + x, player.position.y + y, player.position.z + z) === BLOCK.WATER) { nearby = true; break; }
    }
    if (nearby) { state.run.bucketWater++; toast('桶已从附近水源装满'); saveGame(); return; }
  }
  if (state.run.bucketWater <= 0) { toast('水桶空了 · 靠近水源按 B 装水'); return; }
  if (state.world.getBlock(cell.x, cell.y, cell.z) !== BLOCK.AIR || !state.world.setBlock(cell.x, cell.y, cell.z, BLOCK.WATER, { activeFluid: true, waterLevel: 7 })) { toast('这里无法放置水源'); return; }
  state.run.waterSources.push([cell.x, cell.y, cell.z]);
  state.run.bucketWater--;
  toast('桶水已倒出 · 会沿平地扩散并从边缘流下'); saveGame();
}

function interact() {
  if (!state.target || state.paused || state.modal) return;
  const target = state.target;
  if (target.type === 'npc') { showDialog(target.npc); return; }
  if (target.type !== 'block') return;
  if (target.id === BLOCK.CHEST) {
    const anchor = chestAnchor(target);
    const id = anchor === 'campChest' ? 'camp_cache' : anchor === 'railChest' ? 'rail_cache' : anchor === 'mineChest' ? 'mine_cache' : anchor === 'dockChest' ? 'dock_cache' : 'side_cache';
    const result = openChest(state.run, id);
    toast(result.ok ? `宝箱奖励：${result.reward === 'coins' ? '金币' : result.reward === 'ammo' ? '晶石弹' : result.reward === 'heal' ? '生命恢复' : '强化机会'}` : result.reason);
    if (result.ok && result.reward === 'upgrade') showReward();
    saveGame(); return;
  }
  if (target.id === BLOCK.BROKEN_RAIL) {
    const key = `${target.x},${target.z}`;
    if (state.run.progress.railRepairs.includes(key)) { toast('这处断轨已经修好'); return; }
    if (state.run.repairKits <= 0) { toast('修补工具不足'); return; }
    state.run.repairKits--; state.run.progress.railRepairs.push(key); state.world.setBlock(target.x, target.y, target.z, BLOCK.RAIL);
    toast(`断轨已修复 ${state.run.progress.railRepairs.length}/4`); saveGame(); return;
  }
  if (target.id === BLOCK.ANVIL) {
    if (target.x === INTERACTABLES.upperValve.x && target.z === INTERACTABLES.upperValve.z) {
      state.run.progress.valves.upper = true; toast('上层闸阀已打开 · 积水开始下降');
    } else {
      state.run.progress.valves.lower = true; state.run.progress.shortcut = true; state.run.progress.water.shortcutOpen = true;
      state.run.progress.shortcutGateOpen = true; toast('下层闸阀已打开 · 侧路捷径已连通');
    }
    state.world.applyRunState(state.run); saveGame(); return;
  }
  if (target.id === BLOCK.FENCE_GATE && target.x === INTERACTABLES.shortcutGate.x && target.z === INTERACTABLES.shortcutGate.z) {
    if (!state.run.progress.shortcut) { toast('先转动下层闸阀'); return; }
    state.run.progress.shortcutGateOpen = true;
    state.world.applyRunState(state.run); toast('捷径已打开'); saveGame(); return;
  }
}

function selectSlot(index) {
  cancelBowDraw();
  if (index < slotWeapons.length) {
    const weapon = slotWeapons[index];
    if (!isWeaponOwned(state.run, weapon)) { toast('尚未取得连发晶枪'); return false; }
    state.run.weaponId = weapon;
    weaponView.setWeapon(weapon);
  }
  state.selectedSlot = index;
  updateHud();
  return true;
}

function renderCrafting() {
  const inventory = loadSharedInventory();
  const stacks = [...inventory.slots, inventory.offhand, ...inventory.armor].filter(Boolean);
  $('#shared-bag').innerHTML = stacks.length ? stacks.map((stack) => {
    const item = ITEMS[stack.id];
    const durability = Number.isFinite(stack.durability) && item?.durability ? ` · 耐久 ${Math.max(0, Math.ceil(stack.durability))}/${item.durability}` : '';
    return `<span style="color:${item?.color || '#d9e5da'}">${item?.name || stack.id} ×${stack.count}${durability}</span>`;
  }).join('') : '<span>背包为空</span>';
  $('#materials-list').innerHTML = Object.entries(MATERIALS).map(([id, name]) => `<span>${name} <b>${state.run.materials[id] || 0}</b></span>`).join('') + `<span>遗迹碎片 <b>${state.run.relicFragments}</b></span>`;
  $('#recipe-list').innerHTML = RECIPES.map((recipe) => `<button data-recipe="${recipe.id}" ${canCraft(state.run, recipe.id) ? '' : 'disabled'}><strong>${recipe.name} ×${recipe.output.count}</strong><small>${recipe.ingredients.map(({ id, count }) => `${CRAFT_ITEM_NAMES[id]} ×${count}`).join(' · ')}</small></button>`).join('');
}

function cancelBowDraw() {
  if (!state.bowDraw) return;
  state.bowDraw = null;
  weaponView.cancelAction();
}

function reloadWeapon() {
  if (!state.combatReady || !state.run) return;
  cancelBowDraw();
  if (state.combat.reload(state.run)) {
    weaponView.startReload(state.run.reload.total);
    toast('装填中…');
  } else if (!state.run.reload) {
    const weapon = WEAPONS[state.run.weaponId];
    if (weapon.kind !== 'gun') toast('当前武器无需装填');
    else if (state.run.ammoReserve <= 0) toast('备用晶石弹不足');
    else toast('弹匣已满');
  }
  updateHud();
}

function updateBowDraw(delta) {
  if (!state.bowDraw) return;
  state.bowDraw.remaining -= delta;
  if (state.bowDraw.remaining > 0) return;
  state.bowDraw = null;
  const fired = state.combat.fire(player, camera, state.run);
  weaponView.attack('bow');
  if (fired) {
    weaponView.startNock(state.run.cooldowns.fire);
    saveGame();
  }
  updateHud();
}

function attack() {
  if (!state.combatReady) return;
  if (state.selectedSlot === 4) { mineBlock(); return; }
  if (state.selectedSlot === 6) { useBucket(); return; }
  if (state.selectedSlot === 5) {
    if (state.run.medkits <= 0) { toast('医疗晶不足'); return; }
    if (state.run.hp >= state.run.maxHp) { toast('生命已满'); return; }
    state.run.medkits--; state.run.hp = Math.min(state.run.maxHp, state.run.hp + 55 * (state.run.statsMods.healing || 1));
    toast('使用医疗晶 · 恢复 55 点生命'); saveGame(); updateHud(); return;
  }
  const weapon = WEAPONS[state.run.weaponId];
  if (weapon.kind === 'bow') {
    if (state.bowDraw || state.run.cooldowns.fire > 0 || state.run.reload) return;
    const duration = weapon.draw;
    state.bowDraw = { remaining: duration, total: duration };
    weaponView.startDraw(duration);
    updateHud();
    return;
  }
  if (state.run.reload) return;
  const fired = state.run.weaponId === 'iron_sword'
    ? state.combat.melee(player, camera, state.run)
    : state.combat.fire(player, camera, state.run);
  if (fired) weaponView.attack(state.run.weaponId);
  if (state.run.reload) weaponView.startReload(state.run.reload.total);
  updateHud();
}

function swapCharacter() {
  if (state.zone !== 'camp') { toast('只能在补给营地切换角色'); return; }
  if (state.run.cooldowns.swap > 0) return;
  const ids = Object.keys(CHARACTERS);
  state.run.characterId = ids[(ids.indexOf(state.run.characterId) + 1) % ids.length];
  weaponView.setCharacter(state.run.characterId);
  state.run.cooldowns.swap = 2;
  toast(`切换为 ${CHARACTERS[state.run.characterId].name} · 冷却共享`);
  updateHud(); saveGame();
}

function bindUi() {
  ui.characterCards.addEventListener('click', (event) => {
    const button = event.target.closest('[data-character]');
    if (button) {
      selectedCharacter = button.dataset.character;
      for (const card of ui.characterCards.children) card.setAttribute('aria-pressed', String(card === button));
    }
  });
  ui.continueBtn.addEventListener('click', continueRun);
  $('#talents-btn').addEventListener('click', showTalents);
  $('#start-btn').addEventListener('click', () => {
    if (hasContinueRun()) {
      showModal('开始新探索？', '<p>当前探索还未结束。开始新探索会替换本局进度，永久天赋保留。</p><div class="dialog-actions"><button data-dialog="close">保留本局</button><button data-dialog="restart">开始新探索</button></div>');
    } else startRun(selectedCharacter);
  });
  ui.modal.addEventListener('click', (event) => {
    const dialog = event.target.closest('[data-dialog]')?.dataset.dialog;
    const shop = event.target.closest('[data-shop]')?.dataset.shop;
    const talent = event.target.closest('[data-talent]')?.dataset.talent;
    if (dialog === 'close') closeModal();
    else if (dialog === 'restart') { closeModal(); startRun(selectedCharacter); }
    else if (dialog === 'retry-end') { closeModal(); endRun(state.endingStatus); }
    else if (dialog === 'swap') { swapCharacter(); closeModal(); }
    else if (dialog === 'supply') {
      if (state.run.progress.suppliesClaimed) { toast('本局补给已经领取'); return; }
      state.run.progress.suppliesClaimed = true;
      state.run.ammoReserve += 12; state.run.repairKits = Math.max(state.run.repairKits, 4); state.run.medkits += 1; state.run.bucketWater = 2;
      toast('补给已领取'); saveGame();
    }
    else if (shop) { const result = buyItem(state.run, shop, state.meta); toast(result.ok ? '购买成功' : result.reason, result.ok ? 'info' : 'error'); if (result.ok) { saveGame(); showDialog(state.npcs.find((npc) => npc.name.includes('商人'))); } }
    else if (talent) { const result = spendTalent(state.meta, talent); saveMeta(state.meta); showTalents(); refreshLanding(); }
  });
  ui.rewardCards.addEventListener('click', (event) => {
    const button = event.target.closest('[data-upgrade]');
    if (!button) return;
    const result = chooseUpgrade(state.run, Number(button.dataset.upgrade));
    if (!result.ok) return;
    if (state.run.pendingReward) showReward();
    else { ui.reward.classList.add('hidden'); state.modal = null; state.paused = false; }
    toast(`获得强化 · ${result.upgrade.name}`); saveGame(); updateHud();
  });
  $('#settlement-return').addEventListener('click', returnToLanding);
  $('#pause-return').addEventListener('click', returnToLanding);
  $('#manual-save').addEventListener('click', () => { if (saveGame()) $('#save-status').textContent = '本局与共享背包已保存'; });
  $('#pause-resume').addEventListener('click', () => { $('#pause-screen').classList.add('hidden'); state.paused = false; renderer.domElement.requestPointerLock(); });
  $('#checkpoint-btn').addEventListener('click', () => { $('#pause-screen').classList.add('hidden'); state.paused = false; respawnCheckpoint(); });
  $('#abandon-expedition').addEventListener('click', () => {
    if (!bankRelics()) return;
    state.finished = true;
    clearRun();
    if (window.parent !== window) window.parent.postMessage({ type: 'pve-end', outcome: 'abandoned', summary: null }, '*');
    else returnToLanding();
  });
  $('#inventory-close').addEventListener('click', closeModal);
  $('#inventory-screen').addEventListener('click', (event) => {
    const slot = event.target.closest('[data-slot]');
    if (slot && selectSlot(Number(slot.dataset.slot))) closeModal();
    const recipe = event.target.closest('[data-recipe]');
    if (recipe) {
      const result = craftItem(state.run, recipe.dataset.recipe);
      $('#craft-status').textContent = result.ok ? `已合成：${result.recipe.name}` : result.reason;
      if (result.ok) saveGame();
      renderCrafting();
      updateHud();
    }
  });
  renderer.domElement.addEventListener('click', () => { if (state.started && !state.paused && !document.pointerLockElement) renderer.domElement.requestPointerLock(); });
  renderer.domElement.addEventListener('mousedown', (event) => {
    if (!state.started || state.paused || state.modal) return;
    if (event.button === 0) attack();
    else if (event.button === 2) {
      if (state.selectedSlot === 6) useBucket();
      else if (state.target?.type === 'npc' || [BLOCK.CHEST, BLOCK.BROKEN_RAIL, BLOCK.ANVIL, BLOCK.FENCE_GATE].includes(state.target?.id)) interact();
      else if (state.selectedSlot === 4) placeBlock();
      else state.combat.blocking = true;
    }
  });
  document.addEventListener('mouseup', (event) => { if (event.button === 2 && state.combat) state.combat.blocking = false; });
  document.addEventListener('contextmenu', (event) => event.preventDefault());
  document.addEventListener('mousemove', (event) => {
    if (document.pointerLockElement !== renderer.domElement || state.paused || state.modal) return;
    if (performance.now() - pointerLockAt < 150) return;
    const movementX = clamp(event.movementX, -80, 80);
    const movementY = clamp(event.movementY, -80, 80);
    player.yaw -= movementX * 0.0016;
    player.pitch = clamp(player.pitch - movementY * 0.0016, -1.5, 1.5);
  });
  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement === renderer.domElement) { pointerLockAt = performance.now(); state.combatReady = true; }
    else { state.combatReady = false; cancelBowDraw(); keys.clear(); if (state.combat) state.combat.blocking = false; }
  });
  window.addEventListener('blur', () => { state.combatReady = false; cancelBowDraw(); keys.clear(); if (state.combat) state.combat.blocking = false; });
  document.addEventListener('keydown', (event) => {
    if (event.code === 'Escape') {
      if (state.modal === 'reward' || state.modal === 'settlement') return;
      if (state.modal) closeModal();
      else if (state.started) { cancelBowDraw(); state.paused = true; if (saveGame()) $('#save-status').textContent = '本局与共享背包已保存'; $('#pause-screen').classList.remove('hidden'); if (document.pointerLockElement) document.exitPointerLock(); }
      return;
    }
    if (!state.started || state.paused || state.modal) return;
    keys.add(event.code);
    if (event.repeat) return;
    if (event.code === 'KeyQ') { if (state.combatReady) state.combat.useSkill(player, camera, state.run); }
    else if (event.code === 'KeyR') reloadWeapon();
    else if (event.code === 'KeyB') useBucket();
    else if (event.code === 'Tab') { event.preventDefault(); swapCharacter(); }
    else if (event.code === 'KeyE') {
      cancelBowDraw();
      renderCrafting(); $('#craft-status').textContent = '';
      state.modal = 'inventory'; state.paused = true; $('#inventory-screen').classList.remove('hidden');
      if (document.pointerLockElement) document.exitPointerLock();
    }
    else if (/^Digit[1-7]$/.test(event.code)) selectSlot(Number(event.code.slice(-1)) - 1);
    updateHud();
  });
  document.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
  window.addEventListener('beforeunload', saveGame);
}

function animate() {
  requestAnimationFrame(animate);
  const delta = Math.min(clock.getDelta(), 0.05);
  if (state.started && state.run) {
    if (!state.paused && !state.modal && state.run.status === 'active') {
      state.run.elapsedMs += delta * 1000;
      state.controlDelay = Math.max(0, state.controlDelay - delta);
      updatePlayer(delta);
      syncCamera();
      if (state.combatReady && state.run.status === 'active') {
        updateBowDraw(delta);
        state.combat.update(delta, player, camera, state.run);
      }
      syncCamera();
      if (state.combatReady && state.run.status === 'active' && !state.run.pendingReward) {
        state.boss.update(delta, player);
        if (state.run.status === 'active') {
          state.world.updateWater(delta);
          state.world.updateFluids(delta);
          state.world.updateChunks(player.position);
          enterZone(zoneFromPosition(player.position.x, player.position.z));
          spawnRoom(roomForZone(state.zone));
          if (!state.run.progress.spawnedRooms.includes('camp') && !isSafeZone(player.position.x, player.position.z)) spawnRoom('camp');
          checkRoomClear(roomForZone(state.zone));
          const { x, y, z } = player.position;
          const inArena = Math.abs(x) <= 12 && y >= 58.5 && y < 64 && z >= 114 && z < 134;
          if (inArena && state.boss.state === 'dormant' && !state.run.progress.bossDefeated) {
            state.boss.spawn(state.run.layout.bossVariation, state.run.layout.finalBoss || 'colossus');
          }
          state.run.cooldowns.swap = Math.max(0, state.run.cooldowns.swap - delta);
          state.saveTimer += delta;
          if (state.saveTimer >= 10) { state.saveTimer = 0; saveGame(); }
        }
      }
    }
    if (!state.modal && state.run.status === 'active' && state.run.pendingReward) showReward();
    updateTarget();
    state.hudTimer += delta;
    if (state.hudTimer >= 0.1) { state.hudTimer = 0; updateDaylight(); updateHud(); drawMinimap(); }
  }
  weaponView.update(state.paused || state.modal ? 0 : delta);
  if (state.started && state.run) {
    atmosphere.update(skyMinutes, skyDaylight, camera.position, skyInMine);
    if (!skyInMine) scene.fog.color.copy(atmosphere.horizonColor);
    if (lantern.visible) lantern.position.copy(camera.position);
  }
  renderer.render(scene, camera);
}

bindUi();
refreshLanding();
ui.loading.classList.add('hidden');
animate();
const expeditionEntry = new URLSearchParams(location.search).get('entry') === 'expedition';
recoverHubTransaction().then(() => {
  if (!expeditionEntry) return;
  const params = new URLSearchParams(location.search);
  setTimeout(() => {
    if (hasContinueRun() || params.get('action') === 'continue') continueRun();
    else startRun(CHARACTERS[params.get('character')] ? params.get('character') : selectedCharacter);
  }, 120);
});
