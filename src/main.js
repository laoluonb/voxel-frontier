import './style.css';
import * as THREE from 'three';
import { VoxelWorld, BLOCK, BLOCKS, WORLD_HEIGHT, TERRAIN_OFFSET, CHUNK_SIZE, VIEW_DISTANCE, CROP_GROWTH_SECONDS } from './world.js';
import { ITEMS, RECIPES, SMELTING, Inventory, matchRecipe, recipeRequirements, consumeRecipeItems, canFitRecipe, createFurnaceState, tickFurnace, getItemIcon, splitItemStack, mergeItemDrop, ENCHANTMENTS, canEnchantStack, getEnchantCost, enchantStack, enchantmentField, getEnchantLevel, getEnchantBookUpgrade, applyEnchantBook } from './items.js';
import { VILLAGER_PROFESSIONS, VILLAGER_OFFERS, TRADE_LEVEL_NAMES, TRADE_LEVEL_XP, getVillagerOffers, getTradeStatus, executeVillagerTrade, getWarehouseIronPickaxeOrder, getWarehouseIronPickaxeOrderStatus, executeWarehouseIronPickaxeOrder } from './trading.js';
import { createSurvivalState, damageSurvival, healSurvival, eatFood, fallDamage, tickSurvival, addPlayerXp, getPlayerLevel, getXpForLevel, spendPlayerLevels, MAX_HEALTH, MAX_HUNGER, MAX_OXYGEN } from './survival.js';
import { MonsterManager, MONSTER } from './monsters.js';
import { SheepManager, SHEEP, ChickenManager, CHICKEN, CowManager, COW, animalCollider } from './animals.js';
import { ArrowManager } from './projectiles.js';
import { BoatManager } from './boats.js';
import { MinecartManager } from './minecarts.js';
import { createHopperState, sanitizeHopperState, updateHoppers } from './hoppers.js';
import { createFishingState, castFishing, updateFishing, reelFishing } from './fishing.js';
import { VILLAGE_QUEST, REBUILD_QUEST_ID, TOWER_QUEST_ID, SUPPLY_QUEST_ID, QUEST_DEFINITIONS, REBUILD_OPTIONS, getActiveQuest, getTrackedQuest, getTrackedQuestObjective, setTrackedQuest, getVillageMineEntrance, getVillageQuestVillage, getVillageQuestStatus, getVillageQuestObjective, acceptVillageQuest, acceptTowerQuest, collectMinerLog, completeTowerQuest, completeVillageQuest, advanceVillageQuest, useExistingIronIngot, chooseVillageRebuild, acceptSupplyQuest, repairSupplySegment, loadSupplyCart, finishSupplyDelivery, completeSupplyQuest, addQuestLog } from './quest.js';
import { loadWorldLibrary, getWorldSave, saveWorld, createWorldSlot, deleteWorldSlot, setLastPlayedWorld, WorldSaveConflictError, WorldSaveDeletedError } from './saves.js';
import { createExplorationState, restoreExplorationState, recordExploredChunk, discoverNearbyRuins, buildMapView, getRuinSite } from './exploration.js';
import { loadSharedInventory, saveSharedInventory } from './shared-inventory.js';
import { CHARACTERS } from './adventure/config.js';

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (min, max, value) => {
  const t = clamp((value - min) / (max - min), 0, 1);
  return t * t * (3 - 2 * t);
};
const CREATIVE_BLOCKS = Object.values(ITEMS).filter((item) => item.type === 'block');
const CREATIVE_TOOLS = Object.values(ITEMS).filter((item) => item.type === 'tool');
const CREATIVE_CROPS = ['wheat', 'wheat_seeds', 'potato', 'baked_potato', 'bread', 'rotten_flesh', 'raw_mutton', 'cooked_mutton', 'raw_chicken', 'cooked_chicken', 'raw_beef', 'cooked_beef', 'raw_fish', 'cooked_fish', 'leather', 'book', 'enchanted_book', 'feather', 'bone', 'bone_meal', 'flint', 'string', 'charcoal', 'map', 'boat', 'wool', 'oak_sapling', 'birch_sapling', 'brown_mushroom', 'red_mushroom', 'bowl', 'mushroom_stew', 'sugarcane', 'sugar', 'paper', 'cookie'].map((id) => ITEMS[id]);
const CREATIVE_EQUIPMENT = ['wooden_sword', 'stone_sword', 'iron_sword', 'diamond_sword', 'ruin_blade', 'bow', 'shield', 'iron_helmet', 'iron_chestplate', 'iron_leggings', 'iron_boots', 'diamond_helmet', 'diamond_chestplate', 'diamond_leggings', 'diamond_boots'].map((id) => ITEMS[id]);
const renderCreativeCards = (items) => items.map((item) => `<button class="recipe-card creative-card ${state.selectedCreativeItem === item.id ? 'active' : ''}" data-creative="${item.id}"><img src="${getItemIcon(item.id)}" alt=""><div><strong>${item.name}</strong><small>无限${item.type === 'tool' ? '工具' : '材料'}</small></div><span>+${Math.min(64, item.maxStack)}</span></button>`).join('');

const ui = {
  canvas: $('#game-canvas'),
  pointerLockRetry: $('#pointer-lock-retry-btn'),
  loading: $('#loading-screen'),
  loadingText: $('#loading-text'),
  start: $('#start-screen'),
  pause: $('#pause-screen'),
  character: $('#character-screen'),
  hud: $('#hud'),
  death: $('#death-screen'),
  armorGrid: $('#armor-grid'),
  inventory: $('#inventory-screen'),
  trade: $('#trade-screen'),
  tradeInventory: $('#trade-inventory'),
  tradeOffers: $('#trade-offers'),
  help: $('#help-screen'),
  temporaryExit: $('#temporary-exit-screen'),
  saveConflict: $('#save-conflict-screen'),
  saveFailure: $('#save-failure-screen'),
  seedInput: $('#seed-input'),
  worldList: $('#world-list'),
  worldCount: $('#world-count'),
  hotbar: $('#hotbar'),
  inventoryGrid: $('#inventory-grid'),
  hopperGrid: $('#hopper-grid'),
  hopperOutputBtn: $('#hopper-output-btn'),
  craftGrid: $('#craft-grid'),
  craftOutput: $('#craft-output'),
  recipeList: $('#recipe-list'),
  recipeBook: $('#recipe-book'),
  map: $('#map-screen'),
  mapGrid: $('#map-grid'),
  mapSummary: $('#map-summary'),
  mapTargetSummary: $('#map-target-summary'),
  mapQuestSummary: $('#map-quest-summary'),
  enchant: $('#enchant-screen'),
  enchantItem: $('#enchant-item'),
  enchantOptions: $('#enchant-options'),
  anvil: $('#anvil-screen'),
  anvilBook: $('#anvil-book'),
  anvilTargets: $('#anvil-targets'),
  anvilPreview: $('#anvil-preview'),
  anvilConfirm: $('#confirm-anvil-enchant-btn'),
  tooltip: $('#tooltip'),
  importFile: $('#import-file'),
};

const DAY_LENGTH_SECONDS = 1800;

const state = {
  world: null,
  inventory: new Inventory(),
  survival: createSurvivalState(),
  deathLocation: null,
  navigation: { death: true, bed: true },
  seedLabel: '',
  seedNumber: 0,
  activeWorldId: null,
  temporaryWorld: false,
  saveRevision: 0,
  saveConflictNotified: false,
  lastSaveError: null,
  saveQueue: Promise.resolve(),
  savePending: false,
  mode: 'survival',
  newWorldMode: 'survival',
  gameStarted: false,
  paused: false,
  modal: null,
  selectedRecipe: 'planks',
  selectedCreativeItem: 'grass',
  craftSize: 2,
  craftSlots: Array(9).fill(null),
  furnaces: new Map(),
  activeFurnaceKey: null,
  activeFurnace: null,
  chests: new Map(),
  hoppers: new Map(),
  activeHopperKey: null,
  activeChestKey: null,
  respawn: null,
  exploration: createExplorationState(),
  exploredChunk: '',
  ridingBoat: null,
  fishing: createFishingState(),
  fishingPosition: new THREE.Vector3(),
  activeTraderKey: null,
  towerEncounterSpawned: false,
  towerEncounterEntity: null,
  towerRecoveryDropSpawned: false,
  towerDeliveryError: '',
  anvil: null,
  timeOfDay: 0.34,
  day: 1,
  saveDirty: false,
  autoSaveTimer: 0,
  audioEnabled: true,
  target: null,
  mining: false,
  bowCharging: false,
  bowCharge: 0,
  shieldBlocking: false,
  mineProgress: 0,
  mineTargetKey: '',
  jumpQueued: false,
  changingWorld: false,
  worldSwitchPending: false,
  worldSession: 0,
  pointerLockFailed: false,
  ironPickupNoticeAt: -Infinity,
  dragSource: null,
  dragSnapshot: null,
};

const player = {
  position: new THREE.Vector3(),
  velocityY: 0,
  grounded: false,
  peakY: -Infinity,
  wasGrounded: false,
  climbing: false,
  attackTimer: 0,
  yaw: 0,
  pitch: -0.12,
  bobPhase: 0,
  moving: false,
};

const keys = new Set();
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(74, innerWidth / innerHeight, 0.08, 150);
camera.rotation.order = 'YXZ';
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
ui.canvas.appendChild(renderer.domElement);

const clock = new THREE.Clock();
let pointerLockAcquiredAt = 0;
const raycasterDirection = new THREE.Vector3();
const dropPathDirection = new THREE.Vector3();
const particleGeometry = new THREE.BoxGeometry(0.085, 0.085, 0.085);
const particles = [];
const itemDrops = [];
const dropGeometry = new THREE.BoxGeometry(0.3, 0.3, 0.3);
const dropMaterials = new Map();
const dropIconTextures = new Map();
const bobberMesh = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshBasicMaterial({ color: '#e35b4f' }));
bobberMesh.visible = false;
scene.add(bobberMesh);
const fishingLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: '#d8d2bd' }));
fishingLine.visible = false;
scene.add(fishingLine);
let audioContext = null;
let noiseBuffer = null;
let hudTimer = 0;
let furnaceUiTimer = 0;
let torchTimer = 0;
let menuTime = 0;

const hemisphere = new THREE.HemisphereLight(0xc9e4f4, 0x5d5039, 1.7);
scene.add(hemisphere);
const sunlight = new THREE.DirectionalLight(0xffe2ad, 2.7);
sunlight.castShadow = true;
sunlight.shadow.mapSize.set(2048, 2048);
sunlight.shadow.camera.left = -28;
sunlight.shadow.camera.right = 28;
sunlight.shadow.camera.top = 28;
sunlight.shadow.camera.bottom = -28;
sunlight.shadow.camera.near = 1;
sunlight.shadow.camera.far = 110;
sunlight.shadow.bias = -0.00035;
sunlight.shadow.normalBias = 0.035;
scene.add(sunlight);
scene.add(sunlight.target);

const skyMaterial = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  uniforms: {
    topColor: { value: new THREE.Color('#68b3e2') },
    bottomColor: { value: new THREE.Color('#dcecf0') },
    offset: { value: 18 },
    exponent: { value: 0.72 },
  },
  vertexShader: `
    varying vec3 vWorldPosition;
    void main() {
      vec4 worldPosition = modelMatrix * vec4(position, 1.0);
      vWorldPosition = worldPosition.xyz;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform vec3 topColor;
    uniform vec3 bottomColor;
    uniform float offset;
    uniform float exponent;
    varying vec3 vWorldPosition;
    void main() {
      float h = normalize(vWorldPosition + vec3(0.0, offset, 0.0)).y;
      gl_FragColor = vec4(mix(bottomColor, topColor, pow(max(h, 0.0), exponent)), 1.0);
    }
  `,
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(120, 24, 16), skyMaterial);
sky.renderOrder = -10;
scene.add(sky);
scene.fog = new THREE.Fog('#c7dfe4', 28, (VIEW_DISTANCE + 0.5) * CHUNK_SIZE);

const sunMesh = new THREE.Mesh(new THREE.SphereGeometry(4.2, 20, 16), new THREE.MeshBasicMaterial({ color: '#ffe2a0', fog: false }));
const moonMesh = new THREE.Mesh(new THREE.SphereGeometry(3.2, 20, 16), new THREE.MeshBasicMaterial({ color: '#dbe8f3', fog: false }));
scene.add(sunMesh, moonMesh);

const starPositions = [];
for (let i = 0; i < 850; i++) {
  const theta = Math.random() * Math.PI * 2;
  const y = 0.12 + Math.random() * 0.88;
  const radius = Math.sqrt(1 - y * y);
  starPositions.push(Math.cos(theta) * radius * 102, y * 102, Math.sin(theta) * radius * 102);
}
const starGeometry = new THREE.BufferGeometry();
starGeometry.setAttribute('position', new THREE.Float32BufferAttribute(starPositions, 3));
const starMaterial = new THREE.PointsMaterial({ color: '#e5efff', size: 0.34, transparent: true, opacity: 0, depthWrite: false, fog: false });
const stars = new THREE.Points(starGeometry, starMaterial);
scene.add(stars);

const cloudGroup = new THREE.Group();
const cloudMaterial = new THREE.MeshLambertMaterial({ color: '#ffffff', transparent: true, opacity: 0.72, depthWrite: false });
const cloudGeometry = new THREE.BoxGeometry(1, 1, 1);
for (let i = 0; i < 22; i++) {
  const cloud = new THREE.Group();
  const pieces = 3 + Math.floor(Math.random() * 4);
  for (let j = 0; j < pieces; j++) {
    const mesh = new THREE.Mesh(cloudGeometry, cloudMaterial);
    mesh.position.set(j * 3.1, Math.random() * 1.2, (Math.random() - 0.5) * 3);
    mesh.scale.set(4 + Math.random() * 4, 1.1 + Math.random() * 1.4, 3 + Math.random() * 3);
    cloud.add(mesh);
  }
  cloud.position.set((Math.random() - 0.5) * 150, TERRAIN_OFFSET + 31 + Math.random() * 12, (Math.random() - 0.5) * 130);
  cloud.userData.speed = 0.22 + Math.random() * 0.18;
  cloudGroup.add(cloud);
}
scene.add(cloudGroup);

const selectionBox = new THREE.LineSegments(
  new THREE.EdgesGeometry(new THREE.BoxGeometry(1.006, 1.006, 1.006)),
  new THREE.LineBasicMaterial({ color: '#f2edcf', transparent: true, opacity: 0.85, depthTest: false }),
);
selectionBox.renderOrder = 20;
selectionBox.visible = false;
scene.add(selectionBox);

const crackTextures = Array.from({ length: 9 }, (_, stage) => {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.strokeStyle = 'rgba(15,18,15,.88)';
  ctx.lineWidth = 2.2;
  const branches = 2 + stage * 2;
  for (let i = 0; i < branches; i++) {
    const angle = (i / branches) * Math.PI * 2 + stage * 0.47;
    const length = 9 + stage * 2.7;
    ctx.beginPath();
    ctx.moveTo(32, 32);
    ctx.lineTo(32 + Math.cos(angle) * length * 0.55, 32 + Math.sin(angle) * length * 0.55);
    ctx.lineTo(32 + Math.cos(angle + 0.28) * length, 32 + Math.sin(angle + 0.28) * length);
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  return texture;
});
const crackMaterial = new THREE.MeshBasicMaterial({ map: crackTextures[0], transparent: true, opacity: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
const crackMesh = new THREE.Mesh(new THREE.BoxGeometry(1.009, 1.009, 1.009), crackMaterial);
crackMesh.visible = false;
crackMesh.renderOrder = 15;
scene.add(crackMesh);

const torchLights = Array.from({ length: 6 }, () => {
  const light = new THREE.PointLight('#ffb454', 0, 18, 1.35);
  scene.add(light);
  return light;
});
const offhandView = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false }));
offhandView.position.set(-0.56, -0.43, -0.78);
offhandView.scale.set(0.38, 0.38, 0.38);
offhandView.visible = false;
offhandView.renderOrder = 999;
camera.add(offhandView);
const shieldView = new THREE.Group();
const shieldFaceMaterial = new THREE.MeshBasicMaterial({ color: '#8a5b35', depthTest: false, depthWrite: false, toneMapped: false });
const shieldRimMaterial = new THREE.MeshBasicMaterial({ color: '#c8d0d2', depthTest: false, depthWrite: false, toneMapped: false });
const shieldEmblemMaterial = new THREE.MeshBasicMaterial({ color: '#f0d27a', depthTest: false, depthWrite: false, toneMapped: false });
const shieldPart = (size, position, material) => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.position.set(...position);
  mesh.renderOrder = material === shieldEmblemMaterial ? 1001 : material === shieldFaceMaterial ? 1000 : 999;
  shieldView.add(mesh);
};
shieldPart([0.46, 0.5, 0.07], [0, 0, 0], shieldRimMaterial);
shieldPart([0.38, 0.42, 0.025], [0, 0, 0.048], shieldFaceMaterial);
shieldPart([0.52, 0.1, 0.075], [0, 0.22, 0], shieldRimMaterial);
shieldPart([0.34, 0.12, 0.075], [0, -0.25, 0], shieldRimMaterial);
shieldPart([0.075, 0.32, 0.025], [0, 0, 0.068], shieldEmblemMaterial);
shieldPart([0.27, 0.07, 0.025], [0, 0.025, 0.069], shieldEmblemMaterial);
shieldView.position.set(-0.56, -0.43, -0.78);
shieldView.rotation.set(0.08, 0.28, 0.08);
shieldView.scale.setScalar(0.72);
shieldView.visible = false;
camera.add(shieldView);
scene.add(camera);
const monsterManager = new MonsterManager(scene, { onDeath: (entity) => {
  dropMonsterLoot(entity);
  if (state.towerEncounterEntity === entity) {
    state.towerEncounterEntity = null;
    const tower = state.world?.quest?.quests?.[TOWER_QUEST_ID];
    if (tower && tower.phase === 'active') {
      tower.encounterDefeated = true;
      state.saveDirty = true;
      toast('瞭望塔守卫已击败 · 可以安全搜寻中央宝箱');
    }
  }
} });
const sheepManager = new SheepManager(scene, { onDeath: dropSheepLoot });
const chickenManager = new ChickenManager(scene, { onDeath: dropChickenLoot });
const cowManager = new CowManager(scene, { onDeath: dropCowLoot });
const boatManager = new BoatManager(scene);
const minecartManager = new MinecartManager(scene);
const arrowManager = new ArrowManager(scene, {
  onRecover: (arrow) => spawnItemDrop('arrow', 1, arrow.position.x, arrow.position.y, arrow.position.z),
  onPlayerHit: (damage, source) => hurtPlayer(damage, '骸骨弓手的箭', source),
  onEntityHit: (type, entity) => {
    if (type === 'monster' && entity.ranged) toast('骸骨弓手被箭命中');
  },
});
const offhandTextureCache = new Map();

function seedHash(value) {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function randomSeed() {
  return String(Math.floor(100000 + Math.random() * 899999999));
}

function toast(message, type = 'info') {
  const element = document.createElement('div');
  element.className = `toast ${type}`;
  const text = document.createElement('span');
  text.textContent = message;
  element.appendChild(text);
  $('#toast-stack').appendChild(element);
  setTimeout(() => {
    element.classList.add('out');
    setTimeout(() => element.remove(), 320);
  }, 3000);
}

function ensureAudio() {
  if (!state.audioEnabled) return;
  if (!audioContext) {
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
    const length = Math.floor(audioContext.sampleRate * 0.16);
    noiseBuffer = audioContext.createBuffer(1, length, audioContext.sampleRate);
    const channel = noiseBuffer.getChannelData(0);
    for (let i = 0; i < length; i++) channel[i] = (Math.random() * 2 - 1) * (1 - i / length);
  }
  if (audioContext.state === 'suspended') audioContext.resume();
}

function playSound(kind) {
  if (!state.audioEnabled) return;
  ensureAudio();
  if (!audioContext) return;
  const now = audioContext.currentTime;
  if (kind === 'dig' || kind === 'break') {
    const source = audioContext.createBufferSource();
    source.buffer = noiseBuffer;
    const filter = audioContext.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = kind === 'break' ? 720 : 1250;
    const gain = audioContext.createGain();
    gain.gain.setValueAtTime(kind === 'break' ? 0.1 : 0.045, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    source.connect(filter).connect(gain).connect(audioContext.destination);
    source.start(now);
    source.stop(now + 0.15);
    return;
  }
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  oscillator.type = kind === 'place' ? 'triangle' : 'sine';
  const frequency = kind === 'place' ? 190 : kind === 'pickup' ? 660 : 420;
  oscillator.frequency.setValueAtTime(frequency, now);
  oscillator.frequency.exponentialRampToValueAtTime(frequency * (kind === 'place' ? 0.62 : 1.35), now + 0.09);
  gain.gain.setValueAtTime(0.045, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
  oscillator.connect(gain).connect(audioContext.destination);
  oscillator.start(now);
  oscillator.stop(now + 0.12);
}

function toggleSound() {
  state.audioEnabled = !state.audioEnabled;
  $('#sound-btn').textContent = state.audioEnabled ? '♪' : '×';
  $('#sound-btn').style.opacity = state.audioEnabled ? '1' : '.55';
  $('#pause-settings-btn').textContent = `声音：${state.audioEnabled ? '开' : '关'}`;
  if (state.audioEnabled) { ensureAudio(); playSound('click'); }
}

function destroyWorld() {
  if (!state.world) return;
  const world = state.world;
  world.group.traverse((object) => {
    if (object.geometry) object.geometry.dispose();
    if (object.material && object.material !== world.opaqueMaterial && object.material !== world.transparentMaterial) object.material.dispose();
  });
  world.opaqueMaterial.dispose();
  world.transparentMaterial.dispose();
  world.atlas.dispose();
  scene.remove(world.group);
  state.world = null;
}

function sanitizeStack(stack) {
  if (!stack || !ITEMS[stack.id] || !Number.isFinite(stack.count) || stack.count <= 0) return null;
  return { id: stack.id, count: Math.min(stack.count, ITEMS[stack.id].maxStack), durability: stack.durability ?? ITEMS[stack.id].durability ?? null, ...enchantmentField(stack.enchantments) };
}

function sanitizeFurnaceState(data) {
  const furnace = createFurnaceState();
  if (Array.isArray(data?.slots)) furnace.slots = Array.from({ length: 3 }, (_, index) => sanitizeStack(data.slots[index]));
  furnace.burn = Math.max(0, Number(data?.burn) || 0);
  furnace.burnMax = Math.max(0, Number(data?.burnMax) || 0);
  furnace.progress = Math.max(0, Number(data?.progress) || 0);
  furnace.inputId = typeof data?.inputId === 'string' ? data.inputId : furnace.slots[0]?.id || null;
  return furnace;
}

function sanitizeChestState(data) {
  return Array.from({ length: 27 }, (_, index) => sanitizeStack(Array.isArray(data) ? data[index] : data?.slots?.[index]));
}

function migrateSaveHeight(save) {
  if (!save || !Number.isInteger(save.version) || save.version >= 3) return save;
  const shiftPosition = (position) => position && Number.isFinite(position.y)
    ? { ...position, y: position.y + TERRAIN_OFFSET }
    : position;
  return {
    ...save,
    version: 3,
    player: save.player ? { ...save.player, position: shiftPosition(save.player.position) } : save.player,
    drops: Array.isArray(save.drops) ? save.drops.map((drop) => ({ ...drop, position: shiftPosition(drop.position) })) : save.drops,
    furnaces: Array.isArray(save.furnaces) ? save.furnaces.map(([key, furnace]) => {
      const coordinates = typeof key === 'string' ? key.split(',').map(Number) : [];
      const migratedKey = coordinates.length === 3 && coordinates.every(Number.isInteger)
        ? `${coordinates[0]},${coordinates[1] + TERRAIN_OFFSET},${coordinates[2]}`
        : key;
      return [migratedKey, furnace];
    }) : save.furnaces,
  };
}

function createWorld(seedLabel, mode, save = null, preview = false, worldId = null) {
  if (save) save = migrateSaveHeight(save);
  state.worldSession++;
  state.changingWorld = true;
  setPointerLockFailed(false);
  clearItemDrops();
  monsterManager.clear();
  boatManager.clear();
  minecartManager.clear();
  state.ridingBoat = null;
  state.fishing = createFishingState();
  bobberMesh.visible = false;
  fishingLine.visible = false;
  destroyWorld();
  state.seedLabel = String(seedLabel || randomSeed()).slice(0, 24);
  state.seedNumber = seedHash(state.seedLabel);
  state.activeWorldId = worldId;
  state.temporaryWorld = false;
  state.saveQueue = Promise.resolve();
  state.savePending = false;
  state.saveRevision = Number.isInteger(save?.revision) && save.revision >= 0 ? save.revision : 0;
  state.saveConflictNotified = false;
  state.mode = mode === 'creative' ? 'creative' : 'survival';
  state.survival = createSurvivalState(save?.survival);
  state.survival.dead = false;
  state.survival.health = Math.max(1, state.survival.health);
  state.deathLocation = save?.deathLocation && [save.deathLocation.x, save.deathLocation.y, save.deathLocation.z].every(Number.isFinite)
    ? { x: save.deathLocation.x, y: save.deathLocation.y, z: save.deathLocation.z }
    : null;
  state.navigation = { death: save?.navigation?.death !== false, bed: save?.navigation?.bed !== false };
  state.exploration = restoreExplorationState(save?.exploration);
  state.exploredChunk = '';
  state.day = save ? Math.max(1, Number(save.day) || 1) : 1;
  state.world = new VoxelWorld(scene, state.seedNumber, state.day);
  state.inventory = new Inventory();
  state.inventory.fromJSON(loadSharedInventory(localStorage));
  state.furnaces.clear();
  state.activeFurnace = null;
  state.activeFurnaceKey = null;
  state.chests.clear();
  state.hoppers.clear();
  state.activeHopperKey = null;
  state.activeChestKey = null;
  state.anvil = null;
  state.respawn = null;
  state.activeTraderKey = null;
  state.towerEncounterSpawned = false;
  state.towerEncounterEntity = null;
  state.towerRecoveryDropSpawned = false;
  state.towerDeliveryError = '';
  state.craftSlots.fill(null);
  state.craftSize = 2;
  state.timeOfDay = 0.34;
  state.mineProgress = 0;
  state.mining = false;
  state.bowCharging = false;
  state.bowCharge = 0;
  state.shieldBlocking = false;
  state.target = null;
  state.saveDirty = false;
  state.autoSaveTimer = 0;
  keys.clear();

  if (save) {
    state.world.loadData(save.world);
    state.craftSize = save.craftSize === 3 || (!save.craftSize && Array.isArray(save.craftSlots) && save.craftSlots.slice(4).some(Boolean)) ? 3 : 2;
    state.craftSlots = Array.from({ length: 9 }, (_, index) => sanitizeStack(save.craftSlots?.[index]));
    state.inventory.cursor = sanitizeStack(save.cursor);
    state.timeOfDay = clamp(Number.isFinite(Number(save.timeOfDay)) ? Number(save.timeOfDay) : 0.34, 0, 0.9999);
    state.day = Math.max(1, Number(save.day) || 1);
    if (Array.isArray(save.furnaces)) {
      save.furnaces.forEach(([key, data]) => {
        if (typeof key === 'string') state.furnaces.set(key, sanitizeFurnaceState(data));
      });
    }
    if (Array.isArray(save.chests)) {
      save.chests.forEach(([key, data]) => {
        if (typeof key === 'string') state.chests.set(key, sanitizeChestState(data));
      });
    }
    if (Array.isArray(save.hoppers)) {
      save.hoppers.forEach(([key, data]) => {
        if (typeof key === 'string') state.hoppers.set(key, sanitizeHopperState(data));
      });
    }
    const respawn = save.respawn;
    state.respawn = respawn && [respawn.x, respawn.y, respawn.z].every(Number.isFinite)
      ? { x: respawn.x, y: respawn.y, z: respawn.z }
      : null;
    const position = save.player?.position;
    if (position && [position.x, position.y, position.z].every(Number.isFinite)) {
      player.position.set(position.x, clamp(position.y, 1, WORLD_HEIGHT - 3), position.z);
    } else player.position.copy(state.world.getSpawn());
    player.yaw = Number(save.player?.yaw) || 0;
    player.pitch = clamp(Number(save.player?.pitch) || -0.12, -1.5, 1.5);
  } else {
    player.position.copy(state.world.getSpawn());
    player.yaw = 0.2;
    player.pitch = -0.12;
  }
  state.world.updateChunks(player.position, true);
  if (!state.world.canPlayerFit(player.position.x, player.position.y, player.position.z)) {
    let safe = null;
    for (let radius = 0; radius <= 8 && !safe; radius++) {
      for (let dz = -radius; dz <= radius && !safe; dz++) for (let dx = -radius; dx <= radius; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== radius) continue;
        for (let dy = 3; dy >= -6; dy--) {
          const candidate = player.position.clone().add(new THREE.Vector3(dx, dy, dz));
          if (state.world.canPlayerFit(candidate.x, candidate.y, candidate.z) && hasFootSupport(candidate)) { safe = candidate; break; }
        }
      }
    }
    if (safe) player.position.copy(safe);
    else player.position.copy(state.world.getSpawn());
    state.world.updateChunks(player.position, true);
  }
  const startChunkX = Math.floor(player.position.x / CHUNK_SIZE);
  const startChunkZ = Math.floor(player.position.z / CHUNK_SIZE);
  if (recordExploredChunk(state.exploration, startChunkX, startChunkZ)) state.saveDirty = true;
  if (discoverNearbyRuins(state.exploration, state.seedNumber, player.position.x, player.position.z, (site) => state.world.isRuinSiteValid(site))) state.saveDirty = true;
  state.exploredChunk = `${startChunkX},${startChunkZ}`;
  sheepManager.restore(save?.animals);
  chickenManager.restore(save?.chickens);
  cowManager.restore(save?.cows);
  boatManager.restore(save?.boats);
  minecartManager.restore(save?.minecarts);
  rescueStuckAnimals();
  if (state.world.ensureVillageMineOre()) state.saveDirty = true;
  state.world.restoreVillageConstructionPreview();
  if (Array.isArray(save?.drops)) {
    for (const data of save.drops) {
      const stack = sanitizeStack(data);
      const { x, y, z } = data.position || {};
      if (!stack || ![x, y, z].every(Number.isFinite)) continue;
      const drop = spawnItemDrop(stack.id, stack.count, x, y, z, stack.durability, false, stack.enchantments);
      if (!drop) continue;
      drop.mesh.position.set(x, y, z);
      const velocity = data.velocity || {};
      drop.velocity.set(
        clamp(Number(velocity.x) || 0, -20, 20),
        clamp(Number(velocity.y) || 0, -30, 20),
        clamp(Number(velocity.z) || 0, -20, 20)
      );
      drop.age = clamp(Number(data.age) || 0, 0, 300);
      drop.delay = clamp(Number(data.delay) || 0, 0, 300);
      drop.grounded = data.grounded === true;
      drop.mergeOnGround = data.mergeOnGround === true;
    }
  }
  player.velocityY = 0;
  player.grounded = false;
  player.wasGrounded = false;
  player.peakY = -Infinity;
  player.climbing = false;
  player.attackTimer = 0;
  state.gameStarted = !preview;
  state.paused = false;
  state.modal = null;
  ui.death.classList.add('hidden');
  state.changingWorld = false;
  ui.seedInput.value = state.seedLabel;
  $('#hud-seed').textContent = state.seedLabel;
  $('#hud-mode').textContent = state.mode === 'creative' ? '创造' : '生存';
  $('#pause-world-info').textContent = `种子 · ${state.seedLabel} · ${state.mode === 'creative' ? '创造模式' : '生存模式'}`;
  refreshHotbar();
  refreshHud();
  updateCamera(0);
  return state.world;
}

function isCurrentWorldSession(session, world) {
  return state.worldSession === session && state.world === world;
}

function enterWorld() {
  ensureAudio();
  state.gameStarted = true;
  state.paused = false;
  state.modal = null;
  ui.start.classList.add('hidden');
  ui.pause.classList.add('hidden');
  ui.temporaryExit.classList.add('hidden');
  ui.saveConflict.classList.add('hidden');
  ui.saveFailure.classList.add('hidden');
  ui.death.classList.add('hidden');
  ui.inventory.classList.add('hidden');
  ui.trade.classList.add('hidden');
  ui.help.classList.add('hidden');
  ui.hud.classList.remove('hidden');
  $('#control-hints').style.opacity = '1';
  setTimeout(() => { $('#control-hints').style.opacity = '.45'; }, 12000);
  requestPointerLock();
  toast(state.mode === 'creative' ? '创造模式：无限资源，空格上升，Shift 下降' : 'WASD 移动 · 左键采集 · 右键放置 · E 背包');
}

function setPointerLockFailed(failed) {
  state.pointerLockFailed = failed;
  ui.pointerLockRetry.classList.toggle('hidden', !failed || !state.gameStarted || state.paused || Boolean(state.modal));
}

function requestPointerLock(retry = false) {
  if (!state.gameStarted || state.paused || state.modal || (state.pointerLockFailed && !retry)) return;
  setPointerLockFailed(false);
  try {
    const result = renderer.domElement.requestPointerLock();
    if (result?.catch) result.catch(() => setPointerLockFailed(true));
  } catch {
    setPointerLockFailed(true);
  }
}

function selectedSurvivalCharacter() {
  const id = localStorage.getItem('voxel-frontier-selected-character-v1');
  return CHARACTERS[id] ? id : 'aolan';
}

function refreshCharacterButton() {
  $('#pause-character-btn').textContent = `切换角色 · ${CHARACTERS[selectedSurvivalCharacter()].name}`;
}

function showCharacterSelect() {
  state.paused = true;
  state.modal = 'character';
  ui.pause.classList.add('hidden');
  ui.character.classList.remove('hidden');
  const selected = selectedSurvivalCharacter();
  $('#character-options').innerHTML = Object.values(CHARACTERS).map((character) => `<button data-survival-character="${character.id}" aria-pressed="${character.id === selected}" style="--character:${character.color}"><span>${character.title}</span><strong>${character.name}</strong><small>${character.maxHp} HP · 移速 ${character.speed}</small><b>${character.skillName} · ${character.cooldown}s</b></button>`).join('');
  if (document.pointerLockElement) document.exitPointerLock();
}

function closeCharacterSelect() {
  ui.character.classList.add('hidden');
  state.modal = null;
  ui.pause.classList.remove('hidden');
  refreshCharacterButton();
}

function selectSurvivalCharacter(characterId) {
  if (!CHARACTERS[characterId]) return;
  localStorage.setItem('voxel-frontier-selected-character-v1', characterId);
  closeCharacterSelect();
  toast(`探索者已切换为 ${CHARACTERS[characterId].name}`);
}

function showPause() {
  if (!state.gameStarted || state.modal || state.paused) return;
  state.paused = true;
  state.mining = false;
  keys.clear();
  refreshCharacterButton();
  ui.pointerLockRetry.classList.add('hidden');
  ui.pause.classList.remove('hidden');
  if (document.pointerLockElement) document.exitPointerLock();
}

function resumeGame() {
  state.paused = false;
  ui.pause.classList.add('hidden');
  setPointerLockFailed(state.pointerLockFailed);
  requestPointerLock();
}

function finishBackToMenu() {
  state.gameStarted = false;
  state.paused = false;
  state.modal = null;
  setPointerLockFailed(false);
  state.mining = false;
  monsterManager.clear();
  sheepManager.clear();
  chickenManager.clear();
  cowManager.clear();
  boatManager.clear();
  minecartManager.clear();
  state.ridingBoat = null;
  state.fishing = createFishingState();
  bobberMesh.visible = false;
  fishingLine.visible = false;
  arrowManager.clear();
  keys.clear();
  if (document.pointerLockElement) document.exitPointerLock();
  ui.pause.classList.add('hidden');
  ui.character.classList.add('hidden');
  ui.temporaryExit.classList.add('hidden');
  ui.saveConflict.classList.add('hidden');
  ui.saveFailure.classList.add('hidden');
  ui.death.classList.add('hidden');
  ui.inventory.classList.add('hidden');
  ui.trade.classList.add('hidden');
  ui.help.classList.add('hidden');
  ui.map.classList.add('hidden');
  ui.enchant.classList.add('hidden');
  ui.hud.classList.add('hidden');
  ui.start.classList.remove('hidden');
  refreshSaveButton();
}

function requestTemporaryExit() {
  ui.pause.classList.add('hidden');
  ui.temporaryExit.classList.remove('hidden');
  state.modal = 'temporary-exit';
}

function setWorldSwitchBusy(busy) {
  ['new-world-btn', 'start-import-btn'].forEach((id) => {
    $(`#${id}`).disabled = busy;
  });
  $$('.mode-switch button').forEach((button) => {
    button.disabled = busy;
  });
  ui.worldList.querySelectorAll('button').forEach((button) => {
    button.disabled = busy;
  });
}

function setSaveBusy(busy) {
  ['quick-save-btn', 'pause-save-btn', 'pause-export-btn', 'back-menu-btn', 'temporary-export-btn', 'temporary-discard-btn', 'save-failure-retry-btn', 'save-failure-export-btn', 'save-failure-discard-btn'].forEach((id) => {
    $(`#${id}`).disabled = busy;
  });
}

function setSaveConflictBusy(busy) {
  ['save-conflict-export-btn', 'save-conflict-continue-btn', 'save-conflict-discard-btn'].forEach((id) => {
    $(`#${id}`).disabled = busy;
  });
}

function showSaveConflict(deleted) {
  $('#save-conflict-message').textContent = deleted
    ? '此世界已在其他标签页删除，当前进度未写入本地存档。可以导出副本，或放弃本次进度并退出。'
    : '另一标签页已保存较新进度，当前进度未覆盖本地存档。可以导出副本，或放弃本次进度并退出。';
  ui.pause.classList.add('hidden');
  ui.saveFailure.classList.add('hidden');
  ui.saveConflict.classList.remove('hidden');
  state.modal = 'save-conflict';
}

function closeSaveConflict() {
  ui.saveConflict.classList.add('hidden');
  state.modal = null;
  ui.pause.classList.remove('hidden');
}

function setSaveFailureBusy(busy) {
  ['save-failure-retry-btn', 'save-failure-export-btn', 'save-failure-discard-btn'].forEach((id) => {
    $(`#${id}`).disabled = busy;
  });
}

function showSaveFailure() {
  $('#save-failure-message').textContent = state.lastSaveError
    ? `保存失败：${state.lastSaveError}。当前进度尚未写入本地存档，可以重试、导出副本，或放弃未保存进度并退出。`
    : '保存失败，当前进度尚未写入本地存档。可以重试、导出副本，或放弃未保存进度并退出。';
  ui.pause.classList.add('hidden');
  ui.temporaryExit.classList.add('hidden');
  ui.saveConflict.classList.add('hidden');
  ui.saveFailure.classList.remove('hidden');
  state.modal = 'save-failure';
  setSaveFailureBusy(false);
}

function closeSaveFailure() {
  ui.saveFailure.classList.add('hidden');
  state.modal = null;
  ui.pause.classList.remove('hidden');
}

async function retrySaveAndExit() {
  if (state.savePending) return;
  setSaveFailureBusy(true);
  await state.saveQueue;
  if (await saveLocal(true)) {
    if (window.parent !== window) window.parent.postMessage({ type: 'survival-return' }, '*');
    else finishBackToMenu();
  } else if (state.lastSaveError) showSaveFailure();
  else if (state.saveConflictNotified) showSaveConflict(false);
  setSaveFailureBusy(false);
}

async function backToMenu() {
  if (!state.gameStarted) return finishBackToMenu();
  if (state.temporaryWorld) return requestTemporaryExit();
  await state.saveQueue;
  if (!await saveLocal(true)) {
    if (state.lastSaveError) showSaveFailure();
    return;
  }
  finishBackToMenu();
}

async function exportWhileSaving() {
  if (!state.world || state.savePending) return false;
  await state.saveQueue;
  exportSave();
  return true;
}

function setTemporaryExitBusy(busy) {
  ['temporary-export-btn', 'temporary-continue-btn', 'temporary-discard-btn'].forEach((id) => {
    $(`#${id}`).disabled = busy;
  });
}

function collidesPlayer(position) {
  return !state.world.canPlayerFit(position.x, position.y, position.z);
}

function hasFootSupport(position) {
  for (const [dx, dz] of [[0, 0], [-0.29, -0.29], [-0.29, 0.29], [0.29, -0.29], [0.29, 0.29]]) {
    if (state.world.blocksMovement(Math.floor(position.x + dx), Math.floor(position.y - 0.06), Math.floor(position.z + dz))) return true;
  }
  return false;
}

function moveHorizontal(axis, amount, sneaking = false) {
  const steps = Math.max(1, Math.ceil(Math.abs(amount) / 0.04));
  const increment = amount / steps;
  for (let i = 0; i < steps; i++) {
    const candidate = player.position.clone();
    candidate[axis] += increment;
    if (sneaking && player.grounded && state.mode !== 'creative' && !hasFootSupport(candidate)) break;
    if (!collidesPlayer(candidate)) {
      player.position.copy(candidate);
      continue;
    }
    if (player.grounded && state.mode !== 'creative' && !sneaking) {
      candidate.y += 0.55;
      if (!collidesPlayer(candidate)) {
        player.position.copy(candidate);
        continue;
      }
    }
    break;
  }
}

function moveVertical(amount) {
  const steps = Math.max(1, Math.ceil(Math.abs(amount) / 0.035));
  const increment = amount / steps;
  for (let i = 0; i < steps; i++) {
    const candidate = player.position.clone();
    candidate.y += increment;
    if (!collidesPlayer(candidate)) {
      player.position.copy(candidate);
      if (amount < 0) player.grounded = false;
    } else {
      if (amount < 0) player.grounded = true;
      player.velocityY = 0;
      break;
    }
  }
}

function updatePlayer(delta) {
  if (!state.gameStarted || state.paused || state.modal || state.survival.dead) return;
  if (state.ridingBoat) {
    if (!boatManager.entities.includes(state.ridingBoat)) state.ridingBoat = null;
    else {
      const lookSpeed = 1.55 * delta;
      if (keys.has('ArrowLeft')) player.yaw += lookSpeed;
      if (keys.has('ArrowRight')) player.yaw -= lookSpeed;
      if (keys.has('ArrowUp')) player.pitch = clamp(player.pitch + lookSpeed, -1.52, 1.52);
      if (keys.has('ArrowDown')) player.pitch = clamp(player.pitch - lookSpeed, -1.52, 1.52);
      player.position.copy(state.ridingBoat.position).add(new THREE.Vector3(0, 0.72, 0));
      player.moving = keys.has('KeyW') || keys.has('KeyS') || keys.has('KeyA') || keys.has('KeyD');
      player.grounded = true;
      player.attackTimer = Math.max(0, player.attackTimer - delta);
      const events = tickSurvival(state.survival, delta, { moving: player.moving, headUnderwater: false });
      if (events.includes('drown')) toast('氧气耗尽，正在溺水', 'error');
      if (events.includes('starve')) toast('饥饿过度，生命正在流失', 'error');
      if (state.survival.dead) killPlayer(state.survival.deathReason);
      updateCamera(delta);
      return;
    }
  }
  const wasGrounded = player.grounded;
  player.attackTimer = Math.max(0, player.attackTimer - delta);
  if (state.bowCharging) state.bowCharge = Math.min(1, state.bowCharge + delta * 1.25);
  const lookSpeed = 1.55 * delta;
  if (keys.has('ArrowLeft')) player.yaw += lookSpeed;
  if (keys.has('ArrowRight')) player.yaw -= lookSpeed;
  if (keys.has('ArrowUp')) player.pitch += lookSpeed;
  if (keys.has('ArrowDown')) player.pitch -= lookSpeed;
  player.pitch = clamp(player.pitch, -1.52, 1.52);
  const forwardInput = Number(keys.has('KeyW')) - Number(keys.has('KeyS'));
  const rightInput = Number(keys.has('KeyD')) - Number(keys.has('KeyA'));
  const direction = new THREE.Vector3();
  direction.x = -Math.sin(player.yaw) * forwardInput + Math.cos(player.yaw) * rightInput;
  direction.z = -Math.cos(player.yaw) * forwardInput - Math.sin(player.yaw) * rightInput;
  if (direction.lengthSq() > 0) direction.normalize();
  player.moving = direction.lengthSq() > 0;
  const inWater = state.world.getBlock(Math.floor(player.position.x), Math.floor(player.position.y + 0.7), Math.floor(player.position.z)) === BLOCK.WATER;
  const headUnderwater = state.world.getBlock(Math.floor(player.position.x), Math.floor(player.position.y + 1.65), Math.floor(player.position.z)) === BLOCK.WATER;
  const climbing = state.mode === 'survival' && [0, 1].some((offset) => state.world.isClimbable(Math.floor(player.position.x), Math.floor(player.position.y + offset), Math.floor(player.position.z)));
  player.climbing = climbing;
  const sprint = keys.has('KeyR') || keys.has('ControlLeft') || keys.has('ControlRight');
  const sneaking = keys.has('ShiftLeft') || keys.has('ShiftRight');
  const speed = state.mode === 'creative' ? 8.2 : sneaking ? 1.35 : inWater ? 2.8 : climbing ? 2.3 : sprint ? 6.7 : 4.35;
  moveHorizontal('x', direction.x * speed * delta, sneaking);
  moveHorizontal('z', direction.z * speed * delta, sneaking);

  if (state.mode === 'creative') {
    const vertical = Number(keys.has('Space')) - Number(sneaking);
    player.velocityY = vertical * 7;
    player.grounded = false;
  } else if (climbing) {
    const climbInput = Number(keys.has('KeyW')) - Number(keys.has('KeyS'));
    player.velocityY = climbInput * 3.2;
    player.grounded = false;
    player.peakY = -Infinity;
    state.jumpQueued = false;
  } else {
    if (state.jumpQueued) {
      if (inWater) player.velocityY = 4.6;
      else if (player.grounded) {
        player.velocityY = 8.1;
        player.grounded = false;
        player.peakY = player.position.y;
      }
      state.jumpQueued = false;
    }
    player.velocityY -= (inWater ? 5.5 : 22) * delta;
    player.velocityY = Math.max(player.velocityY, inWater ? -3.2 : -34);
    if (inWater) {
      player.velocityY *= Math.pow(0.35, delta);
      player.peakY = -Infinity;
    }
  }
  if (player.grounded || climbing) player.peakY = -Infinity;
  else player.peakY = Math.max(player.peakY, player.position.y);
  moveVertical(player.velocityY * delta);
  if (player.grounded && !wasGrounded) {
    const damage = inWater || climbing ? 0 : fallDamage(player.peakY - player.position.y);
    if (damage > 0) hurtPlayer(damage, `你从 ${Math.max(0, Math.floor(player.peakY - player.position.y))} 格高处摔下`);
    player.peakY = -Infinity;
  }
  if (player.position.y < -8) killPlayer('你掉进了虚空');
  if (player.moving && (player.grounded || state.mode === 'creative')) player.bobPhase += delta * speed * 2.1;
  if (state.mode === 'survival' && !state.survival.dead) {
    const events = tickSurvival(state.survival, delta, { moving: player.moving, sprinting: sprint, digging: state.mining, headUnderwater });
    if (events.includes('drown')) toast('氧气耗尽，正在溺水', 'error');
    if (events.includes('starve')) toast('饥饿过度，生命正在流失', 'error');
    if (state.survival.dead) killPlayer(state.survival.deathReason);
  }
  player.wasGrounded = player.grounded;
  updateCamera(delta);
}

function updateCamera(delta) {
  if (!state.world) return;
  if (!state.gameStarted) {
    menuTime += delta;
    const radius = 23;
    camera.position.set(Math.cos(menuTime * 0.055) * radius, TERRAIN_OFFSET + 16.5 + Math.sin(menuTime * 0.11) * 1.2, Math.sin(menuTime * 0.055) * radius);
    camera.lookAt(0, TERRAIN_OFFSET + 8.5, 0);
    return;
  }
  const bob = player.moving && (player.grounded || state.mode === 'creative') ? Math.sin(player.bobPhase) * 0.026 : 0;
  camera.position.set(player.position.x, player.position.y + 1.62 + bob, player.position.z);
  camera.rotation.set(player.pitch, player.yaw, 0, 'YXZ');
}

function updateEnvironment(delta) {
  if (state.gameStarted && !state.paused && !state.modal) {
    state.timeOfDay += delta / DAY_LENGTH_SECONDS;
    if (state.timeOfDay >= 1) {
      state.timeOfDay -= 1;
      state.day++;
      state.world?.setDay(state.day);
    }
  }
  const angle = (state.timeOfDay - 0.25) * Math.PI * 2;
  const elevation = Math.sin(angle);
  const daylight = smoothstep(-0.16, 0.28, elevation);
  const dawn = clamp(1 - Math.abs(elevation) * 4.5, 0, 1) * smoothstep(-0.2, 0.12, elevation);
  const nightTop = new THREE.Color('#07101d');
  const dayTop = new THREE.Color('#68b5e3');
  const nightBottom = new THREE.Color('#142235');
  const dayBottom = new THREE.Color('#dcecf0');
  const dawnBottom = new THREE.Color('#efad78');
  const top = nightTop.clone().lerp(dayTop, daylight);
  const bottom = nightBottom.clone().lerp(dayBottom, daylight).lerp(dawnBottom, dawn * 0.62);
  skyMaterial.uniforms.topColor.value.copy(top);
  skyMaterial.uniforms.bottomColor.value.copy(bottom);
  scene.fog.color.copy(bottom);
  const viewRadius = (VIEW_DISTANCE + 0.5) * CHUNK_SIZE;
  scene.fog.near = viewRadius * 0.55;
  scene.fog.far = viewRadius;
  hemisphere.intensity = 0.28 + daylight * 1.55;
  sunlight.intensity = 0.08 + daylight * 2.75;
  sunlight.color.set('#ffd2a0').lerp(new THREE.Color('#fff1d5'), daylight);
  const sunDirection = new THREE.Vector3(Math.cos(angle) * 0.78, elevation, -0.48).normalize();
  sunlight.position.copy(camera.position).addScaledVector(sunDirection, 55);
  sunlight.target.position.copy(camera.position);
  sunMesh.position.copy(camera.position).addScaledVector(sunDirection, 96);
  moonMesh.position.copy(camera.position).addScaledVector(sunDirection, -96);
  sunMesh.visible = elevation > -0.18;
  moonMesh.visible = elevation < 0.18;
  starMaterial.opacity = (1 - daylight) * 0.9;
  stars.position.copy(camera.position);
  sky.position.copy(camera.position);
  cloudMaterial.opacity = 0.2 + daylight * 0.55;
  cloudMaterial.color.set('#738198').lerp(new THREE.Color('#ffffff'), daylight);
  cloudGroup.children.forEach((cloud) => {
    cloud.position.x += cloud.userData.speed * delta;
    cloud.position.x = camera.position.x + ((((cloud.position.x - camera.position.x + 90) % 180) + 180) % 180) - 90;
    cloud.position.z = camera.position.z + ((((cloud.position.z - camera.position.z + 65) % 130) + 130) % 130) - 65;
  });
  torchTimer += delta;
  if (torchTimer > 0.2 && state.world) {
    torchTimer = 0;
    updateTorchLights();
  }
}

function updateTorchLights() {
  const torches = [];
  const centerX = Math.floor(player.position.x);
  const centerZ = Math.floor(player.position.z);
  for (let z = centerZ - 14; z <= centerZ + 14; z++) {
    for (let x = centerX - 14; x <= centerX + 14; x++) {
      for (let y = Math.max(1, Math.floor(player.position.y) - 7); y <= Math.min(WORLD_HEIGHT - 1, Math.floor(player.position.y) + 9); y++) {
        if (state.world.getBlock(x, y, z) !== BLOCK.TORCH) continue;
        const distance = Math.hypot(x + 0.5 - player.position.x, y - player.position.y, z + 0.5 - player.position.z);
        if (distance < 17) torches.push({ x, y, z, distance });
      }
    }
  }
  torches.sort((a, b) => a.distance - b.distance);
  const time = performance.now() / 1000;
  torchLights.forEach((light, index) => {
    const torch = torches[index];
    light.intensity = torch ? 18 * (1 - torch.distance / 24) * (0.92 + Math.sin(time * 11 + index * 2.7) * 0.08) : 0;
    if (torch) light.position.set(torch.x + 0.5, torch.y + 0.62, torch.z + 0.5);
  });
}

function updateTarget() {
  if (!state.world || !state.gameStarted || state.paused || state.modal) {
    state.target = null;
    selectionBox.visible = false;
    crackMesh.visible = false;
    return;
  }
  camera.getWorldDirection(raycasterDirection);
  const monsterTarget = state.mode === 'survival' ? monsterManager.raycast(camera.position, raycasterDirection) : null;
  const animalTarget = state.mode === 'survival'
    ? [sheepManager, chickenManager, cowManager].map((manager) => manager.raycast(camera.position, raycasterDirection)).filter(Boolean).sort((a, b) => a.distance - b.distance)[0] || null
    : null;
  const boatTarget = state.mode === 'survival' ? boatManager.raycast(camera.position, raycasterDirection) : null;
  const minecartTarget = state.mode === 'survival' ? minecartManager.raycast(camera.position, raycasterDirection) : null;
  const blockTarget = state.world.raycast(camera.position, raycasterDirection, 6);
  const villagerTarget = state.world.raycastVillager(camera.position, raycasterDirection, 6);
  state.target = monsterTarget && (!blockTarget || monsterTarget.distance < blockTarget.distance)
    ? monsterTarget
    : animalTarget && (!blockTarget || animalTarget.distance < blockTarget.distance) ? animalTarget
      : minecartTarget && (!blockTarget || minecartTarget.distance < blockTarget.distance) ? minecartTarget
        : boatTarget && (!blockTarget || boatTarget.distance < blockTarget.distance) ? boatTarget
          : villagerTarget && (!blockTarget || villagerTarget.distance < blockTarget.distance) ? villagerTarget : blockTarget;
  if (state.target?.type === 'block') {
    selectionBox.visible = true;
    selectionBox.position.set(state.target.x + 0.5, state.target.y + 0.5, state.target.z + 0.5);
  } else selectionBox.visible = false;
  updateTargetInfo();
}

function miningKey(target) {
  return target ? `${target.x},${target.y},${target.z},${target.id}` : '';
}

function updateMining(delta) {
  if (!state.mining || state.target?.type !== 'block' || state.modal || state.paused) {
    state.mineProgress = 0;
    crackMesh.visible = false;
    $('#mine-progress').classList.add('hidden');
    return;
  }
  const key = miningKey(state.target);
  const definition = BLOCKS[state.target.id];
  if (key !== state.mineTargetKey) {
    state.mineTargetKey = key;
    state.mineProgress = 0;
    if (state.mode === 'survival' && !canHarvestDefinition(definition)) toast('工具等级不足，破坏后不会掉落', 'error');
  }
  if (definition.unbreakable) {
    state.mineProgress = 0;
    crackMesh.visible = false;
    $('#mine-progress').classList.add('hidden');
    return;
  }
  const held = state.inventory.heldItem();
  const toolMatches = held?.type === 'tool' && held.tool === definition.tool;
  const efficiency = 1 + getEnchantLevel(held, 'efficiency') * 0.4;
  const speed = (state.mode === 'creative' ? 100 : toolMatches ? held.speed : definition.tool === 'pickaxe' ? 0.65 : 1) * efficiency;
  const requiredTime = definition.hardness / speed;
  state.mineProgress += delta / requiredTime;
  const stage = clamp(Math.floor(state.mineProgress * crackTextures.length), 0, crackTextures.length - 1);
  crackMaterial.map = crackTextures[stage];
  crackMaterial.needsUpdate = true;
  crackMesh.visible = true;
  crackMesh.position.copy(selectionBox.position);
  const progress = $('#mine-progress');
  progress.classList.remove('hidden');
  progress.firstElementChild.style.width = `${clamp(state.mineProgress, 0, 1) * 100}%`;
  if (state.mineProgress >= 1) breakBlock();
}

function spawnParticles(x, y, z, color, count = 14) {
  for (let i = 0; i < count; i++) {
    const material = new THREE.MeshBasicMaterial({ color, transparent: true });
    const mesh = new THREE.Mesh(particleGeometry, material);
    mesh.position.set(x + 0.2 + Math.random() * 0.6, y + 0.2 + Math.random() * 0.6, z + 0.2 + Math.random() * 0.6);
    scene.add(mesh);
    particles.push({ mesh, velocity: new THREE.Vector3((Math.random() - 0.5) * 3.2, 1.5 + Math.random() * 2.8, (Math.random() - 0.5) * 3.2), life: 0.65 + Math.random() * 0.25, maxLife: 0.9 });
  }
}

function getDropMaterial(id) {
  if (dropMaterials.has(id)) return dropMaterials.get(id);
  const item = ITEMS[id];
  let material;
  if (item.type === 'block') {
    material = new THREE.MeshStandardMaterial({ color: item.color, roughness: 0.82, metalness: 0 });
  } else {
    if (!dropIconTextures.has(id)) {
      const texture = new THREE.TextureLoader().load(getItemIcon(id));
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.magFilter = THREE.NearestFilter;
      texture.minFilter = THREE.NearestFilter;
      dropIconTextures.set(id, texture);
    }
    material = new THREE.SpriteMaterial({ map: dropIconTextures.get(id), transparent: true, depthWrite: false });
  }
  dropMaterials.set(id, material);
  return material;
}

function spawnItemDrop(id, count, x, y, z, durability = ITEMS[id]?.durability || null, allowMerge = true, enchantments = null) {
  const item = ITEMS[id];
  if (!item || !Number.isFinite(count) || count <= 0) return null;
  if (allowMerge) {
    const merged = mergeItemDrop(itemDrops, id, count, item.type === 'tool' ? durability : null, { x, y, z }, 0, null, (from, to) => hasClearVoxelPath(from, to), enchantments);
    if (merged) {
      state.saveDirty = true;
      return merged;
    }
  }
  const mesh = item.type === 'block' ? new THREE.Mesh(dropGeometry, getDropMaterial(id)) : new THREE.Sprite(getDropMaterial(id));
  if (item.type !== 'block') mesh.scale.set(0.48, 0.48, 0.48);
  else mesh.castShadow = true;
  mesh.position.set(x + 0.5 + (Math.random() - 0.5) * 0.25, y + 0.55, z + 0.5 + (Math.random() - 0.5) * 0.25);
  scene.add(mesh);
  const drop = {
    id,
    count,
    durability: ITEMS[id].durability ? durability : null,
    ...enchantmentField(enchantments),
    mesh,
    velocity: new THREE.Vector3((Math.random() - 0.5) * 2.2, 2.4 + Math.random() * 1.2, (Math.random() - 0.5) * 2.2),
    age: 0,
    delay: 1.1,
    mergeOnGround: false,
  };
  itemDrops.push(drop);
  return drop;
}

function spillItemStack(id, count, x, y, z, durability = null, enchantments = null) {
  const stacks = splitItemStack(id, count, durability, enchantments);
  const existingDrops = new Set(itemDrops);
  let spilled = 0;
  for (const stack of stacks) {
    const drop = spawnItemDrop(stack.id, stack.count, x, y, z, stack.durability, true, stack.enchantments);
    if (!drop) break;
    spilled += stack.count;
    if (existingDrops.has(drop)) continue;
    drop.mesh.position.set(x + 0.5 + (Math.random() - 0.5) * 0.3, y + 0.35, z + 0.5 + (Math.random() - 0.5) * 0.3);
    drop.velocity.set((Math.random() - 0.5) * 2.5, 2.8 + Math.random(), (Math.random() - 0.5) * 2.5);
  }
  if (spilled) state.saveDirty = true;
  return Math.max(0, Math.floor(count) - spilled);
}

function clearItemDrops() {
  itemDrops.forEach((drop) => scene.remove(drop.mesh));
  itemDrops.length = 0;
}

function dropCollides(x, y, z, radius = 0.13) {
  for (let by = Math.floor(y - radius); by <= Math.floor(y + radius); by++) {
    for (let bz = Math.floor(z - radius); bz <= Math.floor(z + radius); bz++) {
      for (let bx = Math.floor(x - radius); bx <= Math.floor(x + radius); bx++) {
        if (state.world.blocksMovement(bx, by, bz)) return true;
      }
    }
  }
  return false;
}

function removeItemDrop(index) {
  scene.remove(itemDrops[index].mesh);
  itemDrops.splice(index, 1);
}

function hasClearVoxelPath(from, to) {
  dropPathDirection.subVectors(to, from);
  const distance = dropPathDirection.length();
  if (distance < 1e-6) return true;
  return !state.world.raycast(from, dropPathDirection.multiplyScalar(1 / distance), distance, true);
}

function collectItemDrop(drop) {
  const previousCount = drop.count;
  const leftover = state.inventory.addItem(drop.id, previousCount, drop.durability, drop.enchantments);
  if (drop.id === 'miner_log' && state.mode === 'survival' && leftover < previousCount) {
    const tower = state.world.quest.quests?.[TOWER_QUEST_ID];
    if (tower && tower.phase === 'active' && !tower.searched) {
      tower.searched = true;
      tower.phase = 'return';
      addQuestLog(state.world.quest, '在瞭望塔找到矿工日志。日志提到村庄东侧的旧矿道，必须尽快返回原村。', state.day);
      state.saveDirty = true;
      refreshHud();
    }
    state.towerRecoveryDropSpawned = false;
    return leftover;
  }
  if (drop.id !== 'iron_ore' || state.mode !== 'survival') return leftover;
  if (leftover < previousCount) {
    notifyVillageQuestEvent('iron_ore_picked_up');
    return leftover;
  }
  const entry = state.world.quest.quests?.[VILLAGE_QUEST.id];
  const now = performance.now();
  if (entry?.phase === 'mining' && now - state.ironPickupNoticeAt > 2500) {
    state.ironPickupNoticeAt = now;
    toast('铁矿在地上，腾出一格再拾取', 'error');
  }
  return leftover;
}

function updateItemDrops(delta) {
  if (!state.world || state.paused || delta <= 0) return;
  const pickupTarget = player.position.clone().add(new THREE.Vector3(0, 0.9, 0));
  for (let index = itemDrops.length - 1; index >= 0; index--) {
    const drop = itemDrops[index];
    if (!state.world.isChunkLoaded(drop.mesh.position.x, drop.mesh.position.z)) continue;
    drop.age += delta;
    const distance = drop.mesh.position.distanceTo(pickupTarget);
    if (!state.survival.dead && drop.age > drop.delay && distance < (drop.grounded ? 1.45 : 1.8) && hasClearVoxelPath(pickupTarget, drop.mesh.position)) {
      if (distance < 2.4) drop.mesh.position.lerp(pickupTarget, 1 - Math.exp(-delta * 7));
      if (distance < 1.05 && hasClearVoxelPath(pickupTarget, drop.mesh.position)) {
        const previousCount = drop.count;
        const leftover = collectItemDrop(drop);
        if (leftover < previousCount) {
          state.saveDirty = true;
          refreshHotbar();
          playSound('pickup');
        }
        if (leftover === 0) {
          removeItemDrop(index);
          continue;
        }
        drop.count = leftover;
      }
    }

    const radius = drop.mesh.isSprite ? 0.24 : 0.15;
    const previousX = drop.mesh.position.x;
    const nextX = previousX + drop.velocity.x * delta;
    if (!dropCollides(nextX, drop.mesh.position.y, drop.mesh.position.z, radius)) drop.mesh.position.x = nextX;
    else drop.velocity.x *= -0.25;
    const previousZ = drop.mesh.position.z;
    const nextZ = previousZ + drop.velocity.z * delta;
    if (!dropCollides(drop.mesh.position.x, drop.mesh.position.y, nextZ, radius)) drop.mesh.position.z = nextZ;
    else drop.velocity.z *= -0.25;

    drop.velocity.y -= 12 * delta;
    const previousY = drop.mesh.position.y;
    const nextY = previousY + drop.velocity.y * delta;
    if (!dropCollides(drop.mesh.position.x, nextY, drop.mesh.position.z, radius)) {
      drop.mesh.position.y = nextY;
      drop.grounded = false;
    } else if (nextY < previousY) {
      let safeY = previousY;
      let blockedY = nextY;
      for (let step = 0; step < 8; step++) {
        const middleY = (safeY + blockedY) / 2;
        if (dropCollides(drop.mesh.position.x, middleY, drop.mesh.position.z, radius)) blockedY = middleY;
        else safeY = middleY;
      }
      drop.mesh.position.y = safeY;
      drop.velocity.y = 0;
      drop.grounded = true;
      if (drop.mergeOnGround) {
        drop.mergeOnGround = false;
        const point = drop.mesh.position;
        const merged = mergeItemDrop(itemDrops, drop.id, drop.count, ITEMS[drop.id].durability ? drop.durability : null, point, drop.age, drop, (from, to) => hasClearVoxelPath(from, to), drop.enchantments);
        if (merged) {
          removeItemDrop(index);
          state.saveDirty = true;
          continue;
        }
      }
    } else {
      drop.mesh.position.y = previousY;
      drop.velocity.y = 0;
    }
    const friction = drop.grounded ? Math.pow(0.08, delta) : Math.pow(0.62, delta);
    drop.velocity.x *= friction;
    drop.velocity.z *= friction;
    if (drop.mesh.isMesh) {
      drop.mesh.rotation.y += delta * 2.4;
      drop.mesh.rotation.x = drop.grounded ? 0.18 : Math.sin(drop.age * 5) * 0.18;
    } else drop.mesh.material.rotation = Math.sin(drop.age * 2) * 0.08;
    if (drop.age > 300) removeItemDrop(index);
  }
}

function updateParticles(delta) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const particle = particles[i];
    particle.life -= delta;
    particle.velocity.y -= 9 * delta;
    particle.mesh.position.addScaledVector(particle.velocity, delta);
    particle.mesh.rotation.x += delta * 5;
    particle.mesh.rotation.y += delta * 4;
    particle.mesh.material.opacity = clamp(particle.life / particle.maxLife, 0, 1);
    if (particle.life <= 0) {
      scene.remove(particle.mesh);
      particle.mesh.material.dispose();
      particles.splice(i, 1);
    }
  }
}

function canHarvestDefinition(definition, held = state.inventory.heldItem()) {
  return !definition.tier || (held?.type === 'tool' && held.tool === definition.tool && held.tier >= definition.tier);
}

function chestKeyForBlock(x, y, z) {
  const facility = state.world.quest.quests?.[REBUILD_QUEST_ID]?.worldChanges?.facility;
  return facility?.type === 'warehouse' && facility.repaired && facility.x === x && facility.y === y && facility.z === z
    ? 'public:warehouse'
    : `${x},${y},${z}`;
}

function canHopperUseChest(key, x, y, z) {
  return key !== 'public:warehouse' && !state.world.getRuinChestId(x, y, z);
}

function breakBlock() {
  const target = state.target;
  if (target?.type !== 'block') return;
  const definition = BLOCKS[target.id];
  if (!definition || definition.unbreakable) return;
  const facility = state.world.quest.quests?.[REBUILD_QUEST_ID]?.worldChanges?.facility;
  if (facility?.repaired && target.id !== BLOCK.CHEST && facility.x === target.x && facility.y === target.y && facility.z === target.z) {
    toast('村庄设施不能破坏');
    return;
  }
  const held = state.inventory.heldItem();
  const canHarvest = canHarvestDefinition(definition, held);
  const cropAbove = target.id === BLOCK.FARMLAND ? state.world.getBlock(target.x, target.y + 1, target.z) : BLOCK.AIR;
  const cropId = target.id === BLOCK.WHEAT || target.id === BLOCK.POTATO ? target.id : cropAbove;
  const cropStage = cropId === BLOCK.WHEAT || cropId === BLOCK.POTATO;
  const cropY = target.id === BLOCK.FARMLAND ? target.y + 1 : target.y;
  const cropMature = cropStage && state.world.isCropMature(target.x, cropY, target.z);
  const doorPair = target.id === BLOCK.DOOR ? state.world.getDoorPair(target.x, target.y, target.z) : [];
  const caneParts = [];
  let caneBaseY = target.y;
  if (target.id === BLOCK.SUGARCANE) {
    while (caneBaseY > 0 && state.world.getBlock(target.x, caneBaseY - 1, target.z) === BLOCK.SUGARCANE) caneBaseY--;
    for (let y = target.y; y < WORLD_HEIGHT && state.world.getBlock(target.x, y, target.z) === BLOCK.SUGARCANE; y++) caneParts.push({ x: target.x, y, z: target.z });
  }
  if (!state.world.setBlock(target.x, target.y, target.z, BLOCK.AIR)) return;
  for (const part of caneParts) if (part.y !== target.y) state.world.setBlock(part.x, part.y, part.z, BLOCK.AIR);
  if (target.id === BLOCK.SUGARCANE && caneBaseY < target.y) {
    state.world.setBlock(target.x, caneBaseY, target.z, BLOCK.SUGARCANE, { caneGrowth: 0 });
  }
  for (const part of doorPair) {
    if (part.x !== target.x || part.y !== target.y || part.z !== target.z) state.world.setBlock(part.x, part.y, part.z, BLOCK.AIR);
  }
  if (target.id === BLOCK.FARMLAND && cropStage) {
    state.world.setBlock(target.x, target.y + 1, target.z, BLOCK.AIR);
  }
  spawnParticles(target.x, target.y, target.z, definition.color);
  playSound('break');
  if (cropStage && (state.mode === 'survival' || state.mode === 'creative')) {
    if (cropId === BLOCK.WHEAT) {
      if (cropMature) {
        spawnItemDrop('wheat', 2, target.x, cropY, target.z);
        if (state.mode === 'survival' && Math.random() < 0.45) spawnItemDrop('wheat_seeds', 1, target.x, cropY, target.z);
      }
      spawnItemDrop('wheat_seeds', 1, target.x, cropY, target.z);
    } else {
      spawnItemDrop('potato', cropMature ? 1 + Math.floor(Math.random() * 3) : 1, target.x, cropY, target.z);
    }
  }
  const dropId = held?.tool === 'shears' && target.id === BLOCK.LEAVES ? 'leaves'
    : definition.drop === undefined ? definition.key : definition.drop;
  if (state.mode === 'survival' && canHarvest && dropId && target.id !== BLOCK.WHEAT && target.id !== BLOCK.POTATO) spawnItemDrop(dropId, target.id === BLOCK.SUGARCANE ? caneParts.length : definition.dropCount || 1, target.x, target.y, target.z);
  if (state.mode === 'survival' && canHarvest && definition.extraDrops && target.id !== BLOCK.WHEAT && target.id !== BLOCK.POTATO) {
    for (const drop of definition.extraDrops) {
      if (drop.chance !== undefined && Math.random() >= drop.chance) continue;
      spawnItemDrop(drop.id, drop.count, target.x, target.y, target.z);
    }
  }
  if (state.mode === 'survival' && canHarvest) {
    const miningXp = { [BLOCK.COAL_ORE]: 3, [BLOCK.DIAMOND_ORE]: 8, [BLOCK.EMERALD_ORE]: 6 };
    if (miningXp[target.id]) grantPlayerXp(miningXp[target.id]);
  }
  if (state.mode === 'survival' && held?.type === 'tool') {
    const stack = state.inventory.slots[state.inventory.selected];
    if (state.inventory.damageStack(stack)) toast(`${held.name}已损坏`, 'error');
  }
  if (target.id === BLOCK.FURNACE) {
    const key = `${target.x},${target.y},${target.z}`;
    const furnace = state.furnaces.get(key);
    if (furnace) {
      for (const stack of furnace.slots) {
        if (stack) spillItemStack(stack.id, stack.count, target.x, target.y, target.z, stack.durability, stack.enchantments);
      }
    }
    state.furnaces.delete(key);
    if (state.activeFurnaceKey === key && state.modal === 'furnace') closeModal();
  } else if (target.id === BLOCK.CHEST) {
    const key = chestKeyForBlock(target.x, target.y, target.z);
    const chest = state.chests.get(key);
    if (chest) {
      for (const stack of chest) {
        if (stack) spillItemStack(stack.id, stack.count, target.x, target.y, target.z, stack.durability, stack.enchantments);
      }
    }
    state.chests.delete(key);
    if (state.activeChestKey === key && state.modal === 'chest') closeModal();
  } else if (target.id === BLOCK.HOPPER) {
    const key = `${target.x},${target.y},${target.z}`;
    const hopper = state.hoppers.get(key);
    if (hopper) {
      for (const stack of hopper.slots) {
        if (stack) spillItemStack(stack.id, stack.count, target.x, target.y, target.z, stack.durability, stack.enchantments);
      }
    }
    state.hoppers.delete(key);
    if (state.activeHopperKey === key && state.modal === 'hopper') closeModal();
  }
  state.mineProgress = 0;
  state.mineTargetKey = '';
  state.saveDirty = true;
  refreshHotbar();
  updateTarget();
}

function blockIntersectsPlayer(x, y, z) {
  const p = player.position;
  return p.x + 0.29 > x && p.x - 0.29 < x + 1 && p.y + 1.74 > y && p.y < y + 1 && p.z + 0.29 > z && p.z - 0.29 < z + 1;
}

function placementCells(x, y, z, id, shapeState) {
  return id === BLOCK.DOOR
    ? [{ x, y, z, id, shapeState }, { x, y: y + 1, z, id, shapeState }]
    : [{ x, y, z, id, shapeState }];
}

function placementOverlapsAnimal(cells) {
  for (const manager of [sheepManager, chickenManager, cowManager]) {
    for (const entity of manager.entities) {
      const { radius, height } = animalCollider(entity);
      const p = entity.position;
      if (cells.some((cell) => state.world.blockBoxesIntersectEntity(cell.x, cell.y, cell.z, cell.id, p.x, p.y, p.z, radius, height, cell.shapeState))) return true;
    }
  }
  return false;
}

function safeAnimalPosition(world, entity) {
  const { radius, height } = animalCollider(entity);
  const offsets = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  for (let distance = 1; distance <= 3; distance++) {
    for (const [dx, dz] of offsets) {
      for (const dy of [0, -1, 1]) {
        const x = entity.position.x + dx * distance;
        const y = entity.position.y + dy;
        const z = entity.position.z + dz * distance;
        if (world.isChunkLoaded && !world.isChunkLoaded(x, z)) continue;
        if (!world.canEntityFit(x, y, z, radius, height)) continue;
        if (!world.blocksMovement(Math.floor(x), Math.floor(y - 0.1), Math.floor(z))) continue;
        return new THREE.Vector3(x, y, z);
      }
    }
  }
  return null;
}

function rescueStuckAnimals() {
  let moved = 0;
  for (const manager of [sheepManager, chickenManager, cowManager]) {
    for (const entity of manager.entities) {
      const { radius, height } = animalCollider(entity);
      if (state.world.canEntityFit(entity.position.x, entity.position.y, entity.position.z, radius, height)) continue;
      const safe = safeAnimalPosition(state.world, entity);
      if (!safe) continue;
      entity.position.copy(safe);
      entity.group.position.copy(safe);
      moved++;
    }
  }
  if (moved) state.saveDirty = true;
}

function placeBlock() {
  if (state.target?.type !== 'block') return;
  const stack = state.inventory.slots[state.inventory.selected];
  const item = stack ? ITEMS[stack.id] : null;
  if (!item || item.type !== 'block') {
    toast('请先在快捷栏中选择可放置的方块');
    return;
  }
  const { x, y, z } = state.target.previous;
  if (!state.world.inBounds(x, y, z)) return;
  const occupant = state.world.getBlock(x, y, z);
  if (![BLOCK.AIR, BLOCK.WATER].includes(occupant)) {
    toast(occupant === BLOCK.WHEAT || occupant === BLOCK.POTATO ? '这里种着作物，请先收割再放置方块' : '预定位置被方块占用，无法放置', 'error');
    return;
  }
  if (blockIntersectsPlayer(x, y, z)) return;
  if (item.blockId === BLOCK.TORCH && !state.world.isSolid(x, y - 1, z)) {
    toast('火把需要放置在固体方块上');
    return;
  }
  if (item.blockId === BLOCK.SAPLING && ![BLOCK.GRASS, BLOCK.DIRT].includes(state.world.getBlock(x, y - 1, z))) {
    toast('树苗需要放置在泥土或草方块上');
    return;
  }
  if (item.blockId === BLOCK.RAIL && !state.world.isSolid(x, y - 1, z)) {
    toast('铁轨需要放置在固体方块上');
    return;
  }
  if (item.blockId === BLOCK.TRAPDOOR && !state.world.isSolid(x, y - 1, z)) {
    toast('活板门需要放置在固体方块上');
    return;
  }
  if (item.blockId === BLOCK.SUGARCANE) {
    const adjacentWater = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) =>
      state.world.getBlock(x + dx, y - 1, z + dz) === BLOCK.WATER || state.world.getBlock(x + dx, y, z + dz) === BLOCK.WATER,
    );
    if (!adjacentWater) {
      toast('甘蔗需要种植在水边');
      return;
    }
  }
  const shapeState = { facing: ((Math.round(-player.yaw / (Math.PI / 2)) % 4) + 4) % 4, open: false };
  if (placementOverlapsAnimal(placementCells(x, y, z, item.blockId, shapeState))) {
    toast('动物挡住了', 'error');
    return;
  }
  if (item.blockId === BLOCK.DOOR) {
    const top = { x, y: y + 1, z };
    if (!state.world.inBounds(top.x, top.y, top.z) || ![BLOCK.AIR, BLOCK.WATER].includes(state.world.getBlock(top.x, top.y, top.z))) {
      toast('门需要上下两格空间');
      return;
    }
    if (blockIntersectsPlayer(top.x, top.y, top.z)) return;
    if (!state.world.setBlock(x, y, z, BLOCK.DOOR) || !state.world.setBlock(top.x, top.y, top.z, BLOCK.DOOR)) {
      state.world.setBlock(x, y, z, BLOCK.AIR);
      toast('无法放置双格门');
      return;
    }
  } else if (!state.world.setBlock(x, y, z, item.blockId, { blockState: shapeState })) return;
  if (item.blockId === BLOCK.HOPPER) state.hoppers.set(`${x},${y},${z}`, createHopperState(shapeState.facing));
  if (state.mode !== 'creative') state.inventory.consumeSelected();
  spawnParticles(x, y, z, item.color, 5);
  playSound('place');
  state.saveDirty = true;
  refreshHotbar();
  updateTarget();
}

function isNightTime(timeOfDay) {
  const elevation = Math.sin((timeOfDay - 0.25) * Math.PI * 2);
  return elevation < -0.08;
}

function bedActionLabel(timeOfDay) {
  return isNightTime(timeOfDay) ? '右键睡到清晨 · 设置重生点' : '右键设置重生点';
}

function sleepInBed(target) {
  state.respawn = { x: target.x + 0.5, y: target.y + 1, z: target.z + 0.5 };
  state.saveDirty = true;
  if (!isNightTime(state.timeOfDay)) {
    toast('重生点已设置在这张床边；夜晚使用床可跳过黑夜');
    playSound('pickup');
    return false;
  }
  const beforeMidnight = state.timeOfDay >= 0.5;
  const skippedSeconds = ((beforeMidnight ? 1 : 0) + 0.26 - state.timeOfDay) * DAY_LENGTH_SECONDS;
  state.world.updateCrops(skippedSeconds);
  state.world.updateCane(skippedSeconds);
  state.world.updateSaplings(skippedSeconds);
  state.timeOfDay = 0.26;
  if (beforeMidnight) {
    state.day++;
    state.world.setDay(state.day);
  }
  toast(`已睡到第 ${state.day} 天清晨`);
  playSound('pickup');
  return true;
}

function useHoe() {
  const stack = state.inventory.slots[state.inventory.selected];
  if (ITEMS[stack?.id]?.tool !== 'hoe') return false;
  const target = state.target;
  if (target?.type !== 'block' || ![BLOCK.DIRT, BLOCK.GRASS].includes(target.id)) return false;
  const y = target.y + 1;
  if (!state.world.inBounds(target.x, y, target.z)) return false;
  if (state.world.getBlock(target.x, y, target.z) !== BLOCK.AIR) {
    toast('请先清理这片土地上方的方块');
    return true;
  }
  if (!state.world.setBlock(target.x, target.y, target.z, BLOCK.FARMLAND)) return false;
  if (state.mode !== 'creative' && state.inventory.damageStack(stack)) toast(`${ITEMS[stack.id].name}已损坏`, 'error');
  spawnParticles(target.x, target.y, target.z, '#8a6245', 6);
  playSound('place');
  state.saveDirty = true;
  toast('已开垦为耕地，可以播种小麦或马铃薯了');
  refreshHotbar();
  updateTarget();
  return true;
}

function usePotato() {
  const stack = state.inventory.slots[state.inventory.selected];
  if (stack?.id !== 'potato') return false;
  const target = state.target;
  if (target?.type !== 'block' || target.id !== BLOCK.FARMLAND) return false;
  const y = target.y + 1;
  if (!state.world.inBounds(target.x, y, target.z)) return false;
  if (state.world.getBlock(target.x, y, target.z) !== BLOCK.AIR) {
    toast('请先收割这块耕地上的作物');
    return true;
  }
  if (!state.world.plantPotato(target.x, y, target.z)) return false;
  if (state.mode !== 'creative') state.inventory.consumeSelected();
  spawnParticles(target.x, y, target.z, '#b8945c', 5);
  playSound('place');
  state.saveDirty = true;
  toast('已种下马铃薯幼苗');
  refreshHotbar();
  updateTarget();
  return true;
}

function useWheatSeeds() {
  const stack = state.inventory.slots[state.inventory.selected];
  if (stack?.id !== 'wheat_seeds') return false;
  const target = state.target;
  if (target?.type !== 'block' || target.id !== BLOCK.FARMLAND) return false;
  const y = target.y + 1;
  if (!state.world.inBounds(target.x, y, target.z)) return false;
  if (state.world.getBlock(target.x, y, target.z) !== BLOCK.AIR) {
    toast('请先收割这块耕地上的小麦');
    return true;
  }
  if (!state.world.plantWheat(target.x, y, target.z)) return false;
  if (state.mode !== 'creative') state.inventory.consumeSelected();
  spawnParticles(target.x, y, target.z, '#c8ae4e', 5);
  playSound('place');
  state.saveDirty = true;
  toast('已种下小麦幼苗');
  refreshHotbar();
  updateTarget();
  return true;
}

function useBoneMeal() {
  const stack = state.inventory.slots[state.inventory.selected];
  if (stack?.id !== 'bone_meal') return false;
  const target = state.target;
  if (target?.type !== 'block' || ![BLOCK.WHEAT, BLOCK.POTATO].includes(target.id)) return false;
  const result = state.world.fertilizeCrop(target.x, target.y, target.z);
  if (!result.ok) {
    if (result.reason === 'mature') toast('这株作物已经成熟');
    return true;
  }
  if (state.mode !== 'creative') state.inventory.consumeSelected();
  spawnParticles(target.x, target.y, target.z, '#d8e6a0', 8);
  playSound('pickup');
  state.saveDirty = true;
  toast('骨粉生效，作物已成熟');
  refreshHotbar();
  updateTarget();
  return true;
}

function useBucket() {
  const stack = state.inventory.slots[state.inventory.selected];
  if (!['bucket', 'water_bucket'].includes(stack?.id)) return false;
  const target = state.target;
  if (target?.type !== 'block') return false;
  const slot = state.inventory.slots[state.inventory.selected];
  if (stack.id === 'water_bucket') {
    const { x, y, z } = target.previous;
    if (!state.world.inBounds(x, y, z) || state.world.getBlock(x, y, z) !== BLOCK.AIR) {
      toast('请瞄准空气位置倒水');
      return true;
    }
    if (blockIntersectsPlayer(x, y, z)) {
      toast('不能把水倒在玩家所在位置');
      return true;
    }
    if (!state.world.setBlock(x, y, z, BLOCK.WATER, { activeFluid: true, waterLevel: 7 })) return true;
    slot.id = 'bucket';
    toast('已倒出一桶水');
  } else {
    const { x, y, z } = target.previous;
    if (!state.world.inBounds(x, y, z) || state.world.getBlock(x, y, z) !== BLOCK.WATER) {
      toast('请瞄准水源使用空桶装水');
      return true;
    }
    if (!state.world.setBlock(x, y, z, BLOCK.AIR)) return true;
    slot.id = 'water_bucket';
    toast('已装满一桶水');
  }
  state.saveDirty = true;
  playSound('place');
  refreshHotbar();
  updateTarget();
  return true;
}

function castOrReelFishing() {
  if (state.fishing.active) {
    reelFishingRod();
    return;
  }
  camera.getWorldDirection(raycasterDirection);
  let waterPoint = null;
  for (let distance = 1; distance <= 24; distance += 0.5) {
    const point = camera.position.clone().addScaledVector(raycasterDirection, distance);
    if (state.world.getBlock(Math.floor(point.x), Math.floor(point.y), Math.floor(point.z)) === BLOCK.WATER) {
      waterPoint = point;
      break;
    }
  }
  if (!waterPoint) {
    toast('请面向水面抛竿');
    return;
  }
  castFishing(state.fishing);
  state.fishingPosition.copy(waterPoint);
  state.fishingPosition.y = Math.floor(waterPoint.y) + 0.72;
  bobberMesh.position.copy(state.fishingPosition);
  bobberMesh.visible = true;
  fishingLine.visible = true;
  toast('浮漂已抛出 · 等待咬钩后左键收线');
}

function reelFishingRod() {
  if (state.inventory.heldItem()?.tool !== 'fishing_rod') {
    reelFishing(state.fishing);
    bobberMesh.visible = false;
    fishingLine.visible = false;
    toast('已收起鱼竿，本次没有钓到鱼');
    return;
  }
  const result = reelFishing(state.fishing);
  bobberMesh.visible = false;
  fishingLine.visible = false;
  if (!result.ok) return;
  if (!result.caught) {
    toast('收线太早了，鱼跑掉了');
    return;
  }
  const leftover = state.inventory.addItem('raw_fish', 1);
  if (leftover) spillItemStack('raw_fish', leftover, player.position.x, player.position.y, player.position.z);
  if (state.mode === 'survival') {
    const stack = state.inventory.heldStack();
    if (state.inventory.damageStack(stack)) toast('鱼竿已损坏', 'error');
    grantPlayerXp(2);
  }
  state.saveDirty = true;
  refreshHotbar();
  playSound('pickup');
  toast('钓到一条生鱼 · 放进熔炉可烤熟');
}

function updateFishingScene(delta) {
  if (!state.fishing.active) return;
  if (state.inventory.heldItem()?.tool !== 'fishing_rod') {
    reelFishing(state.fishing);
    bobberMesh.visible = false;
    fishingLine.visible = false;
    toast('已收起鱼竿，本次没有钓到鱼');
    return;
  }
  const events = updateFishing(state.fishing, delta);
  if (events.includes('bite')) {
    toast('鱼咬钩了！快按左键收线');
    playSound('click');
  }
  if (events.includes('escape')) {
    bobberMesh.visible = false;
    fishingLine.visible = false;
    toast('鱼挣脱了，再抛一次竿吧');
  }
  if (state.fishing.active) {
    bobberMesh.position.y = state.fishingPosition.y + (state.fishing.bite ? Math.sin(performance.now() * 0.03) * 0.08 : 0);
    const positions = fishingLine.geometry.attributes.position;
    positions.setXYZ(0, camera.position.x, camera.position.y - 0.15, camera.position.z);
    positions.setXYZ(1, bobberMesh.position.x, bobberMesh.position.y, bobberMesh.position.z);
    positions.needsUpdate = true;
  }
}

function placeBoat() {
  if (!state.target || state.target.type !== 'block' || state.target.id !== BLOCK.WATER) {
    toast('请瞄准水面放置木船');
    return true;
  }
  const boat = boatManager.spawnAt(new THREE.Vector3(state.target.x + 0.5, state.target.y + 0.62, state.target.z + 0.5), player.yaw);
  if (!boat) {
    toast('附近木船数量已达上限');
    return true;
  }
  if (state.mode !== 'creative') state.inventory.consumeSelected();
  state.saveDirty = true;
  playSound('place');
  toast('木船已放下 · 右键登船，WASD 驾驶，Shift 下船');
  return true;
}

function enterBoat(entity) {
  if (!boatManager.entities.includes(entity)) return;
  state.ridingBoat = entity;
  boatManager.occupiedId = entity.id;
  player.position.copy(entity.position).add(new THREE.Vector3(0, 0.72, 0));
  player.velocityY = 0;
  player.grounded = true;
  state.mining = false;
  toast('已登船 · WASD 驾驶，Shift 或右键下船');
}

function exitBoat() {
  const boat = state.ridingBoat;
  if (!boat) return false;
  const candidates = [[1.4, 0], [-1.4, 0], [0, 1.4], [0, -1.4]];
  const point = candidates.map(([dx, dz]) => ({ x: boat.position.x + dx, y: boat.position.y + 0.8, z: boat.position.z + dz }))
    .find((candidate) => state.world.canPlayerFit(candidate.x, candidate.y, candidate.z));
  if (!point) {
    toast('船边没有安全位置，暂时无法下船');
    return false;
  }
  state.ridingBoat = null;
  boatManager.occupiedId = null;
  player.position.set(point.x, point.y, point.z);
  player.velocityY = 0;
  state.saveDirty = true;
  return true;
}

function breakBoat(entity) {
  if (!boatManager.entities.includes(entity)) return;
  if (state.ridingBoat === entity) {
    state.ridingBoat = null;
    boatManager.occupiedId = null;
  }
  boatManager.removeEntity(entity);
  spawnItemDrop('boat', 1, entity.position.x, entity.position.y + 0.4, entity.position.z);
  state.saveDirty = true;
  toast('木船已收回');
}

function interactBlock() {
  if (!state.target) return false;
  if (state.target.type === 'minecart') {
    interactMinecart(state.target.entity);
    return true;
  }
  if (state.inventory.heldItem()?.id === 'minecart' && state.target.type === 'block' && state.target.id === BLOCK.RAIL) {
    placeMinecart(state.target.x, state.target.y, state.target.z);
    return true;
  }
  if (interactSupplyLine()) return true;
  if (state.target.type === 'boat') {
    enterBoat(state.target.entity);
    return true;
  }
  if (state.target.type === 'animal') {
    if (state.target.entity.species === 'chicken') feedChicken(state.target.entity);
    else if (state.target.entity.species === 'cow') feedCow(state.target.entity);
    else if (state.inventory.heldItem()?.tool === 'shears') shearSheep(state.target.entity);
    else feedSheep(state.target.entity);
    return true;
  }
  if (state.target.type === 'villager') {
    openTrade(state.target.key);
    return true;
  }
  if (searchTowerChest()) return true;
  if (useHoe()) return true;
  if (usePotato()) return true;
  if (useWheatSeeds()) return true;
  if (useBoneMeal()) return true;
  if (useBucket()) return true;
  const shiftHeld = keys.has('ShiftLeft') || keys.has('ShiftRight');
  const held = state.inventory.heldItem();
  if (shiftHeld && held?.type === 'block' && [BLOCK.CHEST, BLOCK.FURNACE, BLOCK.HOPPER].includes(state.target.id)) {
    placeBlock();
    return true;
  }
  const definition = BLOCKS[state.target.id];
  if (!definition?.interactive) return false;
  if (state.target.id === BLOCK.CRAFTING_TABLE) openInventory(3);
  else if (state.target.id === BLOCK.FURNACE) openFurnace(state.target.x, state.target.y, state.target.z);
  else if (state.target.id === BLOCK.CHEST) openChest(state.target.x, state.target.y, state.target.z);
  else if (state.target.id === BLOCK.HOPPER) {
    if (shiftHeld && !held) {
      const key = `${state.target.x},${state.target.y},${state.target.z}`;
      const hopper = state.hoppers.get(key);
      if (!hopper) return true;
      const facing = (hopper.facing + 1) % 4;
      hopper.facing = facing;
      state.world.getBlockState(state.target.x, state.target.y, state.target.z).facing = facing;
      state.world.rebuildChunksAroundBlock(state.target.x, state.target.z);
      state.saveDirty = true;
      playSound('place');
      toast('漏斗朝向已旋转');
    } else openHopper(state.target.x, state.target.y, state.target.z);
  }
  else if (state.target.id === BLOCK.BED) sleepInBed(state.target);
  else if (state.target.id === BLOCK.DOOR) toggleDoor(state.target.x, state.target.y, state.target.z);
  else if (state.target.id === BLOCK.FENCE_GATE) {
    state.world.toggleBlockState(state.target.x, state.target.y, state.target.z);
    state.saveDirty = true;
    playSound('place');
  } else if (state.target.id === BLOCK.TRAPDOOR) {
    state.world.toggleBlockState(state.target.x, state.target.y, state.target.z);
    state.saveDirty = true;
    playSound('place');
  } else if (state.target.id === BLOCK.ENCHANTING_TABLE) openEnchant();
  else if (state.target.id === BLOCK.ANVIL) {
    const stack = state.inventory.slots[state.inventory.selected];
    if (stack?.id === 'enchanted_book') {
      openAnvilEnchant();
      return true;
    }
    const upgrades = { stone_pickaxe: 'iron_pickaxe', stone_axe: 'iron_axe', stone_shovel: 'iron_shovel', stone_hoe: 'iron_hoe' };
    const output = upgrades[stack?.id];
    if (output && state.inventory.countItem('iron_ingot') >= 1) {
      state.inventory.removeItem('iron_ingot', 1);
      state.inventory.slots[state.inventory.selected] = { id: output, count: 1, durability: ITEMS[output].durability, ...enchantmentField(stack.enchantments) };
      state.saveDirty = true;
      toast(`${ITEMS[stack.id].name}已改造成${ITEMS[output].name}`);
      playSound('pickup');
      refreshHotbar();
    } else {
      if (output) {
        toast(`改造${ITEMS[stack.id].name}需要 1 块铁锭`);
        return true;
      }
      const damaged = [stack, ...state.inventory.armor].find((item) =>
        item && ITEMS[item.id]?.durability && (item.durability ?? ITEMS[item.id].durability) < ITEMS[item.id].durability,
      );
      if (!damaged) {
        toast('手持损坏的工具或装备一件损坏护甲，并携带对应材料才能修理');
        return true;
      }
      const material = damaged.id.startsWith('diamond_') || damaged.id === 'ruin_blade' ? 'diamond'
        : damaged.id.startsWith('iron_') || damaged.id === 'shield' || damaged.id === 'shears' ? 'iron_ingot'
          : damaged.id.startsWith('stone_') ? 'cobblestone'
            : damaged.id.startsWith('wooden_') ? 'planks'
              : damaged.id === 'bow' ? 'string' : null;
      if (!material || state.inventory.countItem(material) < 1) {
        toast(`修理${ITEMS[damaged.id].name}需要 1 个${ITEMS[material]?.name || '对应材料'}`);
        return true;
      }
      state.inventory.removeItem(material, 1);
      const maxDurability = ITEMS[damaged.id].durability;
      const restored = Math.max(1, Math.floor(maxDurability * 0.25));
      damaged.durability = Math.min(maxDurability, damaged.durability + restored);
      state.saveDirty = true;
      toast(`${ITEMS[damaged.id].name}已修理 · 恢复 ${restored} 耐久`);
      playSound('pickup');
      refreshHotbar();
    }
  }
  return true;
}

function toggleDoor(x, y, z) {
  state.world.toggleDoor(x, y, z);
  const closed = !state.world.getDoorState(x, y, z).open;
  if (closed && collidesPlayer(player.position)) {
    state.world.toggleDoor(x, y, z);
    toast('门后没有足够空间，无法关门', 'error');
    return;
  }
  state.saveDirty = true;
  playSound('place');
}

function useSelectedFood() {
  if (state.survival.dead) return false;
  const stack = state.inventory.slots[state.inventory.selected];
  const item = stack ? ITEMS[stack.id] : null;
  if (item?.type !== 'food') {
    toast('请先在快捷栏选择可食用食物');
    return false;
  }
  if (!eatFood(state.survival, item)) {
    toast(state.survival.eatCooldown > 0 ? '正在进食，请稍候' : '饥饿值已满');
    return false;
  }
  const healed = healSurvival(state.survival, 1);
  state.inventory.consumeSelected();
  if (item.returnItem) state.inventory.addItem(item.returnItem, 1);
  state.saveDirty = true;
  refreshHotbar();
  renderInventory();
  playSound('pickup');
  toast(`食用${item.name} · 饥饿 +${item.hunger}${healed ? ' · 生命 +1' : ''}`);
  return true;
}

function pickBlock() {
  if (state.target?.type !== 'block') return;
  const key = BLOCKS[state.target.id]?.key;
  if (!key) return;
  let index = state.inventory.slots.findIndex((stack) => stack?.id === key);
  if (index < 0 && state.mode === 'creative') {
    state.inventory.addItem(key, 64);
    index = state.inventory.slots.findIndex((stack) => stack?.id === key);
  }
  if (index >= 0) {
    state.inventory.selected = index < 9 ? index : state.inventory.selected;
    if (index >= 9) {
      const empty = state.inventory.slots.slice(0, 9).findIndex((stack) => !stack);
      if (empty >= 0) {
        [state.inventory.slots[empty], state.inventory.slots[index]] = [state.inventory.slots[index], state.inventory.slots[empty]];
        state.inventory.selected = empty;
      }
    }
    refreshHotbar();
  }
}

function dropHeldItem() {
  const stack = state.inventory.slots[state.inventory.selected];
  if (!stack) return;
  camera.getWorldDirection(raycasterDirection);
  const position = player.position.clone();
  position.y += 1.25;
  position.addScaledVector(raycasterDirection, 0.75);
  const drop = spawnItemDrop(stack.id, 1, 0, 0, 0, stack.durability, false, stack.enchantments);
  if (!drop) return;
  drop.mesh.position.copy(position);
  drop.velocity.copy(raycasterDirection).multiplyScalar(4);
  drop.velocity.y += 1.5;
  drop.mergeOnGround = true;
  if (state.mode !== 'creative') state.inventory.consumeSelected();
  state.saveDirty = true;
  refreshHotbar();
  playSound('click');
}

function returnCursorItem() {
  const cursor = state.inventory.cursor;
  if (!cursor) return;
  const leftover = state.inventory.addItem(cursor.id, cursor.count, cursor.durability, cursor.enchantments);
  if (leftover) {
    spillItemStack(cursor.id, leftover, player.position.x, player.position.y, player.position.z, cursor.durability, cursor.enchantments);
    toast('背包已满，手持物品已掉落在身边', 'error');
  }
  state.inventory.cursor = null;
  state.saveDirty = true;
}

function returnCraftItems() {
  let spilled = false;
  for (let index = 0; index < 9; index++) {
    const stack = state.craftSlots[index];
    if (!stack) continue;
    const leftover = state.inventory.addItem(stack.id, stack.count, stack.durability, stack.enchantments);
    if (leftover) {
      spillItemStack(stack.id, leftover, player.position.x, player.position.y, player.position.z, stack.durability, stack.enchantments);
      spilled = true;
    }
    state.craftSlots[index] = null;
  }
  returnCursorItem();
  if (spilled) toast('背包空间不足，部分合成材料已掉落在身边', 'error');
  state.saveDirty = true;
}

function setCraftSize(size) {
  if (state.craftSize === size) return;
  returnCraftItems();
  state.craftSlots.fill(null);
  state.craftSize = size;
}

function renderEnchantOptions() {
  const stack = state.inventory.heldStack();
  if (!stack || !ITEMS[stack.id]?.durability) {
    ui.enchantItem.textContent = '请先在快捷栏手持可附魔的工具或护甲';
    ui.enchantOptions.innerHTML = '';
    return;
  }
  const level = getPlayerLevel(state.survival.xp);
  const current = stack.enchantments || {};
  ui.enchantItem.innerHTML = `<strong>${ITEMS[stack.id].name}</strong><span>玩家等级 ${level} · 当前经验 ${state.survival.xp}</span>`;
  ui.enchantOptions.innerHTML = Object.entries(ENCHANTMENTS).map(([id, definition]) => {
    if (!canEnchantStack(stack, id)) return '';
    const currentLevel = current[id] || 0;
    const maxed = currentLevel >= definition.maxLevel;
    const cost = getEnchantCost(id, currentLevel);
    const disabled = maxed || level < cost;
    return `<button data-enchant="${id}" ${disabled ? 'disabled' : ''}><strong>${definition.name} ${currentLevel}/${definition.maxLevel}</strong><span>${maxed ? '已满级' : `消耗 ${cost} 级`}</span></button>`;
  }).join('') || '<p class="help-note">这件装备没有可用附魔。</p>';
}

function openEnchant() {
  if (!state.gameStarted || state.paused || !state.world) return;
  state.modal = 'enchant';
  state.mining = false;
  renderEnchantOptions();
  ui.enchant.classList.remove('hidden');
  if (document.pointerLockElement) document.exitPointerLock();
}

function applyEnchant(id) {
  const stack = state.inventory.heldStack();
  if (!stack || !canEnchantStack(stack, id)) return;
  const current = getEnchantLevel(stack, id);
  const cost = getEnchantCost(id, current);
  if (getPlayerLevel(state.survival.xp) < cost) {
    toast('玩家等级不足，继续挖矿或击败怪物获得经验');
    return;
  }
  if (!enchantStack(stack, id)) return;
  spendPlayerLevels(state.survival, cost);
  state.saveDirty = true;
  toast(`${ITEMS[stack.id].name}获得${ENCHANTMENTS[id].name} ${current + 1}`);
  playSound('pickup');
  refreshHotbar();
  renderEnchantOptions();
}

function targetMapSummary() {
  const target = state.target;
  if (!target) return '<strong>准星目标：无</strong><span>瞄准方块或生物后显示距离与高差。</span>';
  const name = target.type === 'block' ? BLOCKS[target.id]?.name || '方块'
    : target.type === 'monster' ? MONSTER.name
      : target.type === 'villager' ? target.villager.name
        : target.type === 'minecart' ? '矿车'
          : target.type === 'boat' ? '木船'
            : { sheep: '羊', chicken: '鸡', cow: '牛' }[target.entity?.species] || '动物';
  const point = target.type === 'block'
    ? new THREE.Vector3(target.x + 0.5, target.y + 0.5, target.z + 0.5)
    : target.type === 'villager'
      ? new THREE.Vector3(target.villager.x, target.villager.y + 0.9, target.villager.z)
      : target.type === 'minecart'
        ? target.entity.group.position.clone().add(new THREE.Vector3(0, 0.5, 0))
        : target.entity.position.clone().add(new THREE.Vector3(0, 0.9, 0));
  const distance = camera.position.distanceTo(point);
  const height = point.y - camera.position.y;
  return `<strong>准星目标：${name}</strong><span>距离 ${distance.toFixed(1)}m · 高差 ${height >= 0 ? '+' : ''}${height.toFixed(1)}m</span>`;
}

function openMap() {
  if (!state.gameStarted || state.paused || !state.world) return;
  if (state.mode === 'survival' && state.inventory.countItem('map') <= 0) {
    toast('先用 8 张纸和 1 个木炭合成探索地图');
    return;
  }
  state.modal = 'map';
  state.mining = false;
  const tracked = getTrackedQuest(state.world.quest);
  const questVillage = getVillageQuestVillage(state.world.quest);
  let questTarget = null;
  if (tracked?.entry.id === TOWER_QUEST_ID) {
    questTarget = tracked.entry.phase === 'active' ? tracked.entry.ruin : questVillage;
  } else if (tracked?.entry.id === SUPPLY_QUEST_ID) {
    if (tracked.entry.phase === 'active' && tracked.entry.site) {
      const cart = supplyCart();
      const broken = tracked.entry.site.broken?.[Math.min(tracked.entry.repairedSegments || 0, (tracked.entry.site.broken?.length || 1) - 1)] || tracked.entry.site.end;
      questTarget = !tracked.entry.repaired ? { ...broken, y: tracked.entry.site.y }
        : tracked.entry.cargoLoaded && cart ? { x: cart.group.position.x, y: cart.group.position.y, z: cart.group.position.z }
          : tracked.entry.site.end;
    } else questTarget = questVillage;
  } else if (tracked?.entry.id === VILLAGE_QUEST.id && tracked.entry.phase === 'mining') {
    questTarget = getVillageMineEntrance(tracked.entry.worldChanges.mine);
  } else if (tracked?.entry.id === REBUILD_QUEST_ID && tracked.entry.phase === 'active') {
    const status = getVillageQuestStatus(state.inventory, state.world.quest, [...state.furnaces.values()]);
    questTarget = status.ok ? questVillage : tracked.entry.worldChanges.facility;
  } else if (tracked) questTarget = questVillage;
  const view = buildMapView(state.exploration, state.seedNumber, player.position.x, player.position.z, undefined, (site) => state.world.isRuinSiteValid(site));
  const targetChunkX = questTarget ? Math.floor(questTarget.x / 16) : null;
  const targetChunkZ = questTarget ? Math.floor(questTarget.z / 16) : null;
  const targetOutside = questTarget && (Math.abs(targetChunkX - view.centerX) > view.radius || Math.abs(targetChunkZ - view.centerZ) > view.radius);
  const edgeX = targetOutside ? clamp(targetChunkX - view.centerX, -view.radius, view.radius) : null;
  const edgeZ = targetOutside ? clamp(targetChunkZ - view.centerZ, -view.radius, view.radius) : null;
  ui.mapGrid.innerHTML = view.cells.map((cell) => {
    const questHere = questTarget && targetChunkX === cell.cx && targetChunkZ === cell.cz;
    const edgeHere = targetOutside && cell.dx === edgeX && cell.dz === edgeZ;
    const villageHere = tracked && questVillage && Math.floor(questVillage.x / 16) === cell.cx && Math.floor(questVillage.z / 16) === cell.cz;
    const classes = ['map-cell', cell.explored ? 'explored' : 'unexplored', cell.current ? 'current' : '', cell.ruin ? 'has-ruin' : '', questHere ? 'quest-target' : '', edgeHere ? 'quest-edge' : '', villageHere ? 'quest-village' : ''].filter(Boolean).join(' ');
    const marker = cell.current ? '你' : questHere ? '!' : edgeHere ? directionArrow(questTarget.x - player.position.x, questTarget.z - player.position.z) : villageHere ? '村' : cell.ruin ? cell.ruin.discovered ? '遗' : '?' : cell.explored ? '·' : '';
    return `<div class="${classes}" title="区块 ${cell.cx}, ${cell.cz}${cell.ruin ? ` · ${cell.ruin.name}` : ''}${edgeHere ? ' · 任务目标在图外' : ''}">${marker}</div>`;
  }).join('');
  const targetDx = questTarget ? questTarget.x - player.position.x : 0;
  const targetDz = questTarget ? questTarget.z - player.position.z : 0;
  const targetDy = questTarget ? (questTarget.y ?? player.position.y) - player.position.y : 0;
  ui.mapQuestSummary.innerHTML = questTarget
    ? `<strong>${[TOWER_QUEST_ID, SUPPLY_QUEST_ID].includes(tracked?.entry.id) && tracked.entry.phase === 'return' ? '返回原村' : tracked?.definition.title || '任务目标'}</strong><span>${Math.round(Math.hypot(targetDx, targetDz))}m ${directionArrow(targetDx, targetDz)} · 高差 ${targetDy >= 0 ? '+' : ''}${Math.round(targetDy)}m${targetOutside ? ' · 图外' : ''} · X=${questTarget.x}，Z=${questTarget.z}${questVillage && questTarget !== questVillage ? ` · 返回村 X=${questVillage.x}，Z=${questVillage.z}` : ''}</span>`
    : '<strong>暂无追踪任务</strong><span>按 J 打开任务日志并选择追踪。</span>';
  ui.mapTargetSummary.innerHTML = targetMapSummary();
  ui.mapSummary.innerHTML = view.nearest
    ? `<strong>${view.nearest.name}</strong><span>X=${view.nearest.x}，Z=${view.nearest.z} · ${Math.round(view.nearest.distance)}m · ${view.nearest.discovered ? '已发现' : '地图线索'}</span>`
    : '<strong>附近没有遗迹线索</strong><span>继续探索新区块以扩展地图。</span>';
  ui.map.classList.remove('hidden');
  if (document.pointerLockElement) document.exitPointerLock();
}

function openQuestLog() {
  if (!state.gameStarted || state.paused || !state.world) return;
  state.modal = 'quest-log';
  state.mining = false;
  $('#quest-log-screen').classList.remove('hidden');
  if (document.pointerLockElement) document.exitPointerLock();
  const questState = state.world.quest;
  const tracked = getTrackedQuest(questState);
  const objective = tracked
    ? getTrackedQuestObjective(state.inventory, questState, [...state.furnaces.values()], state.world.findNearestVillage(player.position.x, player.position.z))
    : { title: '自由探索', label: '未追踪', next: '在下方选择一项任务追踪，或继续自由探索。', location: '', requirements: [] };
  const requirementMarkup = objective.requirements.map((requirement) => {
    const missing = Math.max(0, requirement.count - requirement.owned);
    return `<span>${ITEMS[requirement.id]?.name || requirement.id} ${requirement.owned}/${requirement.count}${missing ? ` · 还差 ${missing}` : ' · 已齐'}</span>`;
  }).join('');
  $('#quest-log-screen .eyebrow').textContent = 'QUEST JOURNAL';
  $('#quest-log-screen h2').textContent = '任务日志';
  $('#quest-current-objective').innerHTML = `
    <div class="quest-current-heading"><span>${objective.title}</span><b>${objective.label}</b></div>
    <strong>${objective.next}</strong>
    ${objective.location ? `<div class="quest-objective-location">${objective.location}</div>` : ''}
    ${requirementMarkup ? `<div class="quest-objective-requirements">${requirementMarkup}</div>` : ''}`;
  const chapters = new Map();
  for (const definition of Object.values(QUEST_DEFINITIONS)) {
    const entry = questState.quests[definition.id];
    if (!entry || entry.phase === 'locked') continue;
    if (!chapters.has(definition.chapter)) chapters.set(definition.chapter, []);
    chapters.get(definition.chapter).push({ definition, entry });
  }
  $('#quest-log-list').innerHTML = [...chapters].map(([chapter, quests]) => `
    <section class="quest-chapter">
      <h3>${chapter}</h3>
      ${quests.map(({ definition, entry }) => {
        const completed = entry.phase === 'completed';
        const trackedEntry = questState.trackedId === entry.id && !completed;
        const status = completed ? '已完成' : trackedEntry ? '追踪中' : entry.phase === 'available' ? '可接取' : '进行中';
        return `<article class="quest-log-entry${completed ? ' completed' : ''}">
          <span>${status}</span>
          <div><strong>${definition.title}</strong><p>${definition.summary}</p>
            ${completed ? '' : `<button data-track-quest="${entry.id}">${trackedEntry ? '取消追踪' : '追踪任务'}</button>`}
          </div>
        </article>`;
      }).join('')}
    </section>`).join('') || '<div class="quest-log-entry"><p>暂时没有任务记录。</p></div>';
}

function findSafeStandingPoint(origin) {
  const offsets = [[0, 0]];
  for (let radius = 1; radius <= 2; radius++) {
    for (let dz = -radius; dz <= radius; dz++) {
      for (let dx = -radius; dx <= radius; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) === radius) offsets.push([dx, dz]);
      }
    }
  }
  for (const [dx, dz] of offsets) {
    for (const dy of [0, 1, -1, 2]) {
      const point = { x: origin.x + dx, y: origin.y + dy, z: origin.z + dz };
      if (point.y < 1 || point.y >= WORLD_HEIGHT - 2) continue;
      if (state.world.canPlayerFit(point.x, point.y, point.z)
        && state.world.getBlock(Math.floor(point.x), Math.floor(point.y + 0.5), Math.floor(point.z)) !== BLOCK.WATER
        && state.world.getBlock(Math.floor(point.x), Math.floor(point.y + 1.5), Math.floor(point.z)) !== BLOCK.WATER
        && state.world.isSolid(Math.floor(point.x), Math.floor(point.y - 0.05), Math.floor(point.z))) return point;
    }
  }
  return null;
}

function findBedRespawn() {
  if (!state.respawn) return { point: null, reason: '已返回世界出生点' };
  const saved = state.respawn;
  state.world.updateChunks(new THREE.Vector3(saved.x, saved.y, saved.z), true);
  const bedX = Math.floor(saved.x);
  const bedY = Math.floor(saved.y - 1);
  const bedZ = Math.floor(saved.z);
  if (state.world.getBlock(bedX, bedY, bedZ) !== BLOCK.BED) {
    state.respawn = null;
    state.saveDirty = true;
    return { point: null, reason: '床已消失，已返回世界出生点' };
  }
  const point = findSafeStandingPoint(saved);
  return { point, reason: point ? '已返回床边重生点' : '床旁没有安全位置，已返回世界出生点' };
}

function grantPlayerXp(amount) {
  if (state.mode !== 'survival' || state.survival.dead) return;
  const levels = addPlayerXp(state.survival, amount);
  state.saveDirty = true;
  if (levels > 0) toast(`玩家等级提升 · ${getPlayerLevel(state.survival.xp)} 级`);
}

function dropMonsterLoot(entity) {
  grantPlayerXp(entity.ranged ? 8 : 5);
  if (entity.ranged) {
    spawnItemDrop('arrow', 1 + Math.floor(Math.random() * 2), entity.position.x, entity.position.y + 0.4, entity.position.z);
    spawnItemDrop('string', Math.random() < 0.5 ? 1 : 0, entity.position.x, entity.position.y + 0.4, entity.position.z);
    spawnItemDrop('bone', 1 + Math.floor(Math.random() * 2), entity.position.x, entity.position.y + 0.4, entity.position.z);
  } else spawnItemDrop('rotten_flesh', Math.random() < 0.35 ? 2 : 1, entity.position.x, entity.position.y + 0.4, entity.position.z);
  state.saveDirty = true;
}

function dropSheepLoot(entity) {
  spawnItemDrop('raw_mutton', Math.random() < 0.35 ? 2 : 1, entity.position.x, entity.position.y + 0.4, entity.position.z);
  if (!entity.sheared) spawnItemDrop('wool', 1, entity.position.x, entity.position.y + 0.4, entity.position.z);
  spawnItemDrop('string', Math.random() < 0.35 ? 1 : 0, entity.position.x, entity.position.y + 0.4, entity.position.z);
  state.saveDirty = true;
}

function dropChickenLoot(entity) {
  spawnItemDrop('raw_chicken', 1, entity.position.x, entity.position.y + 0.3, entity.position.z);
  spawnItemDrop('feather', 1 + Math.floor(Math.random() * 2), entity.position.x, entity.position.y + 0.3, entity.position.z);
  state.saveDirty = true;
}

function dropCowLoot(entity) {
  spawnItemDrop('raw_beef', Math.random() < 0.4 ? 2 : 1, entity.position.x, entity.position.y + 0.5, entity.position.z);
  spawnItemDrop('leather', 1 + Math.floor(Math.random() * 2), entity.position.x, entity.position.y + 0.5, entity.position.z);
  state.saveDirty = true;
}

function shearSheep(entity) {
  const wool = sheepManager.shear(entity);
  if (!wool) {
    toast('只有长毛的成年羊才能剪毛');
    return;
  }
  const leftover = state.inventory.addItem('wool', wool);
  if (leftover) spillItemStack('wool', leftover, player.position.x, player.position.y, player.position.z);
  const stack = state.inventory.slots[state.inventory.selected];
  if (state.inventory.damageStack(stack)) toast('剪刀已损坏', 'error');
  state.saveDirty = true;
  refreshHotbar();
  playSound('pickup');
  toast(`剪下 ${wool} 份羊毛 · 羊会在约 3 分钟后重新长毛`);
}

function feedSheep(entity) {
  const stack = state.inventory.slots[state.inventory.selected];
  if (stack?.id !== 'wheat' || !sheepManager.feed(entity)) {
    toast('手持小麦右键喂羊；两只成年羊相爱后会生出羊羔');
    return false;
  }
  state.inventory.consumeSelected();
  state.saveDirty = true;
  refreshHotbar();
  playSound('pickup');
  toast('羊吃下了小麦；再喂一只成年羊即可繁殖');
  return true;
}

function feedChicken(entity) {
  const stack = state.inventory.slots[state.inventory.selected];
  if (stack?.id !== 'wheat_seeds' || !chickenManager.feed(entity)) {
    toast('手持小麦种子右键喂鸡；两只成年鸡会繁殖小鸡');
    return false;
  }
  state.inventory.consumeSelected();
  state.saveDirty = true;
  refreshHotbar();
  playSound('pickup');
  toast('鸡吃下了种子；再喂一只成年鸡即可繁殖');
  return true;
}

function feedCow(entity) {
  const stack = state.inventory.slots[state.inventory.selected];
  if (stack?.id !== 'wheat' || !cowManager.feed(entity)) {
    toast('手持小麦右键喂牛；两只成年牛会繁殖小牛');
    return false;
  }
  state.inventory.consumeSelected();
  state.saveDirty = true;
  refreshHotbar();
  playSound('pickup');
  toast('牛吃下了小麦；再喂一只成年牛即可繁殖');
  return true;
}

function startBowCharge() {
  if (state.inventory.heldItem()?.tool !== 'bow' || player.attackTimer > 0) return false;
  if (state.mode === 'survival' && state.inventory.countItem('arrow') <= 0) {
    toast('没有箭了，先用木棍、燧石和羽毛制作箭');
    return true;
  }
  state.bowCharging = true;
  state.bowCharge = 0;
  state.mining = false;
  return true;
}

function releaseBow() {
  if (!state.bowCharging) return false;
  state.bowCharging = false;
  if (!state.gameStarted || state.paused || state.modal || state.survival.dead) return false;
  const held = state.inventory.heldItem();
  if (held?.tool !== 'bow') return false;
  if (state.mode === 'survival' && state.inventory.countItem('arrow') <= 0) return false;
  const charge = Math.max(0.15, state.bowCharge);
  camera.getWorldDirection(raycasterDirection);
  const origin = camera.position.clone().addScaledVector(raycasterDirection, 0.45);
  arrowManager.shoot(origin, raycasterDirection, 'player', { damage: Math.round(3 + charge * 5), speed: 16 + charge * 14 });
  if (state.mode === 'survival') {
    state.inventory.removeItem('arrow', 1);
    const stack = state.inventory.slots[state.inventory.selected];
    if (state.inventory.damageStack(stack)) toast('弓已损坏', 'error');
  }
  state.bowCharge = 0;
  player.attackTimer = 0.45;
  state.saveDirty = true;
  refreshHotbar();
  playSound('bow');
  return true;
}

function attackMonster() {
  if (player.attackTimer > 0 || state.survival.dead) return false;
  updateTarget();
  const target = state.target;
  if (!target || target.type === 'block') return false;
  const held = state.inventory.heldItem();
  const damage = state.mode === 'creative' ? 100 : held?.tool === 'sword' ? held.damage : 1;
  player.attackTimer = held?.tool === 'sword' ? 0.42 : 0.55;
  const manager = target.type === 'monster' ? monsterManager : target.entity.species === 'chicken' ? chickenManager : target.entity.species === 'cow' ? cowManager : sheepManager;
  const result = manager.hit(target.entity, damage, player.position);
  if (target.entity === state.towerEncounterEntity) {
    const tower = state.world?.quest?.quests?.[TOWER_QUEST_ID];
    if (tower) tower.guard = { x: target.entity.position.x, y: target.entity.position.y, z: target.entity.position.z, health: target.entity.health };
    state.saveDirty = true;
  }
  spawnParticles(target.entity.position.x, target.entity.position.y + 1, target.entity.position.z, target.type === 'monster' ? '#78965c' : target.entity.species === 'chicken' ? '#f1efe4' : '#e8e4d8', 8);
  playSound('break');
  if (state.mode === 'survival' && held?.type === 'tool' && target.type === 'monster') {
    const stack = state.inventory.slots[state.inventory.selected];
    if (state.inventory.damageStack(stack)) toast(`${held.name}已损坏`, 'error');
    refreshHotbar();
  }
  if (result.died) toast(target.type === 'monster' ? `${MONSTER.name}已击败 · 掉落腐肉` : target.entity.species === 'chicken' ? '鸡已倒下 · 掉落生鸡肉与羽毛' : target.entity.species === 'cow' ? '牛已倒下 · 掉落生牛肉与皮革' : '羊已倒下 · 掉落生羊肉与羊毛');
  updateTarget();
  return result.applied > 0;
}

function activeShieldStack() {
  const held = state.inventory.slots[state.inventory.selected];
  if (held?.id === 'shield') return held;
  return state.inventory.offhand?.id === 'shield' ? state.inventory.offhand : null;
}

function cycleOffhand() {
  const stacks = [...state.inventory.slots, state.inventory.offhand].filter(Boolean);
  const candidates = [];
  const seen = new Set();
  for (const stack of stacks) {
    const item = ITEMS[stack.id];
    if (!item || seen.has(stack.id)) continue;
    if (!(item.tool === 'shield' || item.tool === 'sword' || item.tool === 'bow' || ['crystal_pistol', 'crystal_rifle'].includes(stack.id))) continue;
    seen.add(stack.id);
    candidates.push(stack.id);
  }
  if (!candidates.length) {
    toast('背包中没有可切换的副手装备');
    return;
  }
  const currentIndex = candidates.indexOf(state.inventory.offhand?.id);
  const nextId = candidates[(currentIndex + 1) % candidates.length];
  const slotIndex = state.inventory.slots.findIndex((stack) => stack?.id === nextId);
  if (slotIndex < 0) {
    toast(`副手 · ${ITEMS[nextId].name}`);
    return;
  }
  const previous = state.inventory.offhand;
  state.inventory.offhand = state.inventory.slots[slotIndex];
  state.inventory.slots[slotIndex] = previous || null;
  state.shieldBlocking = false;
  state.saveDirty = true;
  refreshHotbar();
  renderInventory();
  toast(`副手 · ${ITEMS[nextId].name}`);
}

function damageShield() {
  const shield = activeShieldStack();
  if (!shield) return;
  if (state.inventory.damageStack(shield)) toast('盾牌已损坏', 'error');
  refreshHotbar();
}

function hurtPlayer(amount, reason, source = null) {
  if (state.mode !== 'survival' || state.survival.dead) return { applied: 0, died: false };
  if (state.shieldBlocking && activeShieldStack() && source) {
    camera.getWorldDirection(raycasterDirection);
    raycasterDirection.y = 0;
    raycasterDirection.normalize();
    const incoming = source.clone().sub(player.position);
    incoming.y = 0;
    if (incoming.lengthSq() > 0 && incoming.normalize().dot(raycasterDirection) > 0.25) {
      damageShield();
      state.saveDirty = true;
      playSound('click');
      toast('盾牌格挡了攻击');
      return { applied: 0, died: false };
    }
  }
  const defense = state.inventory.armorDefense();
  const protection = state.inventory.protectionLevel();
  const reduction = Math.min(0.8, defense * 0.04 + protection * 0.04);
  const reducedDamage = amount > 0 ? Math.max(1, Math.round(amount * (1 - reduction))) : 0;
  const result = damageSurvival(state.survival, reducedDamage, { reason });
  if (!result.applied) return result;
  state.inventory.damageArmor();
  state.saveDirty = true;
  spawnParticles(player.position.x, player.position.y + 0.9, player.position.z, '#c75b4d', 6);
  playSound('break');
  toast(`${reason} · -${result.applied} 生命`, 'error');
  if (result.died) killPlayer(reason);
  return result;
}

function killPlayer(reason = '你倒在了荒野中') {
  if (state.modal === 'death' || state.mode !== 'survival') return;
  state.survival.dead = true;
  state.survival.deathReason = reason;
  state.survival.deaths++;
  state.deathLocation = { x: player.position.x, y: player.position.y, z: player.position.z };
  const stacks = [...state.inventory.slots, state.inventory.offhand, ...state.inventory.armor, state.inventory.cursor, ...state.craftSlots].filter(Boolean);
  stacks.forEach((stack, index) => {
    const drop = spawnItemDrop(stack.id, stack.count, player.position.x, player.position.y, player.position.z, stack.durability, false, stack.enchantments);
    if (!drop) return;
    const angle = index * 2.399;
    drop.velocity.set(Math.cos(angle) * 1.8, 2.5 + (index % 3) * 0.35, Math.sin(angle) * 1.8);
    drop.delay = 1.5;
  });
  state.inventory.clearForRespawn();
  state.craftSlots.fill(null);
  state.mining = false;
  state.bowCharging = false;
  state.shieldBlocking = false;
  state.ridingBoat = null;
  boatManager.occupiedId = null;
  state.fishing = createFishingState();
  state.anvil = null;
  bobberMesh.visible = false;
  fishingLine.visible = false;
  state.modal = 'death';
  state.paused = false;
  ['inventory-screen', 'trade-screen', 'quest-log-screen', 'map-screen', 'enchant-screen', 'anvil-screen', 'help-screen', 'character-screen', 'pause-screen'].forEach((id) => $(`#${id}`).classList.add('hidden'));
  ui.death.classList.remove('hidden');
  $('#death-reason').textContent = reason;
  $('#death-respawn-info').textContent = `全部物品已掉落在 ${Math.floor(player.position.x)}, ${Math.floor(player.position.y)}, ${Math.floor(player.position.z)}。重生后可返回拾取。`;
  if (document.pointerLockElement) document.exitPointerLock();
  state.saveDirty = true;
  refreshHotbar();
  refreshHud();
}

function respawnPlayer() {
  if (!state.world || !state.survival.dead) return;
  const result = state.respawn ? findBedRespawn() : { point: null, reason: '已返回安全出生点' };
  const point = result.point || findSafeStandingPoint(state.world.getSpawn()) || state.world.getSpawn();
  player.position.set(point.x, point.y, point.z);
  player.velocityY = 0;
  player.grounded = false;
  player.peakY = -Infinity;
  player.attackTimer = 0;
  state.survival = createSurvivalState({ deaths: state.survival.deaths, xp: state.survival.xp });
  state.paused = false;
  state.modal = null;
  state.target = null;
  ui.death.classList.add('hidden');
  state.world.updateChunks(player.position, true);
  refreshHotbar();
  refreshHud();
  requestPointerLock();
  toast(`${result.reason} · 返回死亡地点可拾取掉落`);
}

function returnToRespawn() {
  if (!state.world) return;
  const result = state.respawn ? findBedRespawn() : { point: null, reason: '已返回世界出生点' };
  const point = result.point || findSafeStandingPoint(state.world.getSpawn()) || state.world.getSpawn();
  player.position.set(point.x, point.y, point.z);
  player.velocityY = 0;
  player.grounded = false;
  player.peakY = -Infinity;
  state.paused = false;
  state.modal = null;
  ui.pause.classList.add('hidden');
  ui.death.classList.add('hidden');
  state.world.updateChunks(player.position, true);
  refreshHud();
  requestPointerLock();
  toast(result.reason);
}

function openInventory(size = 2) {
  if (!state.gameStarted || state.paused) return;
  if (!size && state.target && BLOCKS[state.target.id]?.interactive) size = 3;
  setCraftSize(size || 2);
  state.modal = 'inventory';
  state.mining = false;
  ui.pointerLockRetry.classList.add('hidden');
  ui.inventory.classList.remove('hidden');
  if (document.pointerLockElement) document.exitPointerLock();
  renderInventory();
}

function openFurnace(x, y, z) {
  if (!state.gameStarted || state.paused) return;
  const key = `${x},${y},${z}`;
  if (!state.furnaces.has(key)) state.furnaces.set(key, createFurnaceState());
  state.activeFurnaceKey = key;
  state.activeFurnace = state.furnaces.get(key);
  state.modal = 'furnace';
  state.mining = false;
  ui.inventory.classList.remove('hidden');
  if (document.pointerLockElement) document.exitPointerLock();
  renderInventory();
}

function openChest(x, y, z, forceStorage = false) {
  if (!state.gameStarted || state.paused) return;
  const key = chestKeyForBlock(x, y, z);
  if (key === 'public:warehouse' && !forceStorage) {
    openWarehouseOrderBoard();
    return;
  }
  const ruinId = state.world.getRuinChestId(x, y, z);
  const firstRuinClaim = ruinId && !state.exploration.claimedRuins.includes(ruinId);
  if (!state.chests.has(key) || firstRuinClaim) {
    const slots = state.chests.get(key) || Array(27).fill(null);
    if (firstRuinClaim) {
      const emptySlots = slots.map((stack, index) => stack ? -1 : index).filter((index) => index >= 0);
      if (emptySlots.length < 3) {
        toast('遗迹箱剩余空位不足，先取出一些物品再领取奖励');
      } else {
        const loot = [
          { id: 'ruin_blade', count: 1, durability: ITEMS.ruin_blade.durability },
          { id: 'emerald', count: 3, durability: null },
          { id: 'diamond', count: 1, durability: null },
        ];
        loot.forEach((stack, index) => { slots[emptySlots[index]] = stack; });
        state.exploration.claimedRuins.push(ruinId);
        toast('发现遗迹战利品：遗迹长剑、绿宝石与钻石');
      }
    }
    state.chests.set(key, slots);
    state.saveDirty = true;
  }
  state.activeChestKey = key;
  state.modal = 'chest';
  state.activeTraderKey = null;
  state.mining = false;
  ui.trade.classList.add('hidden');
  ui.inventory.classList.remove('hidden');
  if (document.pointerLockElement) document.exitPointerLock();
  renderInventory();
}

function openHopper(x, y, z) {
  if (!state.gameStarted || state.paused) return;
  const key = `${x},${y},${z}`;
  if (!state.hoppers.has(key)) {
    const blockState = state.world.getBlockState(x, y, z);
    state.hoppers.set(key, createHopperState(blockState.facing, blockState.output));
  }
  state.activeHopperKey = key;
  state.modal = 'hopper';
  state.mining = false;
  ui.inventory.classList.remove('hidden');
  if (document.pointerLockElement) document.exitPointerLock();
  renderInventory();
}

function toggleHopperOutput() {
  if (state.modal !== 'hopper' || !state.activeHopperKey) return;
  const hopper = state.hoppers.get(state.activeHopperKey);
  if (!hopper) return;
  hopper.output = hopper.output === 'horizontal' ? 'down' : 'horizontal';
  const [x, y, z] = state.activeHopperKey.split(',').map(Number);
  state.world.getBlockState(x, y, z).output = hopper.output;
  state.world.rebuildChunksAroundBlock(x, z);
  state.saveDirty = true;
  renderHopper();
}

function anvilEquipmentSlots() {
  return [
    ...state.inventory.slots.map((stack, index) => ({ stack, container: 'inventory', index, location: `背包 ${index + 1}` })),
    ...state.inventory.armor.map((stack, index) => ({ stack, container: 'armor', index, location: ['头盔', '胸甲', '护腿', '靴子'][index] })),
    { stack: state.inventory.offhand, container: 'offhand', index: 0, location: '副手' },
  ].filter(({ stack }) => stack && ITEMS[stack.id]?.durability);
}

function anvilTargetStack(target) {
  if (!target) return null;
  if (target.container === 'inventory') return state.inventory.slots[target.index] || null;
  if (target.container === 'armor') return state.inventory.armor[target.index] || null;
  if (target.container === 'offhand') return state.inventory.offhand;
  return null;
}

function anvilEnchantSummary(stack) {
  return Object.entries(stack?.enchantments || {}).map(([id, level]) => `${ENCHANTMENTS[id]?.name || id} ${level}`).join(' · ') || '无附魔';
}

function openAnvilEnchant() {
  if (!state.gameStarted || state.paused) return;
  const book = state.inventory.slots[state.inventory.selected];
  if (book?.id !== 'enchanted_book') return;
  state.anvil = { bookSlot: state.inventory.selected, bookStack: book, target: null, targetStack: null };
  state.modal = 'anvil';
  state.mining = false;
  ui.anvil.classList.remove('hidden');
  if (document.pointerLockElement) document.exitPointerLock();
  renderAnvilEnchant();
}

function renderAnvilEnchant() {
  const session = state.anvil;
  const book = session ? state.inventory.slots[session.bookSlot] : null;
  if (!session || book?.id !== 'enchanted_book') return;
  const bookEnchants = Object.entries(book.enchantments || {}).map(([id, level]) => `${ENCHANTMENTS[id]?.name || id} ${level}`).join(' · ');
  ui.anvilBook.innerHTML = `<img src="${getItemIcon(book.id)}" alt=""><div><strong>附魔书</strong><span>${bookEnchants}</span></div>`;
  ui.anvilTargets.innerHTML = anvilEquipmentSlots().map(({ stack, container, index, location }) => {
    const upgrade = getEnchantBookUpgrade(stack, book);
    const selected = session.target?.container === container && session.target.index === index;
    const incompatible = !upgrade && !Object.entries(book.enchantments || {}).some(([id]) => canEnchantStack(stack, id));
    const status = upgrade ? `可附魔 · ${ENCHANTMENTS[upgrade.id].name} ${upgrade.level}` : incompatible ? '附魔不兼容' : '已有同级或更高附魔';
    const maxDurability = ITEMS[stack.id].durability;
    const durability = clamp(stack.durability ?? maxDurability, 0, maxDurability);
    return `<button class="anvil-target${selected ? ' selected' : ''}" data-anvil-container="${container}" data-anvil-index="${index}" aria-pressed="${selected}"${upgrade ? '' : ' disabled'}>
      <img src="${getItemIcon(stack.id)}" alt=""><span><strong>${ITEMS[stack.id].name}</strong><small>${location}</small><small>耐久 ${durability} / ${maxDurability} · ${anvilEnchantSummary(stack)}</small></span><b>${selected ? '已选择 · ' : ''}${status}</b>
    </button>`;
  }).join('') || '<p class="help-note">背包、副手和装备槽中没有可附魔的装备。</p>';
  const target = anvilTargetStack(session.target);
  const targetChanged = session.target && target !== session.targetStack;
  const upgrade = target && !targetChanged ? getEnchantBookUpgrade(target, book) : null;
  const cost = upgrade ? 3 + upgrade.level : null;
  const levels = getPlayerLevel(state.survival.xp);
  ui.anvilConfirm.disabled = !upgrade || levels < cost;
  if (!target) ui.anvilPreview.innerHTML = '<strong>请选择一件装备</strong><span>选择后预览附魔结果和所需等级。</span>';
  else if (!upgrade) ui.anvilPreview.innerHTML = `<strong>${ITEMS[target.id].name}无法应用这本书</strong><span>附魔不兼容，或已有同级 / 更高等级。</span>`;
  else {
    const result = { ...target.enchantments, [upgrade.id]: upgrade.level };
    ui.anvilPreview.innerHTML = `<strong>本次选中：${ITEMS[target.id].name} · ${ENCHANTMENTS[upgrade.id].name} ${upgrade.level}</strong><span>当前：${anvilEnchantSummary(target)}</span><span>结果：${anvilEnchantSummary({ enchantments: result })}</span><b class="${levels < cost ? 'missing' : ''}">消耗 ${cost} 级 · 当前 ${levels} 级</b>`;
  }
}

function selectAnvilTarget(container, index) {
  if (state.modal !== 'anvil' || !state.anvil) return;
  const book = state.inventory.slots[state.anvil.bookSlot];
  const target = anvilTargetStack({ container, index });
  if (book?.id !== 'enchanted_book' || !getEnchantBookUpgrade(target, book)) return;
  state.anvil.target = { container, index };
  state.anvil.targetStack = target;
  renderAnvilEnchant();
}

function confirmAnvilEnchant() {
  const session = state.anvil;
  if (state.modal !== 'anvil' || !session) return;
  const book = state.inventory.selected === session.bookSlot ? state.inventory.slots[session.bookSlot] : null;
  const target = anvilTargetStack(session.target);
  const upgrade = book === session.bookStack && book?.id === 'enchanted_book' && target === session.targetStack && target
    ? getEnchantBookUpgrade(target, book)
    : null;
  if (!upgrade) {
    toast('附魔书或目标装备已变化，请重新选择');
    renderAnvilEnchant();
    return;
  }
  const cost = 3 + upgrade.level;
  if (getPlayerLevel(state.survival.xp) < cost) {
    toast(`应用附魔需要 ${cost} 级玩家经验`);
    renderAnvilEnchant();
    return;
  }
  applyEnchantBook(target, book);
  spendPlayerLevels(state.survival, cost);
  state.inventory.consumeSelected();
  state.saveDirty = true;
  toast(`${ITEMS[target.id].name}获得${ENCHANTMENTS[upgrade.id].name} ${upgrade.level}`);
  playSound('pickup');
  refreshHotbar();
  closeModal();
}

function activeTradeState() {
  return state.activeTraderKey ? state.world?.villagerStates.get(state.activeTraderKey) : null;
}

function openTrade(key) {
  if (!state.gameStarted || state.paused || !state.world?.villagerStates.has(key)) return;
  state.activeTraderKey = key;
  state.modal = 'trade';
  state.mining = false;
  ui.trade.classList.remove('hidden');
  if (document.pointerLockElement) document.exitPointerLock();
  renderTrade();
}

function tradeItemMarkup(id, count) {
  return `<div class="trade-item"><img src="${getItemIcon(id)}" alt=""><span>${count}</span></div>`;
}

const WAREHOUSE_COMMISSIONS = [
  { id: 'cobblestone', input: 'cobblestone', inputCount: 12, output: 'emerald', outputCount: 1 },
  { id: 'planks', input: 'planks', inputCount: 16, output: 'iron_ingot', outputCount: 1 },
];

function warehouseFacility() {
  return state.world?.quest?.quests?.[REBUILD_QUEST_ID]?.worldChanges?.facility;
}

function openWarehouseOrderBoard() {
  const facility = warehouseFacility();
  if (!state.gameStarted || state.paused || facility?.type !== 'warehouse' || !facility.repaired) return;
  state.activeTraderKey = null;
  state.activeChestKey = null;
  state.modal = 'warehouse';
  state.mining = false;
  ui.trade.classList.remove('hidden');
  if (document.pointerLockElement) document.exitPointerLock();
  renderWarehouseOrderBoard();
}

function renderWarehouseOrderBoard() {
  const facility = warehouseFacility();
  if (facility?.type !== 'warehouse' || !facility.repaired) return;
  const emeralds = state.inventory.countItem('emerald');
  const order = getWarehouseIronPickaxeOrder(facility);
  const orderStatus = getWarehouseIronPickaxeOrderStatus(state.inventory, facility);
  const canOrder = orderStatus.ok;
  $('#trade-title').textContent = '仓库订单牌';
  $('#trade-level').textContent = '公共设施 · 长期有效';
  $('#trade-profession').textContent = '仓库';
  $('#trade-profession-icon').textContent = '仓';
  $('#trade-profession-icon').style.color = '#d4b86a';
  $('#trade-description').textContent = '在这里交付物资委托、订购铁镐，或打开公共仓库。所有订单与村庄进度共享。';
  document.querySelector('.trade-summary .eyebrow').textContent = '村庄设施';
  document.querySelector('.trade-level-block > span').textContent = '物资委托';
  $('#trade-xp').textContent = `已完成 ${facility.commissionsCompleted || 0} 次`;
  $('#trade-xp-bar').style.width = '100%';
  const tips = document.querySelectorAll('.trade-tip');
  tips[0].querySelector('b').textContent = '订单提示';
  tips[0].querySelector('span').textContent = '完成一次委托后开放铁镐订购；首次 4 颗绿宝石，之后每把 8 颗，可重复补购。';
  tips[1].querySelector('b').textContent = '公共储物';
  tips[1].querySelector('span').textContent = '点击下方按钮打开仓库箱子；箱子内容与订单进度都会随世界保存。';
  $('#village-quest').innerHTML = `<div class="section-label"><span>仓库订单牌</span><small>中央箱子交互</small></div><div class="quest-card"><div class="quest-copy"><strong>物资与装备订单</strong><p>${order ? `本次铁镐需要 ${order.cost} 颗绿宝石，${emeralds >= order.cost ? '绿宝石已齐' : `还差 ${order.cost - emeralds} 颗绿宝石`}。` : '先完成一次物资委托，即可开放铁镐订购。'}</p></div><button data-open-public-warehouse>打开公共仓库</button></div>`;
  const commissionButtons = WAREHOUSE_COMMISSIONS.map((commission) => {
    const owned = state.inventory.countItem(commission.input);
    const available = owned >= commission.inputCount && state.inventory.canAddItem(commission.output, commission.outputCount);
    return `<button data-commission="${commission.id}"${available ? '' : ' disabled'}>${ITEMS[commission.input].name} ×${commission.inputCount} → ${ITEMS[commission.output].name} ×${commission.outputCount}<small>持有 ${owned} / ${commission.inputCount}</small></button>`;
  }).join('');
  const orderButton = order ? `<button data-warehouse-order${canOrder ? '' : ' disabled'}>绿宝石 ×${order.cost} → 铁镐<small>${canOrder ? '可以订购' : orderStatus.label}</small></button>` : '<button disabled>铁镐订购未开放<small>完成一次物资委托后解锁</small></button>';
  ui.tradeOffers.innerHTML = `<div class="warehouse-commissions warehouse-order-board"><span>物资委托</span>${commissionButtons}<span>装备订单</span>${orderButton}</div>`;
  $('#trade-emerald-count').textContent = `绿宝石 ×${emeralds}`;
  ui.tradeInventory.innerHTML = state.inventory.slots.map((stack, index) => slotMarkup(stack, { container: 'inventory', index, number: index < 9 })).join('');
  const cursor = state.inventory.cursor;
  $('#trade-cursor > div').innerHTML = cursor ? `<img src="${getItemIcon(cursor.id)}" alt="" /><span class="slot-count">${cursor.count}</span>` : '';
  $('#trade-cursor > span').textContent = cursor ? ITEMS[cursor.id].name : '手持';
}

function activeTraderVillage() {
  if (!state.activeTraderKey) return null;
  const separator = state.activeTraderKey.indexOf(':');
  const [cellX, cellZ] = state.activeTraderKey.slice(0, separator).split(',').map(Number);
  return state.world?.getVillage(cellX, cellZ) || null;
}

function isVillageQuestVillage(questState, village) {
  const bound = getVillageQuestVillage(questState);
  return Boolean(bound && village && bound.x === village.x && bound.z === village.z);
}

function questReturnLabel(questState) {
  const bound = getVillageQuestVillage(questState);
  return bound ? `请返回任务村庄 X=${bound.x}，Z=${bound.z}（${Math.round(player.position.distanceTo(new THREE.Vector3(bound.x, player.position.y, bound.z)))} 米）` : '请返回接取任务的村庄';
}

function findTowerRuin(village) {
  if (!village) return null;
  const centerX = Math.floor(village.x / (16 * 24));
  const centerZ = Math.floor(village.z / (16 * 24));
  const candidates = [];
  for (let gz = centerZ - 18; gz <= centerZ + 18; gz++) for (let gx = centerX - 18; gx <= centerX + 18; gx++) {
    const site = getRuinSite(state.seedNumber, gx, gz);
    const distance = Math.hypot(site.x - village.x, site.z - village.z);
    if (distance >= 48 && distance <= 2048 && state.world.isRuinSiteValid(site)) candidates.push({ ...site, distance });
  }
  candidates.sort((a, b) => a.distance - b.distance);
  for (const site of candidates) {
    const y = state.world.terrainHeight(site.x, site.z);
    state.world.updateChunks(new THREE.Vector3(site.x + 0.5, y, site.z + 4.5), true);
    if (!state.world.canPlayerFit(site.x + 0.5, y, site.z + 4.5)) continue;
    return { ...site, y };
  }
  return null;
}

function grantTowerSupplies() {
  const choice = state.world.quest.quests[REBUILD_QUEST_ID].choice;
  const supplies = choice === 'blacksmith'
    ? [['iron_sword', 1], ['torch', 8]]
    : [['bread', 3], ['torch', 8]];
  for (const [id, count] of supplies) {
    const leftover = state.inventory.addItem(id, count);
    if (leftover) spillItemStack(id, leftover, player.position.x, player.position.y, player.position.z);
  }
  toast(choice === 'blacksmith' ? '铁匠铺补给：铁剑 ×1、火把 ×8' : '仓库补给：面包 ×3、火把 ×8');
}

function spawnTowerGuard(tower, ruin) {
  const guard = tower.guard;
  const position = guard
    ? new THREE.Vector3(guard.x, guard.y, guard.z)
    : new THREE.Vector3(ruin.x + 0.5, ruin.y, ruin.z + 2.5);
  if (!state.world.canEntityFit(position.x, position.y, position.z, 0.3, 1.74)) return false;
  const entity = monsterManager.spawnAt(position, false);
  if (!entity) return false;
  entity.questEncounter = true;
  entity.health = guard?.health || entity.maxHealth;
  state.towerEncounterEntity = entity;
  state.towerEncounterSpawned = true;
  tower.guard = { x: position.x, y: position.y, z: position.z, health: entity.health };
  return true;
}

function ensureTowerLogSource() {
  const tower = state.world?.quest?.quests?.[TOWER_QUEST_ID];
  if (!tower || !tower.ruin || tower.rewardClaimed || Math.hypot(player.position.x - tower.ruin.x, player.position.z - tower.ruin.z) > 11) return;
  const { x, y, z } = tower.ruin;
  const chest = state.world.getBlock(x, y, z);
  if (!tower.searched && chest === BLOCK.AIR) {
    state.world.setBlock(x, y, z, BLOCK.CHEST);
    state.saveDirty = true;
    return;
  }
  const needsLog = tower.searched && tower.phase === 'return' && state.inventory.countItem('miner_log') === 0;
  const needsFirstLog = !tower.searched && tower.encounterDefeated && chest !== BLOCK.CHEST;
  if ((!needsLog && !needsFirstLog) || chest === BLOCK.CHEST || state.towerRecoveryDropSpawned || itemDrops.some((drop) => drop.id === 'miner_log')) return;
  const offsets = [[0.5, 4.5], [1.5, 4.5], [-0.5, 4.5], [0.5, 5.5]];
  for (const [dx, dz] of offsets) {
    const px = x + dx;
    const pz = z + dz;
    if (!state.world.canPlayerFit(px, y, pz)) continue;
    spawnItemDrop('miner_log', 1, Math.floor(px), y, Math.floor(pz));
    state.towerRecoveryDropSpawned = true;
    state.saveDirty = true;
    toast(tower.searched ? '遗失的矿工日志已在塔入口恢复 · 拾取后返回原村' : '中央箱已被占用，矿工日志落在塔入口 · 请拾取', 'info');
    return;
  }
}

function updateTowerEncounter() {
  const tower = state.world?.quest?.quests?.[TOWER_QUEST_ID];
  if (!tower || !tower.ruin || !['active', 'return'].includes(tower.phase)) return;
  ensureTowerLogSource();
  if (tower.encounterDefeated) return;
  const ruin = tower.ruin;
  if (Math.hypot(player.position.x - ruin.x, player.position.z - ruin.z) > 11) return;
  if (state.towerEncounterEntity && monsterManager.entities.includes(state.towerEncounterEntity) && Math.hypot(state.towerEncounterEntity.position.x - ruin.x, state.towerEncounterEntity.position.z - ruin.z) > 6) {
    const guard = tower.guard || { x: ruin.x + 0.5, y: ruin.y, z: ruin.z + 2.5 };
    state.towerEncounterEntity.position.set(guard.x, guard.y, guard.z);
    state.towerEncounterEntity.group.position.copy(state.towerEncounterEntity.position);
    state.towerEncounterEntity.path = [];
    state.towerEncounterEntity.knockback.set(0, 0, 0);
  }
  if (state.towerEncounterSpawned && (!state.towerEncounterEntity || !monsterManager.entities.includes(state.towerEncounterEntity))) {
    state.towerEncounterSpawned = false;
    state.towerEncounterEntity = null;
  }
  if (!state.towerEncounterSpawned && spawnTowerGuard(tower, ruin)) toast('瞭望塔守卫出现了 · 用现有武器击败它');
}

function searchTowerChest() {
  const tower = state.world?.quest?.quests?.[TOWER_QUEST_ID];
  const target = state.target;
  if (!tower || !tower.ruin || target?.type !== 'block' || target.id !== BLOCK.CHEST) return false;
  if (target.x !== tower.ruin.x || target.y !== tower.ruin.y || target.z !== tower.ruin.z) return false;
  if (tower.phase === 'return' && state.inventory.countItem('miner_log') === 0) {
    const result = collectMinerLog(state.inventory, state.world.quest, state.day, true);
    toast(result.ok ? '已取回遗失的矿工日志 · 返回原村交付' : result.reason, result.ok ? 'info' : 'error');
    if (result.ok) { state.saveDirty = true; refreshHotbar(); refreshHud(); }
    return true;
  }
  if (tower.phase !== 'active' || tower.searched) return false;
  if (!tower.encounterDefeated) {
    toast('瞭望塔守卫挡住了宝箱 · 先击败它', 'error');
    return true;
  }
  const result = collectMinerLog(state.inventory, state.world.quest, state.day);
  toast(result.ok ? '找到矿工日志 · 返回原村交付' : result.reason, result.ok ? 'info' : 'error');
  if (result.ok) {
    state.saveDirty = true;
    refreshHotbar();
    refreshHud();
  }
  return true;
}

function findSupplyLineSite(village) {
  if (!village) return null;
  const directions = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (const distance of [64, 72, 80, 96, 112]) for (const [dx, dz] of directions) {
    const start = { x: village.x + dx * 40, z: village.z + dz * 40 };
    const end = { x: village.x + dx * distance, z: village.z + dz * distance };
    let y = 0;
    for (let step = 40; step <= distance; step++) y = Math.max(y, state.world.terrainHeight(village.x + dx * step, village.z + dz * step));
    y += 1;
    let blocked = false;
    for (let step = 39; step <= distance + 1 && !blocked; step++) for (let side = -1; side <= 1 && !blocked; side++) {
      const x = village.x + dx * step + dz * side;
      const z = village.z + dz * step - dx * side;
      for (let py = y - 1; py <= y + 2; py++) if (state.world.edits.has(`${x},${py},${z}`)) { blocked = true; break; }
    }
    if (blocked) continue;
    state.world.updateChunks(new THREE.Vector3(end.x + 0.5, y, end.z + 0.5), true);
    if (!state.world.canPlayerFit(end.x + 0.5, y, end.z + 0.5)) continue;
    const middle = Math.floor((40 + distance) / 2);
    return {
      start, end, y, direction: { x: dx, z: dz },
      broken: [{ x: village.x + dx * middle, z: village.z + dz * middle }, { x: village.x + dx * (middle + 1), z: village.z + dz * (middle + 1) }],
      chest: { x: end.x + dz, z: end.z - dx },
    };
  }
  return null;
}

function supplyCart() {
  const supply = state.world?.quest?.quests?.[SUPPLY_QUEST_ID];
  return minecartManager.entities.find((entity) => entity.quest && (!supply?.cartId || entity.id === supply.cartId)) || null;
}

function prepareSupplyLine(village, site) {
  if (!village || !site) return null;
  state.world.updateChunks(new THREE.Vector3(site.end.x + 0.5, site.y, site.end.z + 0.5), true);
  const { dx, dz } = site.direction;
  const distance = Math.abs(site.end.x - village.x) + Math.abs(site.end.z - village.z);
  for (let step = 39; step <= distance + 1; step++) for (let side = -1; side <= 1; side++) {
    const x = village.x + dx * step + dz * side;
    const z = village.z + dz * step - dx * side;
    state.world.setBlock(x, site.y - 1, z, BLOCK.STONE_BRICKS);
    for (let py = site.y; py <= site.y + 2; py++) state.world.setBlock(x, py, z, BLOCK.AIR);
  }
  for (let step = 40; step <= distance; step++) {
    const x = village.x + dx * step;
    const z = village.z + dz * step;
    const broken = site.broken.some((cell) => cell.x === x && cell.z === z);
    state.world.setBlock(x, site.y, z, broken ? BLOCK.BROKEN_RAIL : BLOCK.RAIL);
  }
  for (const station of [site.start, site.end]) {
    state.world.setBlock(station.x, site.y, station.z, BLOCK.RAIL);
  }
  state.world.setBlock(site.chest.x, site.y, site.chest.z, BLOCK.CHEST);
  const cart = minecartManager.spawnAt(site.end.x, site.y, site.end.z, {
    quest: true,
    direction: { x: -dx, z: -dz },
    destination: site.start,
  });
  state.world.quest.quests[SUPPLY_QUEST_ID].cartId = cart.id;
  state.saveDirty = true;
  return cart;
}

function ensureSupplyLine() {
  const supply = state.world?.quest?.quests?.[SUPPLY_QUEST_ID];
  if (!supply || supply.phase !== 'active' || !supply.site) return;
  const site = supply.site;
  if (Math.hypot(player.position.x - site.end.x, player.position.z - site.end.z) > 20 && Math.hypot(player.position.x - site.start.x, player.position.z - site.start.z) > 20) return;
  for (const cell of site.broken) {
    if (supply.repaired) {
      if (state.world.getBlock(cell.x, site.y, cell.z) === BLOCK.AIR) state.world.setBlock(cell.x, site.y, cell.z, BLOCK.RAIL);
    } else if (state.world.getBlock(cell.x, site.y, cell.z) === BLOCK.AIR) state.world.setBlock(cell.x, site.y, cell.z, BLOCK.BROKEN_RAIL);
  }
  if (state.world.getBlock(site.chest.x, site.y, site.chest.z) === BLOCK.AIR) state.world.setBlock(site.chest.x, site.y, site.chest.z, BLOCK.CHEST);
  if (!supplyCart()) {
    const cart = minecartManager.spawnAt(site.end.x, site.y, site.end.z, { quest: true, direction: { x: -site.direction.x, z: -site.direction.z }, destination: site.start });
    supply.cartId = cart.id;
    state.saveDirty = true;
  }
}

function interactSupplyLine() {
  const supply = state.world?.quest?.quests?.[SUPPLY_QUEST_ID];
  const target = state.target;
  if (!supply || supply.phase !== 'active' || !supply.site || target?.type !== 'block') return false;
  const site = supply.site;
  if (target.id === BLOCK.BROKEN_RAIL && target.y === site.y && site.broken.some((cell) => cell.x === target.x && cell.z === target.z)) {
    if (supply.repaired) return true;
    const cost = state.world.quest.quests[REBUILD_QUEST_ID].choice === 'blacksmith' ? 1 : 2;
    if (state.inventory.countItem('iron_ingot') < cost) { toast(`维修断轨需要铁锭 ×${cost}`, 'error'); return true; }
    state.inventory.removeItem('iron_ingot', cost);
    state.world.setBlock(target.x, target.y, target.z, BLOCK.RAIL);
    repairSupplySegment(state.world.quest, state.day);
    state.saveDirty = true;
    refreshHotbar();
    toast(supply.repaired ? '断轨已全部修复 · 运输线贯通' : `断轨已修复 ${supply.repairedSegments}/${site.broken.length}`);
    return true;
  }
  if (target.id === BLOCK.CHEST && target.y === site.y && target.x === site.chest.x && target.z === site.chest.z) {
    if (!supply.repaired) { toast('先修复运输线上的断裂铁轨', 'error'); return true; }
    if (!supply.cargoLoaded) {
      const result = loadSupplyCart(state.world.quest, state.day);
      if (!result.ok) { toast(result.reason, 'error'); return true; }
      const cart = supplyCart();
      if (cart) cart.cargo = state.world.quest.quests[REBUILD_QUEST_ID].choice === 'warehouse'
        ? [{ id: 'bread', count: 4 }, { id: 'coal', count: 3 }]
        : [{ id: 'iron_ingot', count: 2 }, { id: 'coal', count: 3 }];
      toast('补给已装车 · 右键任务矿车发回原村');
    } else toast('补给已经装车 · 右键任务矿车发回原村');
    state.saveDirty = true;
    return true;
  }
  return false;
}

function placeMinecart(x, y, z) {
  if (state.world.getBlock(x, y, z) !== BLOCK.RAIL) { toast('矿车只能放在铁轨上', 'error'); return; }
  if (minecartManager.entities.some((entity) => entity.cell.x === x && entity.cell.y === y && entity.cell.z === z)) { toast('这里已经有一辆矿车', 'error'); return; }
  const direction = Math.abs(player.yaw % (Math.PI * 2)) < Math.PI / 4 || Math.abs(player.yaw % (Math.PI * 2)) > Math.PI * 1.75
    ? { x: 0, z: -1 } : { x: 1, z: 0 };
  minecartManager.spawnAt(x, y, z, { playerOwned: true, direction });
  if (state.mode !== 'creative') state.inventory.consumeSelected();
  state.saveDirty = true;
  refreshHotbar();
  playSound('place');
  toast('矿车已放置 · 右键装货/发车，左键回收');
}

function interactMinecart(cart) {
  if (cart.quest) {
    const supply = state.world.quest.quests[SUPPLY_QUEST_ID];
    if (!supply || supply.phase !== 'active') return;
    if (!supply.repaired) { toast('先修复断轨，矿车才能通行', 'error'); return; }
    if (!supply.cargoLoaded) {
      const result = loadSupplyCart(state.world.quest, state.day);
      if (!result.ok) { toast(result.reason, 'error'); return; }
      cart.cargo = state.world.quest.quests[REBUILD_QUEST_ID].choice === 'warehouse'
        ? [{ id: 'bread', count: 4 }, { id: 'coal', count: 3 }]
        : [{ id: 'iron_ingot', count: 2 }, { id: 'coal', count: 3 }];
      toast('补给已装车 · 再次右键发车');
    } else if (cart.moving) toast('矿车正在运回原村');
    else {
      minecartManager.start(cart, { x: -supply.site.direction.x, z: -supply.site.direction.z });
      toast('矿车出发 · 沿铁轨返回原村');
    }
    state.saveDirty = true;
    return;
  }
  const held = state.inventory.heldStack();
  if (held && ITEMS[held.id]?.maxStack > 1 && cart.cargo.length < 16) {
    cart.cargo.push({ id: held.id, count: 1 });
    state.inventory.consumeSelected();
    if (!cart.moving) minecartManager.start(cart);
    toast(`已装载 ${ITEMS[held.id].name}`);
  } else if (cart.cargo.length) {
    for (const stack of cart.cargo) {
      const leftover = state.inventory.addItem(stack.id, stack.count);
      if (leftover) spillItemStack(stack.id, leftover, player.position.x, player.position.y, player.position.z);
    }
    cart.cargo = [];
    cart.moving = false;
    cart.autoRun = false;
    toast('矿车已卸货');
  } else {
    cart.moving = !cart.moving;
    cart.autoRun = cart.moving;
    toast(cart.moving ? '矿车开始运行' : '矿车已停车');
  }
  state.saveDirty = true;
  refreshHotbar();
}

function recoverMinecart(cart) {
  if (!cart || !cart.playerOwned) { toast('任务矿车不能回收', 'error'); return; }
  if (cart.cargo.length) { toast('请先右键卸下矿车货物', 'error'); return; }
  if (!state.inventory.canAddItem('minecart', 1)) { toast('背包已满，无法回收矿车', 'error'); return; }
  minecartManager.removeEntity(cart);
  state.inventory.addItem('minecart', 1);
  state.saveDirty = true;
  refreshHotbar();
  toast('矿车已回收');
}

function onMinecartArrive(cart) {
  if (!cart.quest) return;
  const result = finishSupplyDelivery(state.world.quest, state.day);
  if (result.ok) {
    state.saveDirty = true;
    toast('补给已运回原村 · 向原村民交付并领取奖励');
    refreshHud();
  }
}

function renderVillageQuest() {
  const questState = state.world?.quest;
  const traderVillage = activeTraderVillage();
  const active = getActiveQuest(questState);
  const belongsToVillage = isVillageQuestVillage(questState, traderVillage);
  if (!questState || !active) {
    const facility = questState?.quests?.[REBUILD_QUEST_ID]?.worldChanges?.facility;
    if (facility && !belongsToVillage) {
      $('#village-quest').innerHTML = '<div class="section-label"><span>村庄委托</span><small>外村</small></div><div class="quest-card"><div class="quest-copy"><strong>这里可以交易，但不能交付原村委托</strong><p>外村不能领取原村物资奖励或修改远处建筑。' + questReturnLabel(questState) + '。</p></div><button disabled>返回任务村庄</button></div>';
      return;
    }
    const warehouseOrder = facility?.type === 'warehouse' ? getWarehouseIronPickaxeOrder(facility) : null;
    const canOrder = facility?.type === 'warehouse' && getWarehouseIronPickaxeOrderStatus(state.inventory, facility).ok;
    const commissions = facility?.type === 'warehouse' ? `<div class="warehouse-commissions"><span>物资委托</span>${WAREHOUSE_COMMISSIONS.map((commission) => `<button data-commission="${commission.id}">${ITEMS[commission.input].name} ×${commission.inputCount} → ${ITEMS[commission.output].name} ×${commission.outputCount}</button>`).join('')}${warehouseOrder ? `<button data-warehouse-order${canOrder ? '' : ' disabled'}>绿宝石 ×${warehouseOrder.cost} → 铁镐</button>` : ''}</div>` : '';
    const warehouseRoute = facility?.type === 'warehouse'
      ? `<p class="warehouse-route">${warehouseOrder ? `右键仓库中央箱子打开订单牌，本次 ${warehouseOrder.cost} 颗绿宝石，之后每把 8 颗绿宝石。` : '右键仓库中央箱子打开订单牌；完成一次物资委托后开放铁镐订购。'}</p>`
      : '';
    const blacksmithHeld = state.inventory.heldItem();
    const blacksmithMax = blacksmithHeld ? ITEMS[blacksmithHeld.id]?.durability || 0 : 0;
    const blacksmithDamaged = blacksmithMax > 0 && (blacksmithHeld.durability ?? blacksmithMax) < blacksmithMax;
    const canRepair = blacksmithDamaged && state.inventory.countItem('iron_ingot') >= 1 && state.inventory.countItem('cobblestone') >= 2;
    const towerComplete = questState?.quests?.[TOWER_QUEST_ID]?.phase === 'completed';
    const supplyComplete = questState?.quests?.[SUPPLY_QUEST_ID]?.phase === 'completed';
    $('#village-quest').innerHTML = facility ? `
      <div class="section-label"><span>${supplyComplete ? '第三章 · 矿脉与补给线' : towerComplete ? '第二章 · 失联瞭望塔' : '第一章 · 村庄复兴'}</span><small>已完成</small></div>
      <div class="quest-card"><div class="quest-copy"><strong>${supplyComplete ? '补给线已经恢复' : towerComplete ? '瞭望塔事件已经解决' : facility.type === 'blacksmith' ? '铁匠铺' : '仓库'}</strong><p>${supplyComplete ? '旧矿脉补给已运回，铁轨与矿车仍可用于玩家自建线路。' : towerComplete ? '矿工日志已交付，村庄与外界恢复联系。可继续自由探索和建设。' : facility.type === 'blacksmith' ? '铁匠铺已经恢复运转。' : '仓库已经恢复运转。'}</p>${warehouseRoute}</div>${facility.type === 'blacksmith' ? `<button data-quest="repair-held"${canRepair ? '' : ' disabled'}>修理手持装备<small>铁锭 ×1 + 圆石 ×2</small></button>` : '<button disabled>章节完成</button>'}</div>${commissions}` : '';
    return;
  }
  if (active.entry.phase !== 'available' && !belongsToVillage) {
    $('#village-quest').innerHTML = `
      <div class="section-label"><span>${active.definition.chapter} · ${active.definition.title}</span><small>外村</small></div>
      <div class="quest-card"><div class="quest-copy"><strong>任务属于另一座村庄</strong><p>这里仍可交易，但不能交付、扣除材料或改变远处建筑。${questReturnLabel(questState)}。</p></div><button disabled>返回任务村庄</button></div>`;
    return;
  }
  const { entry, definition } = active;
  const status = getVillageQuestStatus(state.inventory, questState, [...state.furnaces.values()]);
  const requirements = status.requirements.map(({ id, count, owned }) => `<span class="${owned >= count ? 'met' : ''}"><img src="${getItemIcon(id)}" alt="">${ITEMS[id].name} <b>${owned} / ${count}</b></span>`).join('');
  let copy = definition.summary;
  let action = '<button data-quest="accept">接受委托</button>';
  if (entry.id === SUPPLY_QUEST_ID) {
    if (entry.phase === 'available') {
      copy = '矿工日志提到了村庄外的旧矿脉。修复断轨，把补给装车运回原村；铁匠铺偏维修，仓库偏装卸。';
      action = '<button data-quest="accept-supply">接受「矿脉与补给线」</button>';
    } else if (entry.phase === 'active') {
      copy = !entry.repaired ? '携带铁锭前往旧矿脉，右键断裂铁轨。铁匠铺路线每段需 1 铁锭，仓库路线每段需 2 铁锭。'
        : !entry.cargoLoaded ? '断轨已修复。右键旧矿脉的补给箱或任务矿车装载。'
          : '补给已装车。右键任务矿车发回原村，抵达后回来交付。';
      action = `<button data-quest="track">${questState.trackedId === SUPPLY_QUEST_ID ? '正在追踪' : '追踪任务'}</button>`;
    } else if (entry.phase === 'return') {
      copy = '矿车已经把补给运回原村。交付后获得章节奖励，铁轨和矿车仍归玩家使用。';
      action = '<button data-quest="complete-supply">交付补给并领取奖励</button>';
    }
  } else if (entry.id === TOWER_QUEST_ID) {
    if (entry.phase === 'available') {
      copy = '村长请你前往荒废瞭望塔，寻找失踪矿工留下的日志。铁匠铺与仓库会提供不同的出发补给。';
      action = '<button data-quest="accept-tower">接受「失联瞭望塔」</button>';
    } else if (entry.phase === 'active') {
      copy = entry.encounterDefeated ? '守卫已击败。前往瞭望塔中央宝箱，右键搜寻矿工日志。' : '沿 HUD 方向前往瞭望塔。入口附近有守卫，击败它后才能安全搜寻中央宝箱。';
      action = `<button data-quest="track">${questState.trackedId === TOWER_QUEST_ID ? '正在追踪' : '追踪任务'}</button>`;
    } else if (entry.phase === 'return') {
      copy = '矿工日志已经找到。返回这座村庄，向原村民交付日志并领取一次性奖励。';
      action = `<button data-quest="complete-tower"${status.ok ? '' : ' disabled'}>${status.label}</button>${state.towerDeliveryError ? `<small class="quest-action-error">${state.towerDeliveryError}</small>` : ''}`;
    }
  } else if (entry.id === VILLAGE_QUEST.id && entry.phase === 'active') {
    copy = status.ok ? '材料齐了！交付后村民会打通矿道。请先制作石镐，木镐无法采下铁矿。' : '矿道入口已标记。凑齐材料后回来交付；下矿前请准备一把石镐。';
    action = `<button data-quest="complete"${status.ok ? '' : ' disabled'}>${status.label}</button>`;
  } else if (entry.id === VILLAGE_QUEST.id && entry.phase === 'mining') {
    copy = '矿道已经打通。沿 HUD 方向进入矿洞，用石镐采下后墙的铁矿。';
    const existingIron = state.inventory.countItem('iron_ingot') > 0;
    action = `<button disabled>采集中</button>${existingIron ? '<button data-quest="use-existing-iron">使用已有铁锭</button>' : ''}`;
  } else if (entry.id === VILLAGE_QUEST.id && entry.phase === 'smelting') {
    copy = '已获得铁矿。把铁矿和煤炭或木炭放入熔炉，炼出第一块铁锭。';
    const existingIron = state.inventory.countItem('iron_ingot') > 0;
    action = `<button disabled>熔炼中</button>${existingIron ? '<button data-quest="use-existing-iron">使用已有铁锭</button>' : ''}`;
  } else if (entry.id === REBUILD_QUEST_ID && entry.phase === 'choice') {
    copy = '第一块铁锭已经炼成！选择一项重建。另一项会留到下一章，选择后不能更改。';
    action = `<button data-quest="choose-blacksmith">重建铁匠铺</button><button data-quest="choose-warehouse">重建仓库</button>`;
  } else if (entry.id === REBUILD_QUEST_ID && entry.phase === 'active') {
    const option = REBUILD_OPTIONS[entry.choice];
    copy = `${option.description} 施工范围已用绿框标出；如果框内有你的建筑，请先移走再交付。`;
    action = `<button data-quest="complete"${status.ok ? '' : ' disabled'}>${status.label}</button>`;
  }
  $('#village-quest').innerHTML = `
    <div class="section-label"><span>${definition.chapter} · ${definition.title}</span><small>${entry.phase === 'completed' ? '已完成' : '进行中'}</small></div>
    <div class="quest-card">
      <div class="quest-copy"><strong>${entry.id === VILLAGE_QUEST.id ? '修好矿道并炼出第一块铁' : [TOWER_QUEST_ID, SUPPLY_QUEST_ID].includes(entry.id) ? definition.title : optionTitle(entry)}</strong><p>${copy}</p>
        <div class="quest-requirements">${requirements}</div>
      </div>
      <div class="quest-actions">${action}</div>
    </div>`;
}

function optionTitle(entry) {
  return entry.id === REBUILD_QUEST_ID && entry.choice ? REBUILD_OPTIONS[entry.choice].name : '选择村庄重建方向';
}

function repairHeldEquipment() {
  const held = state.inventory.heldStack();
  const max = held ? ITEMS[held.id]?.durability || 0 : 0;
  if (!held || !max) return { ok: false, reason: '手持装备无需修理' };
  if ((held.durability ?? max) >= max) return { ok: false, reason: '手持装备无需修理' };
  if (state.inventory.countItem('iron_ingot') < 1 || state.inventory.countItem('cobblestone') < 2) {
    return { ok: false, reason: '修理需要铁锭 ×1、圆石 ×2' };
  }
  held.durability = max;
  state.inventory.removeItem('iron_ingot', 1);
  state.inventory.removeItem('cobblestone', 2);
  return { ok: true };
}

function executeVillageQuest(action) {
  const questState = state.world?.quest;
  const village = activeTraderVillage();
  const questVillage = getVillageQuestVillage(questState);
  if (!questState || !village || (action === 'accept' ? !village : !questVillage)) return;
  if (action === 'repair-held') {
    const facility = questState.quests[REBUILD_QUEST_ID]?.worldChanges?.facility;
    if (facility?.type !== 'blacksmith' || !facility.repaired || !isVillageQuestVillage(questState, village)) {
      toast('只有任务村庄的铁匠铺能提供修理', 'error');
      return;
    }
    const result = repairHeldEquipment();
    if (!result.ok) { toast(result.reason, 'error'); return; }
    toast('装备已修好 · 耐久与附魔均已保留');
  } else if (action === 'accept') {
    if (getActiveQuest(questState)?.entry.phase !== 'available') return;
    const mine = state.world.prepareVillageMine(village);
    if (mine?.conflict) { toast('施工区有你的方块，已保留原建筑；请移走冲突方块后重试', 'error'); return; }
    if (!mine || !acceptVillageQuest(questState, village, state.day).ok) return;
    toast(`已接取“${VILLAGE_QUEST.title}”，入口已标记在村庄东侧`);
  } else {
    if (!isVillageQuestVillage(questState, village)) {
      toast(questReturnLabel(questState), 'error');
      return;
    }
    if (action === 'accept-supply') {
      const supply = questState.quests[SUPPLY_QUEST_ID];
      if (supply.phase !== 'available') return;
      const site = findSupplyLineSite(questVillage);
      if (!site) { toast('没有找到可通行的旧矿脉线路，请稍后再试', 'error'); return; }
      const result = acceptSupplyQuest(questState, village, site, state.day);
      if (!result.ok) { toast(result.reason, 'error'); return; }
      prepareSupplyLine(questVillage, site);
      toast('已接取「矿脉与补给线」· 旧矿脉线路已标记');
    } else if (action === 'track') {
      const active = getActiveQuest(questState);
      if (!active || !setTrackedQuest(questState, active.entry.id)) return;
      toast(`已追踪「${active.definition.title}」`);
    } else if (action === 'complete-supply') {
      const result = completeSupplyQuest(state.inventory, questState, state.day);
      if (!result.ok) { toast(result.reason, 'error'); return; }
      toast('第三章完成 · 补给线已恢复，铁轨与矿车可继续使用');
    } else if (action === 'accept-tower') {
      const tower = questState.quests[TOWER_QUEST_ID];
      if (tower.phase !== 'available') return;
      const ruin = findTowerRuin(questVillage);
      if (!ruin) { toast('附近没有可通行的瞭望塔遗迹，请稍后再试', 'error'); return; }
      const result = acceptTowerQuest(questState, village, ruin, state.day);
      if (!result.ok) { toast(result.reason, 'error'); return; }
      state.towerDeliveryError = '';
      grantTowerSupplies();
      toast('已接取「失联瞭望塔」· 出发补给已放入背包');
    } else if (action === 'complete-tower') {
      const result = completeTowerQuest(state.inventory, questState, state.day);
      if (!result.ok) {
        state.towerDeliveryError = result.reason;
        toast(result.reason, 'error');
        renderTrade();
        return;
      }
      state.towerDeliveryError = '';
      toast('第二章完成 · 获得绿宝石 ×5、铁锭 ×2');
    } else if (action === 'choose-blacksmith' || action === 'choose-warehouse') {
      const choice = action === 'choose-blacksmith' ? 'blacksmith' : 'warehouse';
      const result = chooseVillageRebuild(questState, choice, state.day);
      if (!result.ok) { toast(result.reason, 'error'); return; }
      const facility = state.world.prepareVillageFacility(questVillage, choice);
      if (!facility) { toast('没有找到合适的施工位置', 'error'); return; }
      toast(`已选择“${REBUILD_OPTIONS[choice].name}”，绿框标出了施工范围`);
    } else if (action === 'complete') {
      const active = getActiveQuest(questState);
      const status = getVillageQuestStatus(state.inventory, questState, [...state.furnaces.values()]);
      if (!status.ok) { toast(status.reason, 'error'); return; }
      if (active.entry.id === VILLAGE_QUEST.id) {
        const mine = state.world.repairVillageMine(questVillage);
        if (mine?.conflict) { toast('矿道施工区有你的方块，红框已标出冲突位置；材料未扣除，请移走后重试', 'error'); return; }
        if (mine?.routeBlocked) { toast('矿道通道未能满足玩家通行尺寸，材料未扣除', 'error'); return; }
        if (!mine || !completeVillageQuest(state.inventory, questState, state.day).ok) { toast('委托交付失败', 'error'); return; }
        toast('矿道已修复！请带石镐沿 HUD 方向下矿');
      } else {
        const facility = state.world.repairVillageFacility(questVillage);
        if (facility?.conflict) { toast('施工区有你的建筑，红框已标出冲突位置；材料未扣除，请移走后重试', 'error'); return; }
        if (facility?.routeBlocked) { toast('施工位置无法保证出入通畅，材料未扣除', 'error'); return; }
        if (!facility || !completeVillageQuest(state.inventory, questState, state.day).ok) { toast('重建失败', 'error'); return; }
        toast(`${REBUILD_OPTIONS[facility.type].name}已完成，村庄恢复了新的能力`);
      }
    } else if (action === 'use-existing-iron') {
      const result = useExistingIronIngot(state.inventory, questState, state.day);
      if (!result.ok) { toast(result.reason, 'error'); return; }
      toast('已使用背包中的铁锭，回村庄选择重建方向');
    } else return;
  }
  state.saveDirty = true;
  playSound('pickup');
  renderTrade();
  refreshHotbar();
  refreshHud();
}

function notifyVillageQuestEvent(event) {
  const questState = state.world?.quest;
  if (!questState || !advanceVillageQuest(questState, state.day, event)) return;
  if (event === 'iron_ore_picked_up') questState.quests[VILLAGE_QUEST.id].worldChanges.mine.oreRecovered = true;
  state.saveDirty = true;
  toast(event === 'iron_ore_picked_up' ? '已拾取铁矿：把铁矿和燃料放入熔炉' : '第一块铁锭已炼成！回村庄选择重建方向');
  if (state.modal === 'trade') renderTrade();
  refreshHud();
}

function renderTrade() {
  const tradeState = activeTradeState();
  if (!tradeState) return;
  const profession = VILLAGER_PROFESSIONS[tradeState.profession];
  const offers = getVillagerOffers(tradeState);
  $('#trade-title').textContent = `与${profession.name}交易`;
  $('#trade-level').textContent = `${TRADE_LEVEL_NAMES[tradeState.level - 1]} · 等级 ${tradeState.level}`;
  $('#trade-profession').textContent = profession.name;
  $('#trade-profession-icon').textContent = profession.name.slice(0, 1);
  $('#trade-profession-icon').style.color = profession.color;
  $('#trade-description').textContent = profession.description;
  document.querySelector('.trade-summary .eyebrow').textContent = '村民职业';
  document.querySelector('.trade-level-block > span').textContent = '交易经验';
  const tradeTips = document.querySelectorAll('.trade-tip');
  tradeTips[0].querySelector('b').textContent = '交易提示';
  tradeTips[0].querySelector('span').textContent = '与村民交易会增加经验并解锁高级报价。每天早晨库存自动补满。';
  tradeTips[1].querySelector('b').textContent = '获取绿宝石';
  tradeTips[1].querySelector('span').textContent = '向村民出售小麦、煤炭、圆石或沙子，也可以开采深层绿宝石矿石。';
  renderVillageQuest();
  const nextXp = TRADE_LEVEL_XP[tradeState.level] ?? tradeState.xp;
  const previousXp = TRADE_LEVEL_XP[tradeState.level - 1];
  $('#trade-xp').textContent = tradeState.level >= 5 ? `${tradeState.xp} · 已满级` : `${tradeState.xp} / ${nextXp}`;
  $('#trade-xp-bar').style.width = `${tradeState.level >= 5 ? 100 : clamp((tradeState.xp - previousXp) / (nextXp - previousXp) * 100, 0, 100)}%`;
  $('#trade-emerald-count').textContent = `绿宝石 ×${state.inventory.countItem('emerald')}`;
  ui.tradeOffers.innerHTML = offers.map((offer, index) => {
    const status = getTradeStatus(state.inventory, tradeState, index, state.day);
    const locked = tradeState.level < offer.level;
    const available = status.ok;
    const direction = offer.output.id === 'emerald' ? '出售' : '购买';
    const enchantLabel = Object.entries(offer.output.enchantments || {}).map(([id, level]) => `${ENCHANTMENTS[id]?.name || id} ${level}`).join(' · ');
    return `<button class="trade-offer${locked ? ' locked' : ''}${!available && !locked ? ' unavailable' : ''}" data-trade="${index}" aria-disabled="${!available}">
      ${tradeItemMarkup(offer.input.id, offer.input.count)}
      <span class="trade-arrow">→</span>
      ${tradeItemMarkup(offer.output.id, offer.output.count)}
      <span class="trade-offer-copy"><strong>${direction} ${ITEMS[offer.output.id].name}${enchantLabel ? ` · ${enchantLabel}` : ''}</strong><small>库存 ${tradeState.stock[index]} / ${offer.stock} · ${offer.level} 级报价</small></span>
      <span class="trade-status">${status.label}</span>
    </button>`;
  }).join('');
  ui.tradeInventory.innerHTML = state.inventory.slots.map((stack, index) => slotMarkup(stack, { container: 'inventory', index, number: index < 9 })).join('');
  const cursor = state.inventory.cursor;
  $('#trade-cursor > div').innerHTML = cursor ? `<img src="${getItemIcon(cursor.id)}" alt="" /><span class="slot-count">${cursor.count}</span>` : '';
  $('#trade-cursor > span').textContent = cursor ? ITEMS[cursor.id].name : '手持';
}

function executeTrade(index) {
  const tradeState = activeTradeState();
  if (!tradeState) return;
  const previousLevel = tradeState.level;
  const result = executeVillagerTrade(state.inventory, tradeState, index, state.day);
  if (!result.ok) {
    toast(result.reason, 'error');
    playSound('error');
    return;
  }
  state.saveDirty = true;
  playSound('pickup');
  if (tradeState.level > previousLevel) toast(`村民升至${TRADE_LEVEL_NAMES[tradeState.level - 1]}，解锁新报价`);
  else toast('交易成功');
  renderTrade();
  refreshHotbar();
}

function executeWarehouseCommission(id) {
  const commission = WAREHOUSE_COMMISSIONS.find((entry) => entry.id === id);
  const facility = state.world?.quest?.quests?.[REBUILD_QUEST_ID]?.worldChanges?.facility;
  if (!commission || facility?.type !== 'warehouse' || !facility.repaired
    || !state.inventory.exchangeItems(commission.input, commission.inputCount, commission.output, commission.outputCount)) {
    toast('材料不足或背包空间不足', 'error');
    return;
  }
  facility.commissionsCompleted = (facility.commissionsCompleted || 0) + 1;
  if (facility.commissionsCompleted === 1) addQuestLog(state.world.quest, '仓库物资委托已完成。仓库已开放铁镐订购，可花 4 颗绿宝石购买，之后每把 8 颗绿宝石。', state.day);
  state.saveDirty = true;
  playSound('pickup');
  toast(facility.commissionsCompleted === 1 ? '委托完成：仓库已开放铁镐订购' : '物资委托完成');
  if (state.modal === 'warehouse') renderWarehouseOrderBoard();
  else renderTrade();
  refreshHotbar();
}

function executeWarehouseOrder() {
  const facility = state.world?.quest?.quests?.[REBUILD_QUEST_ID]?.worldChanges?.facility;
  if (!facility) return;
  const result = executeWarehouseIronPickaxeOrder(state.inventory, facility);
  if (!result.ok) {
    toast(result.reason, 'error');
    playSound('error');
    return;
  }
  state.saveDirty = true;
  playSound('pickup');
  toast(result.cost === 4 ? '仓库已交付铁镐，之后补购价格为 8 颗绿宝石' : '仓库已交付一把铁镐');
  if (state.modal === 'warehouse') renderWarehouseOrderBoard();
  else renderTrade();
  refreshHotbar();
}

function handleTradeClick(event) {
  const publicWarehouse = event.target.closest('[data-open-public-warehouse]');
  if (publicWarehouse) {
    const facility = warehouseFacility();
    if (facility?.type === 'warehouse') openChest(facility.x, facility.y, facility.z, true);
    return;
  }
  const questAction = event.target.closest('[data-quest]');
  if (questAction && !questAction.disabled) {
    executeVillageQuest(questAction.dataset.quest);
    return;
  }
  const commission = event.target.closest('[data-commission]');
  if (commission) {
    executeWarehouseCommission(commission.dataset.commission);
    return;
  }
  const warehouseOrder = event.target.closest('[data-warehouse-order]');
  if (warehouseOrder && !warehouseOrder.disabled) {
    executeWarehouseOrder();
    return;
  }
  const offer = event.target.closest('[data-trade]');
  if (offer) {
    executeTrade(Number(offer.dataset.trade));
    return;
  }
  const slot = event.target.closest('[data-container="inventory"]');
  if (!slot) return;
  transferSlot(state.inventory.slots, Number(slot.dataset.index), event.button === 2);
  if (state.modal === 'warehouse') renderWarehouseOrderBoard();
  else renderTrade();
  refreshHotbar();
}

function closeModal() {
  if (!state.modal || state.survival.dead) return;
  if (state.modal === 'anvil') {
    state.modal = null;
    state.anvil = null;
    ui.anvil.classList.add('hidden');
    setPointerLockFailed(state.pointerLockFailed);
    requestPointerLock();
    return;
  }
  if (state.modal === 'enchant') {
    state.modal = null;
    ui.enchant.classList.add('hidden');
    setPointerLockFailed(state.pointerLockFailed);
    requestPointerLock();
    return;
  }
  if (state.modal === 'map') {
    state.modal = null;
    ui.map.classList.add('hidden');
    setPointerLockFailed(state.pointerLockFailed);
    requestPointerLock();
    return;
  }
  if (state.modal === 'quest-log') {
    state.modal = null;
    $('#quest-log-screen').classList.add('hidden');
    setPointerLockFailed(state.pointerLockFailed);
    requestPointerLock();
    return;
  }
  if (state.modal === 'temporary-exit') {
    state.modal = null;
    ui.temporaryExit.classList.add('hidden');
    ui.pause.classList.remove('hidden');
    return;
  }
  if (state.modal === 'save-conflict') return closeSaveConflict();
  if (state.modal === 'save-failure') return closeSaveFailure();
  if (state.modal === 'character') return closeCharacterSelect();
  if (state.modal === 'inventory') returnCraftItems();
  else returnCursorItem();
  state.modal = null;
  state.activeFurnace = null;
  state.activeFurnaceKey = null;
  state.activeChestKey = null;
  state.activeHopperKey = null;
  state.activeTraderKey = null;
  ui.inventory.classList.add('hidden');
  ui.trade.classList.add('hidden');
  refreshHotbar();
  setPointerLockFailed(state.pointerLockFailed);
  requestPointerLock();
}

function slotMarkup(stack, { container = '', index = 0, number = false, label = '', selected = false } = {}) {
  const item = stack ? ITEMS[stack.id] : null;
  const classes = `slot ${stack ? '' : 'empty'}${selected ? ' selected' : ''}`;
  const enchantText = Object.entries(stack?.enchantments || {}).map(([id, level]) => `${ENCHANTMENTS[id]?.name || id} ${level}`).join(' · ');
  const attributes = `data-container="${container}" data-index="${index}" data-label="${label}"${item ? ` data-tooltip="${item.name}${enchantText ? ` · ${enchantText}` : ''}"` : ''}`;
  const draggable = item && !container.endsWith('output') ? 'true' : 'false';
  let content = '';
  if (item) {
    content += `<img src="${getItemIcon(item.id)}" alt="" draggable="false" />`;
    if (stack.count > 1) content += `<span class="slot-count">${stack.count}</span>`;
    if (['tool', 'armor'].includes(item.type) && stack.durability !== null) {
      const ratio = clamp(stack.durability / item.durability, 0, 1);
      content += `<span class="durability-track"><span style="width:${ratio * 100}%;background:${ratio < 0.25 ? '#e3816f' : '#d4e68b'}"></span></span>`;
    }
  }
  if (number) content += `<span class="slot-number">${index + 1}</span>`;
  let placement = '';
  if (container === 'inventory') placement = `style="grid-column:${index % 9 + 1};grid-row:${Math.floor(index / 9) + 1}"`;
  if (container === 'craft') placement = `style="grid-column:${index % state.craftSize + 1};grid-row:${Math.floor(index / state.craftSize) + 1}"`;
  return `<button class="${classes}" ${attributes} draggable="${draggable}" ${placement} aria-label="${label || item?.name || '空槽位'}">${content}</button>`;
}

function updateOffhandView() {
  const stack = state.inventory.offhand;
  const shieldEquipped = stack?.id === 'shield' || state.inventory.heldItem()?.id === 'shield';
  offhandView.visible = Boolean(stack && stack.id !== 'shield') && state.gameStarted && !state.paused && !state.modal;
  shieldView.visible = shieldEquipped && state.gameStarted && !state.paused && !state.modal;
  if (!stack || stack.id === 'shield') return;
  if (!offhandTextureCache.has(stack.id)) {
    const texture = new THREE.TextureLoader().load(getItemIcon(stack.id));
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.magFilter = THREE.NearestFilter;
    texture.minFilter = THREE.NearestFilter;
    offhandTextureCache.set(stack.id, texture);
  }
  offhandView.material.map = offhandTextureCache.get(stack.id);
  offhandView.material.needsUpdate = true;
}

function refreshHotbar() {
  ui.hotbar.innerHTML = Array.from({ length: 9 }, (_, index) => slotMarkup(state.inventory.slots[index], {
    container: 'hotbar',
    index,
    number: true,
    selected: index === state.inventory.selected,
  })).join('');
  const held = state.inventory.heldItem();
  $('#held-item-name').textContent = held?.name || '空手';
  const offhand = state.inventory.offhand;
  $('#offhand-hud').classList.toggle('hidden', !offhand);
  $('#offhand-hud > div').innerHTML = offhand ? `<img src="${getItemIcon(offhand.id)}" alt="" /><span class="slot-count">${offhand.count}</span>` : '';
  updateOffhandView();
}

function isRecipeUnlocked(recipe) {
  if (!recipe?.unlock) return true;
  const facility = state.world?.quest?.quests?.[REBUILD_QUEST_ID]?.worldChanges?.facility;
  return facility?.type === recipe.unlock && facility.repaired;
}

function currentCraftResult() {
  const recipe = matchRecipe(state.craftSlots.slice(0, state.craftSize * state.craftSize), state.craftSize);
  return recipe && isRecipeUnlocked(recipe) ? recipe.result : null;
}

function renderInventory() {
  const furnaceMode = state.modal === 'furnace';
  const chestMode = state.modal === 'chest';
  const hopperMode = state.modal === 'hopper';
  $('#inventory-title').textContent = furnaceMode ? '熔炉' : chestMode ? (state.activeChestKey === 'public:warehouse' ? '村庄公共仓库' : '箱子') : hopperMode ? '漏斗' : state.craftSize === 3 ? '工作台' : '背包';
  $('#craft-context').textContent = furnaceMode ? '烧炼 · 燃料 · 产物' : chestMode ? '27 格储物 · 与世界一同保存' : hopperMode ? '5 格缓冲 · 每次传输一件' : `${state.craftSize === 3 ? '工作台' : '便携合成'} · ${state.craftSize} × ${state.craftSize}`;
  $('#crafting-section').classList.toggle('hidden', furnaceMode || chestMode || hopperMode);
  $('#furnace-section').classList.toggle('hidden', !furnaceMode);
  $('#chest-section').classList.toggle('hidden', !chestMode);
  $('#hopper-section').classList.toggle('hidden', !hopperMode);
  ui.craftGrid.style.gridTemplateColumns = `repeat(${state.craftSize}, 50px)`;
  ui.craftGrid.innerHTML = Array.from({ length: state.craftSize * state.craftSize }, (_, index) => slotMarkup(state.craftSlots[index], { container: 'craft', index })).join('');
  const output = currentCraftResult();
  ui.craftOutput.innerHTML = slotMarkup(output ? { id: output.id, count: output.count, durability: ITEMS[output.id].durability || null } : null, { container: 'craft-output', label: output ? `合成 ${ITEMS[output.id].name}` : '合成产物' });
  if (chestMode) {
    const chest = state.chests.get(state.activeChestKey) || Array(27).fill(null);
    $('#chest-grid').innerHTML = chest.map((stack, index) => slotMarkup(stack, { container: 'chest', index })).join('');
  }
  if (hopperMode) renderHopper();
  ui.inventoryGrid.innerHTML = state.inventory.slots.map((stack, index) => slotMarkup(stack, { container: 'inventory', index, number: index < 9 })).join('');
  ui.armorGrid.innerHTML = state.inventory.armor.map((stack, index) => slotMarkup(stack, { container: 'armor', index, label: ['头盔', '胸甲', '护腿', '靴子'][index] })).join('');
  $('#offhand-slot').innerHTML = slotMarkup(state.inventory.offhand, { container: 'offhand', label: '副手' });
  const cursor = state.inventory.cursor;
  $('#cursor-item > div').innerHTML = cursor ? `<img src="${getItemIcon(cursor.id)}" alt="" /><span class="slot-count">${cursor.count}</span>` : '';
  $('#cursor-item > span').textContent = cursor ? ITEMS[cursor.id].name : '手持';
  const selectedStack = state.inventory.slots[state.inventory.selected];
  const selectedFood = selectedStack && ITEMS[selectedStack.id]?.type === 'food' ? ITEMS[selectedStack.id] : null;
  $('#eat-food-btn').disabled = !selectedFood || state.survival.dead || state.survival.hunger >= MAX_HUNGER || state.survival.eatCooldown > 0;
  $('#eat-food-btn').textContent = selectedFood ? `食用${selectedFood.name}` : '食用选中食物';
  const selected = RECIPES.find((recipe) => recipe.id === state.selectedRecipe) || RECIPES[0];
  $('#selected-recipe-name').textContent = selected.name;
  $('#fill-recipe-btn').textContent = state.mode === 'creative' ? '获取材料' : '自动填入配方';
  if (furnaceMode) renderFurnace();
  else renderRecipeBook();
}

function renderHopper() {
  const hopper = state.hoppers.get(state.activeHopperKey);
  if (!hopper) return;
  ui.hopperGrid.innerHTML = hopper.slots.map((stack, index) => slotMarkup(stack, { container: 'hopper', index, label: `漏斗 ${index + 1}` })).join('');
  const directions = ['北', '东', '南', '西'];
  ui.hopperOutputBtn.textContent = hopper.output === 'horizontal'
    ? `出口：水平 · ${directions[hopper.facing]}（点击切换直下）`
    : '出口：直下（点击切换水平）';
}

function renderFurnace() {
  const furnace = state.activeFurnace;
  if (!furnace) return;
  $('#furnace-input').innerHTML = slotMarkup(furnace.slots[0], { container: 'furnace', index: 0, label: '熔炉原料' });
  $('#furnace-fuel').innerHTML = slotMarkup(furnace.slots[1], { container: 'furnace', index: 1, label: '熔炉燃料' });
  $('#furnace-output').innerHTML = slotMarkup(furnace.slots[2], { container: 'furnace-output', index: 2, label: '熔炉产物' });
  ui.recipeBook.innerHTML = `
    <div class="section-label"><span>烧炼手册</span><small>熔炉会自动消耗燃料</small></div>
    <div class="recipe-list">
      ${Object.entries(SMELTING).map(([input, recipe]) => `
        <div class="recipe-card">
          <img src="${getItemIcon(input)}" alt="" />
          <div><strong>${ITEMS[input].name} → ${ITEMS[recipe.result].name}</strong><small>烧炼时间 ${recipe.time} 秒</small></div>
          <span>+1</span>
        </div>`).join('')}
    </div>
    <div class="recipe-detail"><div class="recipe-detail-inner"><h3>可用燃料</h3>
      ${['coal', 'charcoal', 'log', 'planks'].map((id) => `<div class="requirement-row"><span><img src="${getItemIcon(id)}" alt="">${ITEMS[id].name}</span><b>${ITEMS[id].fuel} 秒</b></div>`).join('')}
      <p>铁矿石烧炼为铁锭，沙子烧炼为玻璃，原木烧炼为木炭。</p>
    </div></div>`;
  updateFurnaceProgress();
}

function updateFurnaceProgress() {
  if (state.modal !== 'furnace' || !state.activeFurnace) return;
  const furnace = state.activeFurnace;
  $('#burn-progress').style.width = `${furnace.burnMax ? clamp(furnace.burn / furnace.burnMax, 0, 1) * 100 : 0}%`;
  const input = furnace.slots[0];
  const recipe = input ? SMELTING[input.id] : null;
  $('#cook-progress').style.width = `${recipe ? clamp(furnace.progress / recipe.time, 0, 1) * 100 : 0}%`;
}

function tickFurnaceWithRefresh(furnace, delta) {
  const refreshSlots = state.modal === 'furnace' && state.activeFurnace === furnace;
  const previousCounts = refreshSlots ? furnace.slots.map((stack) => stack?.count || 0) : null;
  const result = tickFurnace(furnace, delta);
  if (refreshSlots && furnace.slots.some((stack, index) => (stack?.count || 0) !== previousCounts[index])) renderFurnace();
  return result;
}

function renderRecipeBook() {
  if (state.modal === 'furnace') return;
  if (state.modal === 'chest' || state.modal === 'hopper') {
    const hopperMode = state.modal === 'hopper';
    ui.recipeBook.innerHTML = `
      <div class="section-label"><span>${hopperMode ? '漏斗自动化' : '储物提示'}</span><small>${hopperMode ? '定向出口 · 上方取料' : '27 格'}</small></div>
      <div class="recipe-detail"><div class="recipe-detail-inner"><h3>${hopperMode ? '自动烧炼' : '世界储物'}</h3><p>${hopperMode ? '把原料箱放在漏斗上方，熔炉放在下方；熔炉上方再放漏斗，成品箱放在最下方。每 0.25 秒传输一件，燃料需要手动添加。按住 Shift 右键旋转朝向，点击“出口”按钮切换直下或水平。' : '左键点击可整组拿取或放下，右键可拿取一半、分放一个。箱子内容会随世界一起保存。'}</p><p>${hopperMode ? '直下出口只向正下方输出，水平出口只朝当前朝向输出；出口满载时原地等待，不改道、不丢物。漏斗只会向熔炉输入可烧炼物，只取产物，不抽燃料。' : '村庄仓库使用公共存储，所有村民交易窗口都能打开同一份储物。'}</p></div></div>`;
    return;
  }
  if (state.mode === 'creative') {
    ui.recipeBook.innerHTML = `
      <div class="section-label"><span>创造方块</span><small>点击获取</small></div>
      <div id="recipe-list" class="recipe-list">${renderCreativeCards(CREATIVE_BLOCKS)}</div>
      <div class="section-label"><span>工具</span><small>锄头、镐、斧与锹</small></div>
      <div class="recipe-list">${renderCreativeCards(CREATIVE_TOOLS)}</div>
      <div class="section-label"><span>食物</span><small>面包可食用</small></div>
      <div class="recipe-list">${renderCreativeCards(CREATIVE_CROPS)}</div>
      <div class="section-label"><span>战斗与装备</span><small>武器与铁甲</small></div>
      <div class="recipe-list">${renderCreativeCards(CREATIVE_EQUIPMENT)}</div>
      <div class="recipe-detail"><div class="recipe-detail-inner"><h3>自由建造与种田</h3><p>创造模式中方块不会消耗，工具不会损坏。手持锄头开垦耕地，再播种小麦；幼苗会随时间成熟。按空格上升，按住 Shift 下降。</p></div></div>`;
    return;
  }
  ui.recipeBook.innerHTML = `
    <div class="section-label"><span>配方手册</span><small>${RECIPES.length} 个配方</small></div>
    <div id="recipe-list" class="recipe-list">
      ${RECIPES.map((recipe) => `<button class="recipe-card ${recipe.id === state.selectedRecipe ? 'active' : ''} ${recipe.size > state.craftSize || !isRecipeUnlocked(recipe) ? 'locked' : ''}" data-recipe="${recipe.id}"><img src="${getItemIcon(recipe.result.id)}" alt=""><div><strong>${recipe.name}</strong><small>${!isRecipeUnlocked(recipe) ? '需要重建铁匠铺' : recipe.size === 3 ? '需要工作台' : recipe.shapeless ? '无序合成' : `${recipe.size} × ${recipe.size} 合成`}</small></div><span>×${recipe.result.count}</span></button>`).join('')}
    </div>
    <div id="recipe-detail" class="recipe-detail"></div>`;
  renderRecipeDetail();
}

function renderRecipeDetail() {
  const detail = $('#recipe-detail');
  if (!detail) return;
  const recipe = RECIPES.find((entry) => entry.id === state.selectedRecipe) || RECIPES[0];
  detail.innerHTML = `<div class="recipe-detail-inner"><h3>${recipe.name} · ×${recipe.result.count}</h3>
    ${[...recipeRequirements(recipe)].map(([id, count]) => {
      const owned = state.inventory.countItem(id);
      return `<div class="requirement-row"><span><img src="${getItemIcon(id)}" alt="">${ITEMS[id].name}</span><b class="${owned < count ? 'missing' : ''}">${owned} / ${count}</b></div>`;
    }).join('')}
    <p>${!isRecipeUnlocked(recipe) ? '重建村庄铁匠铺后解锁此配方。' : recipe.size > state.craftSize ? '放置并右键点击工作台，以解锁 3 × 3 合成。' : canFitRecipe(state.inventory, recipe) ? '材料充足，点击“自动填入配方”开始合成。' : '继续探索并收集所需材料。'}</p>
  </div>`;
}

function transferStack(getStack, setStack, rightClick = false, accepts = () => true) {
  const stack = getStack();
  const cursor = state.inventory.cursor;
  if (cursor && !accepts(cursor)) {
    toast('该物品不能放入这个槽位', 'error');
    return;
  }
  if (rightClick) {
    if (cursor) {
      if (!stack) {
        setStack({ ...cursor, count: 1 });
        cursor.count--;
      } else if (stack.id === cursor.id && stack.count < ITEMS[stack.id].maxStack) {
        stack.count++;
        cursor.count--;
      }
      if (cursor.count <= 0) state.inventory.cursor = null;
    } else if (stack) {
      const take = Math.ceil(stack.count / 2);
      state.inventory.cursor = { ...stack, count: take };
      stack.count -= take;
      if (stack.count <= 0) setStack(null);
    }
    return;
  }
  if (!cursor && stack) {
    state.inventory.cursor = stack;
    setStack(null);
  } else if (cursor && !stack) {
    setStack(cursor);
    state.inventory.cursor = null;
  } else if (cursor && stack) {
    if (cursor.id === stack.id) {
      const transfer = Math.min(ITEMS[stack.id].maxStack - stack.count, cursor.count);
      stack.count += transfer;
      cursor.count -= transfer;
      if (cursor.count <= 0) state.inventory.cursor = null;
    } else {
      setStack(cursor);
      state.inventory.cursor = stack;
    }
  }
}

function transferSlot(array, index, rightClick = false) {
  transferStack(() => array[index], (stack) => { array[index] = stack; }, rightClick);
}

function canMergeStacks(a, b) {
  return a.id === b.id
    && a.durability === b.durability
    && JSON.stringify(enchantmentField(a.enchantments)) === JSON.stringify(enchantmentField(b.enchantments));
}

function quickMoveIntoSlots(stack, slots, indexes) {
  const item = ITEMS[stack.id];
  let remaining = stack.count;
  for (const index of indexes) {
    if (!remaining) break;
    const target = slots[index];
    if (!target) {
      const count = Math.min(item.maxStack, remaining);
      slots[index] = { ...stack, count, ...enchantmentField(stack.enchantments) };
      remaining -= count;
    } else if (target.count < item.maxStack && canMergeStacks(stack, target)) {
      const count = Math.min(item.maxStack - target.count, remaining);
      target.count += count;
      remaining -= count;
    }
  }
  const moved = stack.count - remaining;
  stack.count = remaining;
  return moved;
}

function quickTransferInventorySlot(index) {
  const stack = state.inventory.slots[index];
  if (!stack) return 0;
  const external = state.modal === 'chest' ? state.chests.get(state.activeChestKey)
    : state.modal === 'hopper' ? state.hoppers.get(state.activeHopperKey)?.slots
      : null;
  const indexes = external ? external.map((_, slotIndex) => slotIndex)
    : index < 9 ? Array.from({ length: 27 }, (_, slotIndex) => slotIndex + 9)
      : Array.from({ length: 9 }, (_, slotIndex) => slotIndex);
  const moved = quickMoveIntoSlots(stack, external || state.inventory.slots, indexes);
  if (stack.count <= 0) state.inventory.slots[index] = null;
  return moved;
}

function quickTransferContainerSlot(container, index) {
  const slots = container === 'chest' ? state.chests.get(state.activeChestKey)
    : state.hoppers.get(state.activeHopperKey)?.slots;
  const stack = slots?.[index];
  if (!stack) return 0;
  const moved = quickMoveIntoSlots(stack, state.inventory.slots, Array.from({ length: 36 }, (_, slotIndex) => slotIndex));
  if (stack.count <= 0) slots[index] = null;
  return moved;
}

function transferArmor(index, rightClick = false) {
  transferStack(
    () => state.inventory.armor[index],
    (stack) => { state.inventory.armor[index] = stack; },
    rightClick,
    (item) => ITEMS[item.id]?.armorSlot === index,
  );
}

function transferOffhand(rightClick = false) {
  transferStack(() => state.inventory.offhand, (stack) => { state.inventory.offhand = stack; }, rightClick);
}

function takeCraftOutput(shift = false) {
  const size = state.craftSize;
  let recipe = matchRecipe(state.craftSlots.slice(0, size * size), size);
  if (!recipe || !isRecipeUnlocked(recipe)) return;
  if (shift) {
    const outputId = recipe.result.id;
    let crafted = 0;
    while (recipe && recipe.result.id === outputId) {
      const outputCount = recipe.result.count;
      if (!state.inventory.canAddItem(outputId, outputCount)) {
        if (crafted) toast('背包容量不足，批量合成已停止');
        else toast('背包容量不足，无法放入合成产物', 'error');
        break;
      }
      const grid = state.craftSlots.slice(0, size * size);
      if (!consumeRecipeItems(grid, recipe)) break;
      state.inventory.addItem(outputId, outputCount, ITEMS[outputId].durability || null);
      state.craftSlots.splice(0, size * size, ...grid);
      crafted++;
      recipe = matchRecipe(state.craftSlots.slice(0, size * size), size);
    }
    if (crafted) {
      playSound('click');
      state.saveDirty = true;
      renderInventory();
      refreshHotbar();
    }
    return;
  }
  const result = ITEMS[recipe.result.id];
  if (state.inventory.cursor && (state.inventory.cursor.id !== result.id || state.inventory.cursor.count >= result.maxStack)) {
    toast('手中的物品无法接收该产物', 'error');
    return;
  }
  const outputCount = recipe.result.count;
  if ((state.inventory.cursor?.count || 0) + outputCount > result.maxStack) return;
  if (state.inventory.cursor) state.inventory.cursor.count += outputCount;
  else state.inventory.cursor = { id: result.id, count: outputCount, durability: ITEMS[result.id].durability || null };
  const grid = state.craftSlots.slice(0, size * size);
  consumeRecipeItems(grid, recipe);
  state.craftSlots.splice(0, size * size, ...grid);
  playSound('click');
  state.saveDirty = true;
  renderInventory();
}

function fillSelectedRecipe() {
  if (state.mode === 'creative') {
    const id = state.selectedCreativeItem || state.selectedRecipe;
    const amount = Math.min(64, ITEMS[id].maxStack);
    const leftover = state.inventory.addItem(id, amount);
    if (leftover) toast('背包空间不足', 'error');
    else toast(`已获取 ${ITEMS[id].name} ×${amount}`);
    renderInventory();
    refreshHotbar();
    return;
  }
  const recipe = RECIPES.find((entry) => entry.id === state.selectedRecipe);
  if (!recipe || !isRecipeUnlocked(recipe)) return;
  if (recipe.size > state.craftSize) {
    toast('该配方需要 3 × 3 工作台', 'error');
    return;
  }
  returnCraftItems();
  if (!canFitRecipe(state.inventory, recipe)) {
    toast('材料不足，请查看配方手册', 'error');
    renderInventory();
    return;
  }
  for (const [id, count] of recipeRequirements(recipe)) state.inventory.removeItem(id, count);
  if (recipe.shapeless) {
    let index = 0;
    for (const [id, count] of recipeRequirements(recipe)) {
      for (let n = 0; n < count; n++) state.craftSlots[index++] = { id, count: 1, durability: ITEMS[id].durability || null };
    }
  } else {
    recipe.pattern.forEach((row, y) => {
      [...row].forEach((symbol, x) => {
        if (symbol === ' ') return;
        const id = recipe.key[symbol];
        state.craftSlots[y * state.craftSize + x] = { id, count: 1, durability: ITEMS[id].durability || null };
      });
    });
  }
  state.saveDirty = true;
  renderInventory();
  refreshHotbar();
}

function getSlotStack(container, index) {
  if (container === 'inventory') return state.inventory.slots[index];
  if (container === 'armor') return state.inventory.armor[index] || null;
  if (container === 'offhand') return state.inventory.offhand;
  if (container === 'craft') return state.craftSlots[index];
  if (container === 'furnace') return state.activeFurnace?.slots[index] || null;
  if (container === 'furnace-output') return state.activeFurnace?.slots[index] || null;
  if (container === 'chest') return state.chests.get(state.activeChestKey)?.[index] || null;
  if (container === 'hopper') return state.hoppers.get(state.activeHopperKey)?.slots[index] || null;
  return null;
}

function setSlotStack(container, index, stack) {
  if (container === 'inventory') state.inventory.slots[index] = stack;
  else if (container === 'armor') state.inventory.armor[index] = stack;
  else if (container === 'offhand') state.inventory.offhand = stack;
  else if (container === 'craft') state.craftSlots[index] = stack;
  else if (container === 'furnace' || container === 'furnace-output') {
    if (state.activeFurnace) state.activeFurnace.slots[index] = stack;
  } else if (container === 'chest') {
    const chest = state.chests.get(state.activeChestKey);
    if (chest) chest[index] = stack;
  } else if (container === 'hopper') {
    const hopper = state.hoppers.get(state.activeHopperKey);
    if (hopper) hopper.slots[index] = stack;
  }
}

function canPlaceStack(container, index, stack) {
  if (!stack) return true;
  if (container === 'furnace-output' || container === 'craft-output') return false;
  if (container === 'armor') return ITEMS[stack.id]?.type === 'armor' && ITEMS[stack.id].armorSlot === index && stack.count === 1;
  if (container === 'furnace') {
    if (index === 0) return Boolean(SMELTING[stack.id]);
    if (index === 1) return Boolean(ITEMS[stack.id]?.fuel);
    return false;
  }
  return true;
}

function moveDraggedStack(source, target) {
  if (!source || !target || (source.container === target.container && source.index === target.index)) return;
  const stack = getSlotStack(source.container, source.index);
  if (!stack) return;
  if (!canPlaceStack(target.container, target.index, stack)) {
    toast('这个槽位不能放入该物品', 'error');
    return;
  }
  const targetStack = getSlotStack(target.container, target.index);
  if (targetStack && targetStack.id !== stack.id && !canPlaceStack(source.container, source.index, targetStack)) {
    toast('这个槽位不能放入该物品', 'error');
    return;
  }
  if (targetStack?.id === stack.id) {
    const transfer = Math.min(ITEMS[stack.id].maxStack - targetStack.count, stack.count);
    targetStack.count += transfer;
    stack.count -= transfer;
    if (stack.count <= 0) setSlotStack(source.container, source.index, null);
  } else {
    setSlotStack(target.container, target.index, stack);
    setSlotStack(source.container, source.index, targetStack);
  }
  state.saveDirty = true;
}

function handleDragStart(event) {
  state.dragSource = null;
  state.dragSnapshot = null;
  const slot = event.target.closest('[data-container]');
  if (!slot || slot.dataset.container.endsWith('output')) return;
  if (state.inventory.cursor) {
    event.preventDefault();
    toast('请先放下手中物品再拖动');
    return;
  }
  const source = { container: slot.dataset.container, index: Number(slot.dataset.index) };
  const stack = getSlotStack(source.container, source.index);
  if (!stack) return;
  state.dragSource = source;
  state.dragSnapshot = { ...stack };
  event.dataTransfer.effectAllowed = 'move';
  event.dataTransfer.setData('text/plain', `${source.container}:${source.index}`);
  slot.classList.add('dragging');
}

function handleDragOver(event) {
  const slot = event.target.closest('[data-container]');
  if (!slot || slot.dataset.container.endsWith('output')) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = 'move';
}

function dragSourceChanged() {
  if (!state.dragSource || !state.dragSnapshot) return false;
  const current = getSlotStack(state.dragSource.container, state.dragSource.index);
  return !current
    || current.id !== state.dragSnapshot.id
    || current.count !== state.dragSnapshot.count
    || current.durability !== state.dragSnapshot.durability;
}

function clearDragSource() {
  state.dragSource = null;
  state.dragSnapshot = null;
}

function refreshDraggedSurface() {
  renderInventory();
  refreshHotbar();
  if (state.modal === 'trade') renderTrade();
  else if (state.modal === 'warehouse') renderWarehouseOrderBoard();
}

function dragSourceChangedMessage() {
  if (state.dragSource?.container !== 'furnace' || !state.activeFurnace) return '拖拽来源已变化，请重新拖动';
  if (state.dragSource.index === 1) return '燃料已点燃';
  return state.activeFurnace.slots[2] ? '原料已烧炼，请到产物槽领取' : '原料烧炼中，请稍后到产物槽领取';
}

function handleDrop(event) {
  const slot = event.target.closest('[data-container]');
  if (!slot || !state.dragSource) return;
  event.preventDefault();
  if (dragSourceChanged()) {
    const message = dragSourceChangedMessage();
    clearDragSource();
    toast(message, 'error');
    refreshDraggedSurface();
    return;
  }
  moveDraggedStack(state.dragSource, { container: slot.dataset.container, index: Number(slot.dataset.index) });
  clearDragSource();
  refreshDraggedSurface();
}

function handleDragEnd() {
  if (state.dragSource && dragSourceChanged()) {
    toast(dragSourceChangedMessage(), 'error');
  }
  clearDragSource();
  $$('.slot.dragging').forEach((slot) => slot.classList.remove('dragging'));
  refreshDraggedSurface();
}

function handleInventoryClick(event) {
  const slot = event.target.closest('[data-container]');
  if (!slot) return;
  const container = slot.dataset.container;
  const index = Number(slot.dataset.index);
  if (container === 'craft-output') { takeCraftOutput(event.shiftKey); return; }
  if (container === 'furnace-output') {
    if (!state.inventory.cursor && state.activeFurnace?.slots[index]) {
      state.inventory.cursor = state.activeFurnace.slots[index];
      state.activeFurnace.slots[index] = null;
      playSound('pickup');
      renderInventory();
    } else if (state.inventory.cursor) toast('请先放下手中的物品');
    return;
  }
  if (event.shiftKey && ['inventory', 'chest', 'hopper'].includes(container)) {
    const moved = container === 'inventory' ? quickTransferInventorySlot(index)
      : container === 'chest' ? quickTransferContainerSlot('chest', index)
        : quickTransferContainerSlot('hopper', index);
    if (moved) playSound('pickup');
    state.saveDirty = true;
    renderInventory();
    refreshHotbar();
    return;
  }
  if (container === 'inventory') transferSlot(state.inventory.slots, index, event.button === 2);
  else if (container === 'offhand') transferOffhand(event.button === 2);
  else if (container === 'armor') {
    if (state.inventory.cursor && !canPlaceStack(container, index, state.inventory.cursor)) toast('这个装备槽只能放入对应部位的铁甲', 'error');
    else transferArmor(index, event.button === 2);
  }
  else if (container === 'craft') transferSlot(state.craftSlots, index, event.button === 2);
  else if (container === 'furnace' && state.activeFurnace) {
    if (state.inventory.cursor && !canPlaceStack(container, index, state.inventory.cursor)) toast('这个槽位不能放入该物品', 'error');
    else transferSlot(state.activeFurnace.slots, index, event.button === 2);
  } else if (container === 'chest' && state.activeChestKey) transferSlot(state.chests.get(state.activeChestKey), index, event.button === 2);
  else if (container === 'hopper' && state.activeHopperKey) transferSlot(state.hoppers.get(state.activeHopperKey).slots, index, event.button === 2);
  state.saveDirty = true;
  renderInventory();
  refreshHotbar();
}

function handleRecipeClick(event) {
  const creative = event.target.closest('[data-creative]');
  if (creative) {
    state.selectedCreativeItem = creative.dataset.creative;
    const amount = Math.min(64, ITEMS[state.selectedCreativeItem].maxStack);
    const leftover = state.inventory.addItem(state.selectedCreativeItem, amount);
    if (leftover) toast('背包空间不足', 'error');
    else toast(`已获取 ${ITEMS[state.selectedCreativeItem].name} ×${amount}`);
    renderInventory();
    refreshHotbar();
    return;
  }
  const card = event.target.closest('[data-recipe]');
  if (!card) return;
  state.selectedRecipe = card.dataset.recipe;
  $$('.recipe-card[data-recipe]').forEach((element) => element.classList.toggle('active', element === card));
  $('#selected-recipe-name').textContent = RECIPES.find((recipe) => recipe.id === state.selectedRecipe).name;
  renderRecipeDetail();
}

function serializeSave() {
  return {
    version: 3,
    revision: state.saveRevision + 1,
    baseRevision: state.saveRevision,
    savedAt: new Date().toISOString(),
    seed: state.seedLabel,
    mode: state.mode,
    world: state.world.encodeData(),
    inventory: state.inventory.toJSON(),
    survival: { ...state.survival },
    deathLocation: state.deathLocation,
    navigation: state.navigation,
    exploration: state.exploration,
    animals: sheepManager.serialize(),
    chickens: chickenManager.serialize(),
    cows: cowManager.serialize(),
    boats: boatManager.serialize(),
    minecarts: minecartManager.serialize(),
    craftSlots: state.craftSlots,
    craftSize: state.craftSize,
    cursor: state.inventory.cursor,
    drops: itemDrops.map((drop) => ({
      id: drop.id,
      count: drop.count,
      durability: drop.durability,
      enchantments: drop.enchantments,
      position: { x: drop.mesh.position.x, y: drop.mesh.position.y, z: drop.mesh.position.z },
      velocity: { x: drop.velocity.x, y: drop.velocity.y, z: drop.velocity.z },
      age: drop.age,
      delay: drop.delay,
      grounded: drop.grounded,
      mergeOnGround: drop.mergeOnGround === true,
    })),
    player: { position: { x: player.position.x, y: player.position.y, z: player.position.z }, yaw: player.yaw, pitch: player.pitch },
    timeOfDay: state.timeOfDay,
    day: state.day,
    furnaces: [...state.furnaces.entries()].map(([key, furnace]) => [key, { ...furnace, slots: furnace.slots.map((stack) => stack ? { ...stack } : null) }]),
    chests: [...state.chests.entries()].map(([key, slots]) => [key, slots.map((stack) => stack ? { ...stack } : null)]),
    hoppers: [...state.hoppers.entries()].map(([key, hopper]) => [key, { ...hopper, slots: hopper.slots.map((stack) => stack ? { ...stack } : null) }]),
    respawn: state.respawn,
  };
}

function saveLocal(silent = false) {
  if (!state.gameStarted || !state.world || state.savePending) return false;
  state.lastSaveError = null;
  const indicator = $('#save-indicator');
  if (state.temporaryWorld && silent) {
    indicator.querySelector('span').textContent = '临时游玩 · 未保存';
    return false;
  }
  indicator.classList.add('saving');
  indicator.querySelector('span').textContent = '正在保存';
  state.savePending = true;
  setSaveBusy(true);
  state.saveQueue = state.saveQueue.then(async () => {
    try {
      const save = serializeSave();
      saveSharedInventory(state.inventory.toJSON(), localStorage);
      if (state.activeWorldId) await saveWorld(localStorage, state.activeWorldId, save);
      else state.activeWorldId = await createWorldSlot(localStorage, save);
      state.saveRevision = save.revision;
      state.temporaryWorld = false;
      ui.temporaryExit.classList.add('hidden');
      state.saveConflictNotified = false;
      state.saveDirty = false;
      indicator.querySelector('span').textContent = '已自动保存';
      refreshSaveButton();
      if (!silent) { toast('世界已保存到本地'); playSound('click'); }
      return true;
    } catch (error) {
      const conflict = error instanceof WorldSaveConflictError;
      const deleted = error instanceof WorldSaveDeletedError;
      state.lastSaveError = conflict || deleted ? null : error.message;
      indicator.querySelector('span').textContent = conflict ? '存档冲突 · 未覆盖' : deleted ? '世界已删除 · 未覆盖' : '保存失败';
      if (conflict || deleted) {
        if (!state.saveConflictNotified) {
          toast(deleted ? '此世界已被删除；当前进度已保留，可从暂停菜单导出副本' : '另一标签页已保存较新进度；当前进度已保留，可从暂停菜单导出副本', 'error');
          state.saveConflictNotified = true;
        }
        if (state.paused) showSaveConflict(deleted);
      } else if (!silent) {
        toast(`保存失败：${error.message}`, 'error');
        ui.pause.classList.remove('hidden');
      }
      return false;
    } finally {
      state.savePending = false;
      setSaveBusy(false);
      setTimeout(() => indicator.classList.remove('saving'), 500);
    }
  });
  return state.saveQueue;
}

async function returnToCity() {
  if (!state.gameStarted || state.worldSwitchPending) return;
  while (state.savePending) await state.saveQueue;
  const saved = await saveLocal(true);
  if (!saved) {
    if (state.saveConflictNotified && !state.lastSaveError) showSaveConflict(false);
    else showSaveFailure();
    return;
  }
  if (window.parent !== window) window.parent.postMessage({ type: 'survival-return' }, '*');
  else backToMenu();
}

function exportSave() {
  if (!state.world) return;
  const blob = new Blob([JSON.stringify(serializeSave())], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `方境-${state.seedLabel}-${new Date().toISOString().slice(0, 10)}.json`;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast('世界存档已导出');
}

function readSaveFile(file) {
  if (!file) return;
  if (state.worldSwitchPending) {
    ui.importFile.value = '';
    return;
  }
  if (file.size > 20_000_000) {
    ui.importFile.value = '';
    toast('存档文件过大', 'error');
    return;
  }
  state.worldSwitchPending = true;
  setWorldSwitchBusy(true);
  const reader = new FileReader();
  reader.onload = async () => {
    let world = null;
    let session = 0;
    try {
      const save = JSON.parse(reader.result);
      const validWorld = save.version === 1
        ? typeof save.world === 'string'
        : [2, 3].includes(save.version) && save.world?.version === save.version && Array.isArray(save.world.edits);
      if (!save.seed || !validWorld) throw new Error('不是有效的方境存档');
      world = createWorld(save.seed, save.mode, save);
      session = state.worldSession;
      try {
        const snapshot = serializeSave();
        const worldId = await createWorldSlot(localStorage, snapshot);
        if (!isCurrentWorldSession(session, world)) return;
        state.activeWorldId = worldId;
        state.saveRevision = snapshot.revision;
      } catch {
        if (!isCurrentWorldSession(session, world)) return;
        state.activeWorldId = null;
        state.temporaryWorld = true;
      }
      enterWorld();
      toast(state.temporaryWorld
        ? '无法保存到本地，导入的世界已临时打开；请从暂停菜单导出副本'
        : '世界存档已作为新世界导入', state.temporaryWorld ? 'error' : 'info');
    } catch (error) {
      toast(`导入失败：${error.message}`, 'error');
    } finally {
      state.worldSwitchPending = false;
      refreshSaveButton();
      setWorldSwitchBusy(false);
    }
  };
  reader.onerror = () => {
    state.worldSwitchPending = false;
    refreshSaveButton();
    setWorldSwitchBusy(false);
    toast('无法读取存档文件', 'error');
  };
  reader.readAsText(file);
  ui.importFile.value = '';
}

function loadWorldById(id) {
  if (state.worldSwitchPending) return;
  const entry = loadWorldLibrary(localStorage).worlds.find((world) => world.id === id);
  const save = getWorldSave(localStorage, id);
  if (!entry || !save) throw new Error('世界存档不存在或已损坏');
  createWorld(save.seed || entry.seed, save.mode || entry.mode, save, false, id);
  setLastPlayedWorld(localStorage, id);
  enterWorld();
}

function refreshSaveButton() {
  try {
    const library = loadWorldLibrary(localStorage);
    const worlds = library.worlds
      .map((entry) => ({ entry, save: getWorldSave(localStorage, entry.id) }))
      .filter((item) => item.save)
      .sort((a, b) => String(b.entry.lastPlayedAt).localeCompare(String(a.entry.lastPlayedAt)));
    ui.worldList.replaceChildren();
    ui.worldCount.textContent = `${worlds.length} 个世界`;
    if (!worlds.length) {
      const empty = document.createElement('p');
      empty.className = 'world-empty';
      empty.textContent = '还没有本地世界，创建一个开始探索吧。';
      ui.worldList.appendChild(empty);
      setWorldSwitchBusy(state.worldSwitchPending);
      return;
    }
    for (const { entry, save } of worlds) {
      const row = document.createElement('div');
      row.className = 'world-entry';
      const load = document.createElement('button');
      load.className = 'world-load';
      load.dataset.worldId = entry.id;
      const name = document.createElement('strong');
      name.textContent = entry.name;
      const details = document.createElement('span');
      const date = new Date(save.savedAt || entry.savedAt);
      const dateText = Number.isNaN(date.getTime()) ? '未知保存时间' : date.toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
      details.textContent = `种子 ${entry.seed} · ${entry.mode === 'creative' ? '创造' : '生存'} · 第 ${entry.day} 天 · ${dateText}`;
      load.append(name, details);
      const remove = document.createElement('button');
      remove.className = 'world-delete';
      remove.dataset.deleteWorldId = entry.id;
      remove.textContent = '删除';
      remove.setAttribute('aria-label', `删除世界 ${entry.name}`);
      row.append(load, remove);
      ui.worldList.appendChild(row);
    }
    setWorldSwitchBusy(state.worldSwitchPending);
  } catch {
    ui.worldList.replaceChildren();
    ui.worldCount.textContent = '读取失败';
    const message = document.createElement('p');
    message.className = 'world-empty';
    message.textContent = '本地世界列表无法读取，请检查浏览器存储权限。';
    ui.worldList.appendChild(message);
    setWorldSwitchBusy(state.worldSwitchPending);
  }
}

function directionArrow(dx, dz) {
  const bearing = Math.atan2(dx, -dz);
  const relative = ((bearing + player.yaw) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
  const arrows = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'];
  return arrows[Math.round(relative / (Math.PI / 4)) % 8];
}

function updateNavigation() {
  const lines = [];
  const describe = (label, point) => {
    const dx = point.x - player.position.x;
    const dz = point.z - player.position.z;
    const dy = Math.round(point.y - player.position.y);
    return `${label} ${Math.round(Math.hypot(dx, dz))}m ${directionArrow(dx, dz)} · ${Math.floor(point.x)}, ${Math.floor(point.y)}, ${Math.floor(point.z)}${dy ? ` (${dy > 0 ? '+' : ''}${dy}Y)` : ''}`;
  };
  if (state.navigation.death && state.deathLocation) lines.push(describe('死亡点', state.deathLocation));
  if (state.navigation.bed && state.respawn) lines.push(describe('床位', state.respawn));
  $('#navigation-info').textContent = lines.join(' · ');
  for (const [key, id] of [['death', 'toggle-death-nav'], ['bed', 'toggle-bed-nav']]) {
    $(`#${id}`).setAttribute('aria-pressed', String(state.navigation[key]));
  }
}

function refreshHud() {
  if (!state.world) return;
  $('#coordinate-text').textContent = `${Math.floor(player.position.x)} / ${Math.floor(player.position.y)} / ${Math.floor(player.position.z)}`;
  const survival = state.survival;
  updateNavigation();
  $('#survival-panel').classList.toggle('hidden', state.mode === 'creative');
  $('#survival-panel').classList.toggle('low-health', survival.health <= 6 && !survival.dead);
  [['health', survival.health, MAX_HEALTH], ['hunger', survival.hunger, MAX_HUNGER], ['oxygen', survival.oxygen, MAX_OXYGEN]].forEach(([name, value, max]) => {
    $(`#${name}-fill`).style.width = `${clamp(value / max, 0, 1) * 100}%`;
    $(`#${name}-text`).textContent = `${Math.ceil(value)} / ${max}`;
  });
  $('#oxygen-row').classList.toggle('hidden', survival.oxygen >= MAX_OXYGEN);
  const playerLevel = getPlayerLevel(survival.xp);
  const levelFloor = getXpForLevel(playerLevel);
  const levelCeiling = getXpForLevel(playerLevel + 1);
  $('#xp-fill').style.width = `${clamp((survival.xp - levelFloor) / Math.max(1, levelCeiling - levelFloor), 0, 1) * 100}%`;
  $('#xp-text').textContent = `${playerLevel} 级`;
  const village = state.world.findNearestVillage(player.position.x, player.position.z);
  const villageInfo = $('#village-info');
  const quest = state.world.quest;
  const questInfo = $('#quest-info');
  if (!village) villageInfo.textContent = '附近没有村庄';
  else {
    const dx = village.x - player.position.x;
    const dz = village.z - player.position.z;
    const distance = Math.hypot(dx, dz);
    if (distance < 12) villageInfo.textContent = getActiveQuest(quest)?.entry.phase === 'available' ? '已到达村庄 · 右键村民接取委托' : '已到达村庄';
    else villageInfo.textContent = `村庄 ${Math.round(distance)}m ${directionArrow(dx, dz)}`;
  }
  const trackedQuest = getTrackedQuest(quest);
  if (!trackedQuest) {
    questInfo.textContent = quest.activeId ? '当前未追踪任务 · 按 J 打开日志选择追踪' : '章节已经完成 · 可继续自由探索与建设';
  } else {
    const objective = getTrackedQuestObjective(state.inventory, quest, [...state.furnaces.values()], village);
    const entry = trackedQuest.entry;
    const status = getVillageQuestStatus(state.inventory, quest, [...state.furnaces.values()]);
    let target = getVillageQuestVillage(quest, village);
    if (entry.id === TOWER_QUEST_ID && entry.phase === 'active') target = entry.ruin;
    else if (entry.id === SUPPLY_QUEST_ID && entry.phase === 'active' && entry.site) {
      const cart = supplyCart();
      const broken = entry.site.broken?.[Math.min(entry.repairedSegments || 0, (entry.site.broken?.length || 1) - 1)] || entry.site.end;
      target = !entry.repaired ? { ...broken, y: entry.site.y }
        : entry.cargoLoaded ? (cart ? { x: cart.group.position.x, y: cart.group.position.y, z: cart.group.position.z } : entry.site.end)
          : entry.site.end;
    } else if (entry.id === VILLAGE_QUEST.id && entry.phase === 'mining') target = getVillageMineEntrance(entry.worldChanges.mine);
    else if (entry.id === REBUILD_QUEST_ID && entry.phase === 'active' && !status.ok) target = entry.worldChanges.facility;
    const navigation = target ? ` · ${Math.round(Math.hypot(target.x - player.position.x, target.z - player.position.z))}m ${directionArrow(target.x - player.position.x, target.z - player.position.z)}` : '';
    questInfo.textContent = `${objective.next}${navigation}`;
  }
  const totalMinutes = Math.floor(state.timeOfDay * 24 * 60);
  const hours = String(Math.floor(totalMinutes / 60)).padStart(2, '0');
  const minutes = String(totalMinutes % 60).padStart(2, '0');
  $('#time-text').textContent = `${hours}:${minutes}`;
  const phase = state.timeOfDay < 0.2 || state.timeOfDay >= 0.82 ? '夜晚' : state.timeOfDay < 0.32 ? '清晨' : state.timeOfDay < 0.68 ? '白昼' : '黄昏';
  $('#day-text').textContent = `第 ${state.day} 天 · ${phase}`;
  const blocking = Boolean(state.shieldBlocking && activeShieldStack());
  $('#offhand-hud').classList.toggle('blocking', blocking);
  $('#offhand-hud > span').textContent = blocking ? '格挡中' : '副手';
  $('#time-icon').className = `time-icon ${phase === '夜晚' ? 'moon-icon' : 'sun-icon'}`;
  updateTargetInfo();
}

function updateTargetInfo() {
  const target = state.target;
  const info = $('#target-info');
  if (target && state.gameStarted && !state.modal) {
    if (target.type === 'monster') {
      info.querySelector('strong').textContent = target.entity.name || MONSTER.name;
      info.querySelector('span').textContent = `生命 ${Math.ceil(target.entity.health)} / ${target.entity.maxHealth} · 左键攻击`;
    } else if (target.type === 'animal') {
      info.querySelector('strong').textContent = target.entity.baby ? '绵羊幼崽' : '绵羊';
      info.querySelector('span').textContent = target.entity.baby ? '幼崽 · 约 3 分钟后长大'
        : target.entity.sheared ? '已剪毛 · 约 3 分钟后长毛' : '小麦喂食 · 剪刀剪毛 · 左键攻击';
    } else if (target.type === 'minecart') {
      const cart = target.entity;
      info.querySelector('strong').textContent = cart.quest ? '任务矿车' : '矿车';
      info.querySelector('span').textContent = cart.quest
        ? (cart.moving ? '运送中 · 等待抵达原村' : cart.cargo.length ? '右键发车 · 左键无效' : '右键装载补给')
        : (cart.cargo.length ? `载货 ${cart.cargo.length} 格 · 右键卸货` : cart.moving ? '运行中 · 右键停车' : '右键装货或发车 · 左键回收');
    } else if (target.type === 'boat') {
      info.querySelector('strong').textContent = '木船';
      info.querySelector('span').textContent = state.ridingBoat === target.entity ? 'WASD 驾驶 · Shift 或右键下船' : '右键登船 · 左键收回';
    } else if (target.type === 'villager') {
      const profession = VILLAGER_PROFESSIONS[target.villager.profession];
      const questPhase = state.world.quest.quests?.[VILLAGE_QUEST.id]?.phase;
      const questHint = questPhase === 'available' ? '右键交谈 · 修矿道委托' : questPhase === 'active' ? '右键交付委托材料' : state.world.quest.activeId ? '右键查看委托' : '右键交谈 / 交易';
      info.querySelector('strong').textContent = target.villager.name;
      info.querySelector('span').textContent = `${profession.name} · ${questHint}`;
    } else {
      const definition = BLOCKS[target.id];
      const held = state.inventory.heldItem();
      let subtitle = definition.unbreakable ? '无法破坏' : '';
      if (definition.tier && !canHarvestDefinition(definition, held)) {
        const names = ['', '木镐', '石镐', '铁镐', '钻石镐'];
        subtitle = `需要${names[definition.tier] || '更好的工具'} · 破坏后不会掉落`;
      } else if (definition.interactive) subtitle = '右键交互';
      if (target.id === BLOCK.BED) subtitle = bedActionLabel(state.timeOfDay);
      if (target.id === BLOCK.DOOR) subtitle = state.world.getDoorState(target.x, target.y, target.z).open ? '右键关门' : '右键开门';
      if (target.id === BLOCK.FENCE_GATE) subtitle = state.world.getBlockState(target.x, target.y, target.z).open ? '右键打开栅栏门' : '右键关闭栅栏门';
      if (target.id === BLOCK.TRAPDOOR) subtitle = state.world.getBlockState(target.x, target.y, target.z).open ? '右键关闭活板门' : '右键打开活板门';
      if (target.id === BLOCK.RAIL) subtitle = '手持矿车右键放置 · 左键挖掘回收';
      else if (target.id === BLOCK.BROKEN_RAIL) subtitle = '携带铁锭右键修复断轨';
      if (target.id === BLOCK.WHEAT || target.id === BLOCK.POTATO) {
        const mature = state.world.isCropMature(target.x, target.y, target.z);
        const progress = Math.floor(clamp(state.world.getCropGrowth(target.x, target.y, target.z) / CROP_GROWTH_SECONDS, 0, 1) * 100);
        subtitle = mature ? '已成熟 · 左键收获' : `生长中 · ${progress}%`;
      }
      info.querySelector('strong').textContent = definition.name;
      info.querySelector('span').textContent = subtitle;
    }
    info.classList.remove('hidden');
  } else info.classList.add('hidden');
}

function showTooltip(event) {
  const target = event.target.closest('[data-tooltip]');
  if (!target) { ui.tooltip.classList.add('hidden'); return; }
  ui.tooltip.textContent = target.dataset.tooltip;
  ui.tooltip.classList.remove('hidden');
  const rect = target.getBoundingClientRect();
  const x = clamp(event.clientX + 13, 8, innerWidth - ui.tooltip.offsetWidth - 8);
  const y = clamp(event.clientY + 15, 8, innerHeight - ui.tooltip.offsetHeight - 8);
  ui.tooltip.style.left = `${x}px`;
  ui.tooltip.style.top = `${y}px`;
}

function selectHotbar(index) {
  state.inventory.selected = clamp(index, 0, 8);
  refreshHotbar();
}

function bindEvents() {
  $('#new-world-btn').addEventListener('click', async () => {
    if (state.worldSwitchPending) return;
    state.worldSwitchPending = true;
    setWorldSwitchBusy(true);
    let world = null;
    let session = 0;
    try {
      const seed = ui.seedInput.value.trim() || randomSeed();
      world = createWorld(seed, state.newWorldMode);
      session = state.worldSession;
      try {
        const save = serializeSave();
        const worldId = await createWorldSlot(localStorage, save);
        if (!isCurrentWorldSession(session, world)) return;
        state.activeWorldId = worldId;
        state.saveRevision = save.revision;
      } catch {
        if (!isCurrentWorldSession(session, world)) return;
        state.activeWorldId = null;
        state.temporaryWorld = true;
      }
      enterWorld();
      if (state.temporaryWorld) toast('无法保存到本地，已进入临时游玩；请从暂停菜单导出存档', 'error');
    } catch (error) {
      toast(`创建世界失败：${error.message}`, 'error');
    } finally {
      state.worldSwitchPending = false;
      refreshSaveButton();
      setWorldSwitchBusy(false);
    }
  });
  $('#random-seed-btn').addEventListener('click', () => { ui.seedInput.value = randomSeed(); });
  $$('.mode-switch button').forEach((button) => button.addEventListener('click', () => {
    if (state.worldSwitchPending) return;
    state.newWorldMode = button.dataset.mode;
    $$('.mode-switch button').forEach((entry) => entry.classList.toggle('active', entry === button));
  }));
  ui.worldList.addEventListener('click', async (event) => {
    if (state.worldSwitchPending) return;
    const deleteId = event.target.closest('[data-delete-world-id]')?.dataset.deleteWorldId;
    if (deleteId) {
      const entry = loadWorldLibrary(localStorage).worlds.find((world) => world.id === deleteId);
      if (!entry || !confirm(`确定删除“${entry.name}”吗？此操作无法撤销。`)) return;
      try {
        await deleteWorldSlot(localStorage, deleteId);
        refreshSaveButton();
        toast('世界已删除');
      } catch (error) {
        toast(`删除失败：${error.message}`, 'error');
      }
      return;
    }
    const loadId = event.target.closest('[data-world-id]')?.dataset.worldId;
    if (!loadId) return;
    try {
      loadWorldById(loadId);
    } catch (error) {
      toast(`读取存档失败：${error.message}`, 'error');
    }
  });
  $('#resume-btn').addEventListener('click', resumeGame);
  $('#pointer-lock-retry-btn').addEventListener('click', () => requestPointerLock(true));
  $('#menu-btn').addEventListener('click', showPause);
  $('#back-menu-btn').addEventListener('click', backToMenu);
  $('#death-menu-btn').addEventListener('click', backToMenu);
  $('#respawn-btn').addEventListener('click', respawnPlayer);
  $('#pause-respawn-btn').addEventListener('click', returnToRespawn);
  $('#quick-save-btn').addEventListener('click', () => saveLocal(false));
  for (const [key, id] of [['death', 'toggle-death-nav'], ['bed', 'toggle-bed-nav']]) {
    $(`#${id}`).addEventListener('click', () => {
      state.navigation[key] = !state.navigation[key];
      state.saveDirty = true;
      updateNavigation();
    });
  }
  $('#pause-save-btn').addEventListener('click', () => saveLocal(false));
  $('#pause-character-btn').addEventListener('click', showCharacterSelect);
  $('#close-character-btn').addEventListener('click', closeCharacterSelect);
  $('#character-options').addEventListener('click', (event) => {
    const id = event.target.closest('[data-survival-character]')?.dataset.survivalCharacter;
    if (id) selectSurvivalCharacter(id);
  });
  $('#return-city-btn').addEventListener('click', returnToCity);
  $('#return-city-hud').addEventListener('click', returnToCity);
  $('#pause-export-btn').addEventListener('click', exportWhileSaving);
  $('#temporary-export-btn').addEventListener('click', async () => {
    setTemporaryExitBusy(true);
    await exportWhileSaving();
    setTemporaryExitBusy(false);
  });
  $('#temporary-continue-btn').addEventListener('click', () => {
    ui.temporaryExit.classList.add('hidden');
    state.modal = null;
    resumeGame();
  });
  $('#temporary-discard-btn').addEventListener('click', async () => {
    setTemporaryExitBusy(true);
    await state.saveQueue;
    state.temporaryWorld = false;
    finishBackToMenu();
    setTemporaryExitBusy(false);
    toast('临时进度已放弃');
  });
  $('#save-conflict-export-btn').addEventListener('click', async () => {
    setSaveConflictBusy(true);
    await exportWhileSaving();
    setSaveConflictBusy(false);
  });
  $('#save-conflict-continue-btn').addEventListener('click', closeSaveConflict);
  $('#save-conflict-discard-btn').addEventListener('click', () => {
    finishBackToMenu();
    toast('已放弃本次未保存进度');
  });
  $('#save-failure-retry-btn').addEventListener('click', retrySaveAndExit);
  $('#save-failure-export-btn').addEventListener('click', async () => {
    setSaveFailureBusy(true);
    await exportWhileSaving();
    setSaveFailureBusy(false);
  });
  $('#save-failure-discard-btn').addEventListener('click', () => {
    finishBackToMenu();
    toast('已放弃本次未保存进度');
  });
  $('#sound-btn').addEventListener('click', toggleSound);
  $('#pause-settings-btn').addEventListener('click', toggleSound);
  $('#start-import-btn').addEventListener('click', () => ui.importFile.click());
  ui.importFile.addEventListener('change', () => readSaveFile(ui.importFile.files[0]));
  $('#start-help-btn').addEventListener('click', () => ui.help.classList.remove('hidden'));
  $('#close-help-btn').addEventListener('click', () => ui.help.classList.add('hidden'));
  $('#close-inventory-btn').addEventListener('click', closeModal);
  ui.hopperOutputBtn.addEventListener('click', toggleHopperOutput);
  $('#close-trade-btn').addEventListener('click', closeModal);
  $('#quest-log-btn').addEventListener('click', openQuestLog);
  $('#close-quest-log-btn').addEventListener('click', closeModal);
  $('#quest-log-list').addEventListener('click', (event) => {
    const button = event.target.closest('[data-track-quest]');
    if (!button || !state.world) return;
    const id = button.dataset.trackQuest;
    if (state.world.quest.trackedId === id) state.world.quest.trackedId = null;
    else if (!setTrackedQuest(state.world.quest, id)) return;
    state.saveDirty = true;
    openQuestLog();
    refreshHud();
  });
  $('#map-btn').addEventListener('click', openMap);
  $('#close-map-btn').addEventListener('click', closeModal);
  $('#close-enchant-btn').addEventListener('click', closeModal);
  ui.enchantOptions.addEventListener('click', (event) => {
    const button = event.target.closest('[data-enchant]');
    if (button) applyEnchant(button.dataset.enchant);
  });
  $('#close-anvil-btn').addEventListener('click', closeModal);
  $('#cancel-anvil-enchant-btn').addEventListener('click', closeModal);
  ui.anvilConfirm.addEventListener('click', confirmAnvilEnchant);
  ui.anvilTargets.addEventListener('click', (event) => {
    const button = event.target.closest('[data-anvil-container]');
    if (button) selectAnvilTarget(button.dataset.anvilContainer, Number(button.dataset.anvilIndex));
  });
  $('#sort-trade-inventory-btn').addEventListener('click', () => {
    state.inventory.sort();
    state.saveDirty = true;
    renderTrade();
    refreshHotbar();
    toast('背包已整理');
  });
  $('#fill-recipe-btn').addEventListener('click', fillSelectedRecipe);
  $('#eat-food-btn').addEventListener('click', useSelectedFood);
  $('#sort-inventory-btn').addEventListener('click', () => {
    state.inventory.sort();
    state.saveDirty = true;
    renderInventory();
    refreshHotbar();
    toast('背包已整理');
  });
  ui.inventory.addEventListener('click', (event) => {
    if (event.button === 0) handleInventoryClick(event);
  });
  ui.inventory.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    handleInventoryClick(event);
  });
  [ui.inventory, ui.trade].forEach((surface) => {
    surface.addEventListener('dragstart', handleDragStart);
    surface.addEventListener('dragover', handleDragOver);
    surface.addEventListener('drop', handleDrop);
    surface.addEventListener('dragend', handleDragEnd);
  });
  ui.trade.addEventListener('click', (event) => {
    if (event.button === 0) handleTradeClick(event);
  });
  ui.trade.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    handleTradeClick(event);
  });
  ui.recipeBook.addEventListener('click', handleRecipeClick);
  ui.hotbar.addEventListener('click', (event) => {
    const slot = event.target.closest('[data-index]');
    if (slot) selectHotbar(Number(slot.dataset.index));
  });
  document.addEventListener('mouseover', showTooltip);
  document.addEventListener('mousemove', (event) => {
    if (ui.tooltip.classList.contains('hidden')) return;
    const target = event.target.closest?.('[data-tooltip]');
    if (!target) ui.tooltip.classList.add('hidden');
  });
  document.addEventListener('mouseout', (event) => {
    if (event.target.closest?.('[data-tooltip]')) ui.tooltip.classList.add('hidden');
  });

  renderer.domElement.addEventListener('mousedown', (event) => {
    if (!state.gameStarted || state.paused || state.modal || state.survival.dead) return;
    if (event.button === 0) {
      if (state.fishing.active) {
        reelFishingRod();
        return;
      }
      if (startBowCharge()) return;
      if (state.target?.type === 'minecart') {
        recoverMinecart(state.target.entity);
        return;
      }
      if (state.target?.type === 'monster' || state.target?.type === 'animal') {
        attackMonster();
        return;
      }
      if (state.target?.type === 'boat') {
        breakBoat(state.target.entity);
        return;
      }
      state.mining = true;
      state.mineProgress = 0;
      state.mineTargetKey = '';
      if (state.target?.type === 'block' && BLOCKS[state.target.id].unbreakable) toast('基岩无法破坏');
    } else if (event.button === 2) {
      if (state.inventory.heldItem()?.tool === 'fishing_rod') castOrReelFishing();
      else if (state.ridingBoat) {
        exitBoat();
      } else if (state.inventory.heldItem()?.id === 'boat') placeBoat();
      else if (activeShieldStack()) {
        state.shieldBlocking = true;
        state.mining = false;
      } else if (state.inventory.heldItem()?.id === 'map') openMap();
      else if (state.target?.type === 'block' && state.target.id === BLOCK.FARMLAND && ['potato', 'wheat_seeds'].includes(state.inventory.heldItem()?.id)) {
        if (!interactBlock()) placeBlock();
      } else if (state.inventory.heldItem()?.type === 'food') useSelectedFood();
      else if (!interactBlock()) placeBlock();
    } else if (event.button === 1) {
      event.preventDefault();
      pickBlock();
    }
  });
  document.addEventListener('mouseup', (event) => {
    if (event.button === 0) {
      state.mining = false;
      releaseBow();
    }
    if (event.button === 2) state.shieldBlocking = false;
  });
  document.addEventListener('contextmenu', (event) => event.preventDefault());
  document.addEventListener('mousemove', (event) => {
    if (document.pointerLockElement !== renderer.domElement || state.paused || state.modal) return;
    const maxMovement = Math.max(180, Math.min(innerWidth, innerHeight) * 0.35);
    if (!Number.isFinite(event.movementX) || !Number.isFinite(event.movementY)) return;
    if (Math.abs(event.movementX) > maxMovement || Math.abs(event.movementY) > maxMovement) return;
    if (performance.now() - pointerLockAcquiredAt < 80) return;
    player.yaw -= event.movementX * 0.0021;
    player.pitch -= event.movementY * 0.0021;
    player.pitch = clamp(player.pitch, -1.52, 1.52);
  });
  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement === renderer.domElement) {
      pointerLockAcquiredAt = performance.now();
      setPointerLockFailed(false);
    } else if (state.gameStarted && !state.modal && !state.paused && !state.changingWorld) showPause();
  });
  document.addEventListener('pointerlockerror', () => setPointerLockFailed(true));
  document.addEventListener('keydown', (event) => {
    if (event.target instanceof HTMLInputElement) return;
    if (event.code === 'F5') {
      event.preventDefault();
      if (state.modal === 'save-failure') {
        if (!$('#save-failure-retry-btn').disabled) retrySaveAndExit();
        return;
      }
      saveLocal(false);
      return;
    }
    if (event.code === 'Escape') {
      if (state.modal) closeModal();
      else if (!ui.help.classList.contains('hidden')) ui.help.classList.add('hidden');
      return;
    }
    if (event.code === 'KeyE' && !event.repeat && state.gameStarted && !state.paused) {
      event.preventDefault();
      if (state.modal) closeModal();
      else openInventory(2);
      return;
    }
    if (event.code === 'KeyM' && !event.repeat && state.gameStarted && !state.paused) {
      event.preventDefault();
      if (state.modal === 'map') closeModal();
      else if (!state.modal) openMap();
      return;
    }
    if (event.code === 'KeyF' && !event.repeat && state.gameStarted && !state.paused && (!state.modal || state.modal === 'inventory')) {
      event.preventDefault();
      cycleOffhand();
      return;
    }
    if (!state.gameStarted || state.paused || state.modal || state.survival.dead) return;
    if ((event.code === 'ShiftLeft' || event.code === 'ShiftRight') && state.ridingBoat) {
      event.preventDefault();
      exitBoat();
      return;
    }
    if (event.code === 'KeyQ' && !event.repeat) {
      event.preventDefault();
      dropHeldItem();
      return;
    }
    if (/^Digit[1-9]$/.test(event.code)) selectHotbar(Number(event.code.slice(-1)) - 1);
    if (event.code === 'Space') {
      event.preventDefault();
      if (!event.repeat) state.jumpQueued = true;
    }
    keys.add(event.code);
  });
  document.addEventListener('keyup', (event) => keys.delete(event.code));
  document.addEventListener('wheel', (event) => {
    if (!state.gameStarted || state.paused || state.modal || document.pointerLockElement !== renderer.domElement) return;
    event.preventDefault();
    const direction = event.deltaY > 0 ? 1 : -1;
    selectHotbar((state.inventory.selected + direction + 9) % 9);
  }, { passive: false });
  window.addEventListener('blur', () => {
    keys.clear();
    state.mining = false;
    if (state.gameStarted && !state.modal && !state.paused) showPause();
  });
  window.addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
  });
  window.addEventListener('beforeunload', () => saveLocal(true));
}

function animate() {
  requestAnimationFrame(animate);
  const delta = Math.min(clock.getDelta(), 0.05);
  boatManager.update(delta, state.world, keys, state.gameStarted && !state.paused && !state.modal && !state.survival.dead);
  updatePlayer(delta);
  state.world?.updateChunks(player.position);
  if (state.world && state.gameStarted && !state.paused && !state.modal) {
    minecartManager.update(delta, state.world, onMinecartArrive);
    ensureSupplyLine();
  }
  if (state.world && state.gameStarted) {
    const cx = Math.floor(player.position.x / CHUNK_SIZE);
    const cz = Math.floor(player.position.z / CHUNK_SIZE);
    const chunkKey = `${cx},${cz}`;
    if (chunkKey !== state.exploredChunk) {
      if (recordExploredChunk(state.exploration, cx, cz)) state.saveDirty = true;
      if (discoverNearbyRuins(state.exploration, state.seedNumber, player.position.x, player.position.z, (site) => state.world.isRuinSiteValid(site))) state.saveDirty = true;
      state.exploredChunk = chunkKey;
    }
  }
  state.world?.updateVillagers(state.modal ? 0 : delta, player.position, state.gameStarted && !state.paused);
  if (state.gameStarted && !state.paused && !state.modal) updateTowerEncounter();
  if (state.world && state.gameStarted && state.mode === 'survival') {
    const night = state.timeOfDay < 0.2 || state.timeOfDay >= 0.82;
    sheepManager.update(delta, state.world, player.position, {
      daylight: !night,
      active: !state.paused && !state.modal && !state.survival.dead,
    });
    chickenManager.update(delta, state.world, player.position, {
      daylight: !night,
      active: !state.paused && !state.modal && !state.survival.dead,
    });
    cowManager.update(delta, state.world, player.position, {
      daylight: !night,
      active: !state.paused && !state.modal && !state.survival.dead,
    });
    monsterManager.update(delta, state.world, player.position, {
      night,
      active: !state.paused && !state.modal && !state.survival.dead,
      onAttack: (damage, source) => hurtPlayer(damage, MONSTER.name, source),
      onRangedAttack: (entity, direction) => arrowManager.shoot(entity.position.clone().add(new THREE.Vector3(0, 1.45, 0)), direction, 'skeleton'),
    });
    if (!state.paused && !state.modal && !state.survival.dead) {
      arrowManager.update(delta, state.world, player.position, monsterManager, sheepManager, chickenManager, cowManager);
      updateFishingScene(delta);
    }
  }
  updateCamera(delta);
  updateEnvironment(delta);
  updateTarget();
  updateMining(delta);
  updateParticles(delta);
  updateItemDrops(delta);
  if (state.world && !state.paused && !state.survival.dead) {
    const moved = updateHoppers(delta, state.world, state.hoppers, state.furnaces, state.chests, {
      chestKeyForBlock,
      canUseChest: canHopperUseChest,
    });
    if (moved) {
      state.saveDirty = true;
      if (state.modal === 'hopper') renderHopper();
      else if (state.modal === 'chest') renderInventory();
    }
  }
  if (!state.paused && !state.modal && !state.survival.dead) {
    if (state.world?.updateCrops(delta)) state.saveDirty = true;
    if (state.world?.updateCane(delta)) state.saveDirty = true;
    if (state.world?.updateSaplings(delta)) state.saveDirty = true;
    if (state.world?.updateFluids(delta)) state.saveDirty = true;
    state.furnaces.forEach((furnace) => {
      const smelted = tickFurnaceWithRefresh(furnace, delta);
      if (smelted === 'iron_ingot') {
        grantPlayerXp(5);
        notifyVillageQuestEvent('iron_ingot_smelted');
      }
    });
  }
  furnaceUiTimer += delta;
  if (furnaceUiTimer > 0.2) {
    furnaceUiTimer = 0;
    updateFurnaceProgress();
  }
  hudTimer += delta;
  if (hudTimer > 0.12) {
    hudTimer = 0;
    refreshHud();
  }
  if (state.gameStarted && !state.paused) {
    state.autoSaveTimer += delta;
    if (state.autoSaveTimer >= 45) {
      state.autoSaveTimer = 0;
      saveLocal(true);
    }
  }
  const offhandSwing = player.moving && player.grounded ? Math.sin(player.bobPhase) * 0.018 : Math.sin(clock.elapsedTime * 2) * 0.003;
  offhandView.position.set(-0.56 + offhandSwing, -0.43 + Math.abs(offhandSwing) * 0.6, -0.78);
  const offhand = state.inventory.offhand;
  const shieldActive = offhand?.id === 'shield' || state.inventory.heldItem()?.id === 'shield';
  const shieldBlocking = shieldActive && state.shieldBlocking;
  const shieldAlpha = 1 - Math.exp(-delta * 18);
  shieldView.position.x += ((shieldBlocking ? -0.16 : -0.56) - shieldView.position.x) * shieldAlpha;
  shieldView.position.y += ((shieldBlocking ? -0.16 : -0.43) - shieldView.position.y) * shieldAlpha;
  shieldView.position.z += ((shieldBlocking ? -0.58 : -0.78) - shieldView.position.z) * shieldAlpha;
  shieldView.rotation.x += ((shieldBlocking ? 0 : 0.08) - shieldView.rotation.x) * shieldAlpha;
  shieldView.rotation.y += ((shieldBlocking ? 0 : 0.28) - shieldView.rotation.y) * shieldAlpha;
  shieldView.rotation.z += ((shieldBlocking ? 0 : 0.08) - shieldView.rotation.z) * shieldAlpha;
  shieldView.scale.setScalar(shieldView.scale.x + ((shieldBlocking ? 0.95 : 0.72) - shieldView.scale.x) * shieldAlpha);
  offhandView.visible = Boolean(offhand && offhand.id !== 'shield') && state.gameStarted && !state.paused && !state.modal;
  shieldView.visible = shieldActive && state.gameStarted && !state.paused && !state.modal;
  renderer.render(scene, camera);
}

function initialize() {
  bindEvents();
  ui.seedInput.value = randomSeed();
  refreshSaveButton();
  refreshHotbar();
  setTimeout(() => {
    try {
      createWorld(ui.seedInput.value, 'survival', null, true);
      ui.loading.classList.add('fade-out');
      ui.start.classList.remove('hidden');
      setTimeout(() => ui.loading.classList.add('hidden'), 500);
    } catch (error) {
      ui.loadingText.textContent = `世界生成失败：${error.message}`;
      console.error(error);
    }
  }, 80);
  animate();
}

initialize();
const hubEntry = new URLSearchParams(location.search).get('entry');
if (hubEntry === 'new' || hubEntry === 'resume') {
  setTimeout(() => {
    if (hubEntry === 'new') {
      createWorld(randomSeed(), 'survival', null, false);
      enterWorld();
    } else {
      const library = loadWorldLibrary(localStorage);
      if (library.lastPlayedId) loadWorldById(library.lastPlayedId);
      else { createWorld(randomSeed(), 'survival', null, false); enterWorld(); }
    }
  }, 180);
}
