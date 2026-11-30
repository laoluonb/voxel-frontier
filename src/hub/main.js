import * as THREE from 'three';
import { HubWorld, HUB_NPCS } from './world.js';
import { loadHub, survivalMaterials, exchangeMaterial, recycleItem, RECYCLE_PRICES, bankRunCoins, recoverHubTransaction } from './state.js';
import { loadWorldLibrary, getWorldSave } from '../saves.js';
import { CHARACTERS, EXPEDITION_MAPS } from '../adventure/config.js';
import { clearRun, hasContinueRun, loadRun, loadMeta, saveRun } from '../adventure/persistence.js';
import { loadSharedInventory, countSharedItem } from '../shared-inventory.js';
import { renderSharedInventory } from '../shared-inventory-ui.js';
import '../hub.css';

const $ = (selector) => document.querySelector(selector);
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const scene = new THREE.Scene();
scene.background = new THREE.Color('#9fc7d8');
scene.fog = new THREE.Fog('#9fc7d8', 38, 95);
const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.08, 160);
camera.rotation.order = 'YXZ';
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
$('#hub-canvas').appendChild(renderer.domElement);
scene.add(new THREE.HemisphereLight('#e7f4ff', '#4b5545', 2.2));
const sun = new THREE.DirectionalLight('#ffe3ad', 2.4); sun.position.set(28, 65, 18); scene.add(sun);
const world = new HubWorld(scene);
const player = { position: world.getSpawn(), velocityY: 0, grounded: false, yaw: 0, pitch: -0.08 };
world.updateChunks(player.position, true);
const keys = new Set();
const npcs = [];
let modalOpen = false;
let activeNpc = null;
let merchantTab = 'build';
const merchantSelection = {};
let merchantRecycleQuantity = 1;
let selectedCharacter = localStorage.getItem('voxel-frontier-selected-character-v1') || 'aolan';
if (!CHARACTERS[selectedCharacter]) selectedCharacter = 'aolan';
let selectedMap = localStorage.getItem('voxel-frontier-selected-map-v1') || 'mine_line';
if (!EXPEDITION_MAPS[selectedMap]) selectedMap = 'mine_line';
let sceneMode = 'landing';
let pointerLockAt = 0;
const clock = new THREE.Clock();

function makeLabel(text, color) {
  const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'rgba(12,20,18,.88)'; ctx.fillRect(8, 8, 496, 112);
  ctx.strokeStyle = color; ctx.lineWidth = 6; ctx.strokeRect(8, 8, 496, 112);
  ctx.fillStyle = '#fff7df'; ctx.font = 'bold 48px "Microsoft YaHei", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, 256, 66);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: true }));
  sprite.scale.set(3.6, 0.9, 1); sprite.position.y = 3.25;
  return sprite;
}

function makeNpc(id, definition) {
  const group = new THREE.Group();
  const material = new THREE.MeshLambertMaterial({ color: definition.color });
  const dark = new THREE.MeshLambertMaterial({ color: new THREE.Color(definition.color).multiplyScalar(0.55) });
  const skin = new THREE.MeshLambertMaterial({ color: '#d5aa83' });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.1, 0.46), material); body.position.y = 1.15;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.56, 0.56), skin); head.position.y = 1.98;
  const left = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.62, 0.24), dark); left.position.set(-0.2, 0.31, 0);
  const right = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.62, 0.24), dark); right.position.set(0.2, 0.31, 0);
  group.add(body, head, left, right, makeLabel(definition.name, definition.color));
  group.position.set(definition.x, definition.y, definition.z);
  scene.add(group);
  npcs.push({ id, definition, group, position: group.position });
}

Object.entries(HUB_NPCS).forEach(([id, definition]) => makeNpc(id, definition));

function updateCamera() {
  camera.position.set(player.position.x, player.position.y + 1.62, player.position.z);
  camera.rotation.set(player.pitch, player.yaw, 0, 'YXZ');
}

function hasGroundSupport(x, y, z) {
  for (const [dx, dz] of [[0, 0], [-0.29, -0.29], [-0.29, 0.29], [0.29, -0.29], [0.29, 0.29]]) {
    if (world.blocksMovement(Math.floor(x + dx), Math.floor(y - 0.06), Math.floor(z + dz))) return true;
  }
  return false;
}

function updatePlayer(delta) {
  if (modalOpen || sceneMode !== 'hub') return;
  const speed = keys.has('ControlLeft') ? 7.2 : keys.has('ShiftLeft') ? 2.2 : 5;
  const forward = Number(keys.has('KeyW')) - Number(keys.has('KeyS'));
  const side = Number(keys.has('KeyD')) - Number(keys.has('KeyA'));
  const direction = new THREE.Vector3(-Math.sin(player.yaw) * forward + Math.cos(player.yaw) * side, 0, -Math.cos(player.yaw) * forward - Math.sin(player.yaw) * side);
  if (direction.lengthSq()) direction.normalize().multiplyScalar(speed * delta);
  const nextX = player.position.x + direction.x, nextZ = player.position.z + direction.z;
  if (world.canPlayerFit(nextX, player.position.y, player.position.z)) player.position.x = nextX;
  if (world.canPlayerFit(player.position.x, player.position.y, nextZ)) player.position.z = nextZ;
  if (keys.has('Space') && player.grounded) { player.velocityY = 7.2; player.grounded = false; keys.delete('Space'); }
  if (player.grounded && player.velocityY <= 0 && hasGroundSupport(player.position.x, player.position.y, player.position.z)) {
    player.position.y = Math.floor(player.position.y - 0.06) + 1;
    player.velocityY = 0;
    return;
  }
  player.grounded = false;
  player.velocityY = Math.max(-32, player.velocityY - 18 * delta);
  const nextY = player.position.y + player.velocityY * delta;
  if (world.canPlayerFit(player.position.x, nextY, player.position.z)) { player.position.y = nextY; return; }
  if (player.velocityY < 0) {
    player.position.y = Math.floor(nextY) + 1;
    player.velocityY = 0;
    player.grounded = true;
  } else player.velocityY = 0;
}

function nearestNpc() {
  let nearest = null;
  for (const npc of npcs) {
    const distance = Math.hypot(player.position.x - npc.position.x, player.position.z - npc.position.z);
    if (distance < 4.2 && Math.abs(player.position.y - npc.position.y) < 5 && (!nearest || distance < nearest.distance)) nearest = { npc, distance };
  }
  return nearest?.npc || null;
}

function updatePrompt() {
  activeNpc = nearestNpc();
  if (modalOpen) $('#hub-prompt').classList.add('hidden');
  else if (activeNpc) {
    $('#hub-prompt').classList.remove('hidden');
    $('#hub-prompt').textContent = activeNpc.id === 'guide' ? 'E · 进入生存世界' : `E · 与${activeNpc.definition.name}交谈`;
  } else {
    $('#hub-prompt').classList.remove('hidden');
    $('#hub-prompt').textContent = 'E · 打开共享背包';
  }
  $('#hub-coords').textContent = `${Math.floor(player.position.x)} / ${Math.floor(player.position.y)} / ${Math.floor(player.position.z)}`;
}

function openModal(title, body) {
  $('#hub-modal-title').textContent = title;
  $('#hub-modal-body').innerHTML = body;
  $('#hub-modal .hub-card').classList.remove('inventory-card', 'merchant-card');
  $('#hub-modal').classList.remove('hidden');
  modalOpen = true;
  if (document.pointerLockElement) document.exitPointerLock();
}

function closeModal() {
  $('#hub-modal').classList.add('hidden');
  modalOpen = false;
}

async function showInventory() {
  let ITEMS, getItemIcon;
  try { ({ ITEMS, getItemIcon } = await import('../items.js')); }
  catch {
    openModal('共享背包', '<p>背包读取失败，请刷新页面后重试。</p><button data-hub="close" class="primary">关闭</button>');
    return;
  }
  const inventory = loadSharedInventory();
  openModal('共享背包', '<p>生存与远征共用此背包，主城内可随时查看。</p><div id="hub-inventory-grid"></div><div class="hub-actions"><button data-hub="close" class="primary">关闭背包</button></div>');
  $('#hub-modal .hub-card').classList.add('inventory-card');
  renderSharedInventory($('#hub-inventory-grid'), inventory, ITEMS, getItemIcon);
}

function worldSummary() {
  const library = loadWorldLibrary();
  if (!library.lastPlayedId) return null;
  const save = getWorldSave(localStorage, library.lastPlayedId);
  return save ? { id: library.lastPlayedId, save } : null;
}

function characterStats(characterId) {
  const character = CHARACTERS[characterId] || CHARACTERS.aolan;
  const meta = loadMeta();
  const maxHp = character.maxHp + (meta.talents?.vitality || 0) * 12;
  const speed = character.speed * (1 + (meta.talents?.mobility || 0) * 0.04);
  const cooldown = character.cooldown * (character.skill === 'dash' && (meta.talents?.mobility || 0) >= 2 ? 0.85 : 1);
  return { character, maxHp, speed, cooldown };
}

function renderLandingCharacters() {
  $('#landing-character-cards').innerHTML = Object.values(CHARACTERS).map((character) => {
    const stats = characterStats(character.id);
    return `<button type="button" data-character="${character.id}" aria-pressed="${character.id === selectedCharacter}" style="--character:${character.color}"><span>${character.title}</span><strong>${character.name}</strong><small>${stats.maxHp} HP · 移速 ${stats.speed.toFixed(1)}</small><b>${character.skillName} · ${stats.cooldown}s</b></button>`;
  }).join('');
}

function updateCharacterHud() {
  const { character, maxHp, speed, cooldown } = characterStats(selectedCharacter);
  $('#hub-character-name').textContent = character.name;
  $('#hub-character-title').textContent = character.title;
  $('#hub-health-text').textContent = `${maxHp} / ${maxHp}`;
  $('#hub-health-fill').style.width = '100%';
  $('#hub-character-speed').textContent = `移速 ${speed.toFixed(1)}`;
  $('#hub-character-skill').textContent = `${character.skillName} · ${cooldown}s`;
}

function selectCharacter(characterId) {
  if (!CHARACTERS[characterId]) return;
  selectedCharacter = characterId;
  localStorage.setItem('voxel-frontier-selected-character-v1', selectedCharacter);
  renderLandingCharacters();
  updateCharacterHud();
}

function selectMap(mapId) {
  if (!EXPEDITION_MAPS[mapId]) return;
  selectedMap = mapId;
  localStorage.setItem('voxel-frontier-selected-map-v1', selectedMap);
}

function showHubCharacterSelect() {
  const cards = Object.values(CHARACTERS).map((character) => `<button data-character="${character.id}" class="${selectedCharacter === character.id ? 'selected' : ''}"><strong>${character.name}</strong><span>${character.title}</span><small>${character.skillName}</small></button>`).join('');
  openModal('切换探索者', `<p>角色选择会同步到当前未结束远征。</p><div class="hub-characters">${cards}</div>`);
}

function selectExpeditionCharacter(characterId) {
  selectCharacter(characterId);
  const run = loadRun();
  if (run?.status === 'active') {
    const meta = loadMeta();
    const previousMax = run.maxHp || CHARACTERS[run.characterId].maxHp;
    run.characterId = characterId;
    run.maxHp = CHARACTERS[characterId].maxHp + (meta.talents?.vitality || 0) * 12;
    run.hp = Math.max(1, Math.min(run.maxHp, Math.round((run.hp || previousMax) / previousMax * run.maxHp)));
    run.weaponId = CHARACTERS[characterId].startingWeapon;
    run.cooldowns.fire = 0;
    run.reload = null;
    saveRun(run);
  }
  showHubCharacterSelect();
}

function refreshLanding() {
  const activeRun = loadRun();
  renderLandingCharacters();
  updateCharacterHud();
  const current = worldSummary();
  $('#survival-status').textContent = current ? `种子 ${current.save.seed} · 第 ${current.save.day} 天` : '尚未创建世界';
  const survivalButton = document.querySelector('[data-landing="survival"]');
  survivalButton.textContent = current ? '继续生存' : '创建世界';
  const continuing = hasContinueRun();
  $('#expedition-status').textContent = continuing
    ? `远征进行中 · ${CHARACTERS[activeRun?.characterId]?.name || '当前角色'}`
    : '尚未开始远征';
  document.querySelector('[data-landing="expedition"]').textContent = continuing ? '继续远征' : '查看远征';
}

function enterHub() {
  sceneMode = 'hub';
  keys.clear();
  $('#landing-screen').classList.add('hidden');
  $('#hub-ui').classList.remove('hidden');
  player.position.copy(world.getSpawn()); player.yaw = 0; player.pitch = -0.08; player.velocityY = 0; player.grounded = false;
  world.updateChunks(player.position, true);
  updateCharacterHud(); updateCamera(); updatePrompt();
}

async function showMerchant() {
  const { getItemIcon, ITEMS } = await import('../items.js');
  const materials = survivalMaterials();
  const hub = loadHub();
  const inventory = loadSharedInventory();
  const itemInfo = {
    log: { name: '原木', color: '#9b6a3e' },
    planks: { name: '木板', color: '#b68a55' },
    stone: { name: '石头', color: '#85898b' },
    bread: { name: '面包', color: '#c99349' },
    iron_ore: { name: '铁矿', color: '#b8b3aa' },
    crystal_round: { name: '晶石弹', color: '#79e4dc' },
    diamond: { name: '晶矿', color: '#54d7cf' },
    medkit: { name: '医疗晶', color: '#83d6bd' },
    relic_fragment: { name: '遗迹碎片', color: '#c39af2' },
    bow: { name: '短弓', color: '#b78b55' },
    iron_sword: { name: '铁剑', color: '#d1d9db' },
    shield: { name: '盾牌', color: '#9a7046' },
    iron_helmet: { name: '铁头盔', color: '#c8d0d2' },
    iron_chestplate: { name: '铁胸甲', color: '#c8d0d2' },
    iron_leggings: { name: '铁护腿', color: '#c8d0d2' },
    iron_boots: { name: '铁靴子', color: '#c8d0d2' },
  };
  const groups = [
    {
      key: 'build', title: '建造材料',
      recipes: [{ id: 'log', inputId: 'log', outputId: 'planks', have: materials.log, need: 1, amount: 4, cost: 6, description: '把原木加工成建造用木板，适合补充基地和远征建造资源。' }],
    },
    {
      key: 'combat', title: '战斗补给',
      recipes: [
        { id: 'iron_ore', inputId: 'iron_ore', outputId: 'crystal_round', have: materials.iron_ore, need: 2, amount: 12, cost: 14, description: '为晶石手炮和连发晶枪补充弹药。' },
        { id: 'diamond', inputId: 'diamond', outputId: 'medkit', have: materials.diamond, need: 1, amount: 1, cost: 18, description: '合成可在远征中恢复生命的医疗晶。' },
      ],
    },
    {
      key: 'gear', title: '武器与装备',
      recipes: [
        { id: 'bow', inputId: 'log', outputId: 'bow', have: materials.log, need: 4, amount: 1, cost: 24, description: '购买短弓，进入共享背包，可立即装备。' },
        { id: 'iron_sword', inputId: 'iron_ore', outputId: 'iron_sword', have: materials.iron_ore, need: 3, amount: 1, cost: 20, description: '购买铁剑，进入共享背包。' },
        { id: 'shield', inputId: 'iron_ore', outputId: 'shield', have: materials.iron_ore, need: 2, amount: 1, cost: 16, description: '购买盾牌，进入共享背包，可放入副手。' },
        { id: 'iron_helmet', inputId: 'iron_ore', outputId: 'iron_helmet', have: materials.iron_ore, need: 3, amount: 1, cost: 22, description: '购买铁头盔，进入共享背包。' },
        { id: 'iron_chestplate', inputId: 'iron_ore', outputId: 'iron_chestplate', have: materials.iron_ore, need: 5, amount: 1, cost: 30, description: '购买铁胸甲，进入共享背包。' },
        { id: 'iron_leggings', inputId: 'iron_ore', outputId: 'iron_leggings', have: materials.iron_ore, need: 4, amount: 1, cost: 26, description: '购买铁护腿，进入共享背包。' },
        { id: 'iron_boots', inputId: 'iron_ore', outputId: 'iron_boots', have: materials.iron_ore, need: 2, amount: 1, cost: 18, description: '购买铁靴子，进入共享背包。' },
      ],
    },
    {
      key: 'relic', title: '遗迹兑换',
      recipes: [{ id: 'relic_fragment', inputId: 'relic_fragment', outputId: 'crystal_round', have: materials.relic_fragment, need: 3, amount: 18, cost: 20, description: '将远征获得的遗迹碎片换成大量晶石弹。' }],
    },
  ];
  const recycleEntries = Object.entries(RECYCLE_PRICES).filter(([id]) => countSharedItem(inventory, id) > 0);
  const tabs = [...groups.map(({ key, title, recipes }) => ({ key, title, count: recipes.length })), { key: 'recycle', title: '回收物品', count: recycleEntries.length }];
  if (!tabs.some((tab) => tab.key === merchantTab)) merchantTab = 'build';
  const activeTab = tabs.find((tab) => tab.key === merchantTab);
  const navigation = tabs.map((tab) => `<button data-merchant-tab="${tab.key}" class="${merchantTab === tab.key ? 'primary' : ''}"><span>${tab.title}</span><small>${tab.count}</small></button>`).join('');
  const group = groups.find((entry) => entry.key === merchantTab);
  const catalogIds = merchantTab === 'recycle' ? recycleEntries.map(([id]) => id) : group.recipes.map((recipe) => recipe.id);
  const selectedId = catalogIds.includes(merchantSelection[merchantTab]) ? merchantSelection[merchantTab] : catalogIds[0];
  merchantSelection[merchantTab] = selectedId;
  const catalog = catalogIds.map((id) => {
    if (merchantTab === 'recycle') {
      const item = itemInfo[id], count = countSharedItem(inventory, id);
      return `<button class="merchant-item ${id === selectedId ? 'selected' : ''}" data-merchant-item="${id}"><span class="merchant-item-tag">回收</span><img src="${getItemIcon(id, item)}" alt="" /><strong>${item.name}</strong><small>持有 ×${count}</small><b>◈ ${RECYCLE_PRICES[id]} / 个</b></button>`;
    }
    const recipe = group.recipes.find((entry) => entry.id === id);
    const output = itemInfo[recipe.outputId];
    return `<button class="merchant-item ${id === selectedId ? 'selected' : ''}" data-merchant-item="${id}"><span class="merchant-item-tag">${recipe.amount > 1 ? '补给' : '装备'}</span><img src="${getItemIcon(recipe.outputId, output)}" alt="" /><strong>${output.name}</strong><small>${itemInfo[recipe.inputId].name} ×${recipe.need}</small><b>◈ ${recipe.cost}</b></button>`;
  }).join('');
  let inspector = '<div class="merchant-empty"><strong>暂无商品</strong><p>当前分类没有可显示的物品。</p></div>';
  if (selectedId && merchantTab === 'recycle') {
    const item = itemInfo[selectedId], price = RECYCLE_PRICES[selectedId], count = countSharedItem(inventory, selectedId);
    merchantRecycleQuantity = clamp(Math.floor(Number(merchantRecycleQuantity) || 1), 1, count);
    inspector = `<div class="merchant-inspector-head"><span>回收 / RECYCLE</span><button data-hub="close" aria-label="关闭">×</button></div><div class="merchant-preview"><img src="${getItemIcon(selectedId, item)}" alt="" /></div><h3>${item.name}</h3><p>出售背包中的${item.name}，换取主城金币。</p><div class="merchant-stats"><div><span>持有数量</span><strong>${count}</strong></div><div><span>回收单价</span><strong>◈ ${price}</strong></div><div><span>预计收入</span><strong>◈ ${price * merchantRecycleQuantity}</strong></div></div><div class="merchant-quantity"><span>出售数量</span><button data-recycle-step="-1" ${merchantRecycleQuantity <= 1 ? 'disabled' : ''}>−</button><input type="number" min="1" max="${count}" value="${merchantRecycleQuantity}" data-recycle-quantity aria-label="出售数量" /><button data-recycle-step="1" ${merchantRecycleQuantity >= count ? 'disabled' : ''}>+</button></div><button data-recycle="${selectedId}" class="primary">回收出售 ×${merchantRecycleQuantity} · ◈${price * merchantRecycleQuantity}</button>`;
  } else if (selectedId) {
    const recipe = group.recipes.find((entry) => entry.id === selectedId);
    const input = itemInfo[recipe.inputId], output = itemInfo[recipe.outputId];
    const available = recipe.have >= recipe.need, canBuy = hub.coins >= recipe.cost;
    inspector = `<div class="merchant-inspector-head"><span>${activeTab.title} / SUPPLY</span><button data-hub="close" aria-label="关闭">×</button></div><div class="merchant-preview"><img src="${getItemIcon(recipe.outputId, output)}" alt="" /></div><h3>${output.name}</h3><p>${recipe.description}</p><div class="merchant-flow"><div><img src="${getItemIcon(recipe.inputId, input)}" alt="" /><span>${input.name} ×${recipe.need}</span></div><b>→</b><div><img src="${getItemIcon(recipe.outputId, output)}" alt="" /><span>${output.name} ×${recipe.amount}</span></div></div><div class="merchant-stats"><div><span>持有材料</span><strong>${recipe.have} / ${recipe.need}</strong></div><div><span>金币价格</span><strong>◈ ${recipe.cost}</strong></div><div><span>交付方式</span><strong>${['bow', 'iron_sword', 'shield', 'iron_helmet', 'iron_chestplate', 'iron_leggings', 'iron_boots'].includes(recipe.outputId) ? '共享背包' : '主城仓库'}</strong></div></div><div class="exchange-actions"><button data-exchange="${recipe.id}" class="${available ? 'primary' : ''}" ${available ? '' : 'disabled'}>材料兑换</button><button data-buy="${recipe.id}" class="${canBuy ? 'primary' : ''}" ${canBuy ? '' : 'disabled'}>金币购买 · ◈${recipe.cost}</button></div>`;
  }
  const loadout = [
    { label: '主手', stack: inventory.slots[inventory.selected] },
    { label: '副手', stack: inventory.offhand },
    ...inventory.armor.map((stack, index) => ({ label: ['头盔', '胸甲', '护腿', '靴子'][index], stack })),
  ].map(({ label, stack }) => `<div class="merchant-loadout-slot"><span>${label}</span>${stack ? `<img src="${getItemIcon(stack.id, itemInfo[stack.id])}" alt="" /><strong>${ITEMS[stack.id]?.name || itemInfo[stack.id]?.name || stack.id}</strong>` : '<small>未装备</small>'}</div>`).join('');
  openModal('兑换商 · 紫瑚', `<div class="merchant-header"><div><span>TACTICAL SUPPLY</span><h3>物资与装备商店</h3><p>左侧分类 · 中间选购 · 右侧详情</p></div><div class="merchant-wallet"><span>金币钱包</span><strong>◈ ${hub.coins}</strong></div></div><div class="merchant-layout"><aside class="merchant-categories"><span>装备分类</span>${navigation}</aside><main class="merchant-catalog"><header><strong>${activeTab.title}</strong><span>${catalogIds.length} 件商品</span></header><div class="merchant-grid">${catalog || '<div class="merchant-empty">没有可回收物品</div>'}</div><div class="merchant-warehouse"><strong>主城仓库</strong><span>木板 ${hub.warehouse.planks}</span><span>晶石弹 ${hub.warehouse.crystal_round}</span><span>医疗晶 ${hub.warehouse.medkit}</span></div></main><aside class="merchant-inspector">${inspector}</aside></div><footer class="merchant-footer"><div class="merchant-loadout">${loadout}</div><button data-hub="close" class="primary">完成配置 · ENTER</button></footer>`);
  $('#hub-modal .hub-card').classList.add('merchant-card');
}

function expeditionLevel(run) {
  const xp = (run?.stats?.kills || 0) * 20 + (run?.stats?.elites || 0) * 25 + (run?.progress?.hanakoDefeated ? 50 : 0);
  return [0, 40, 90, 150, 225, 315].filter((threshold) => xp >= threshold).length + (run?.levelOffset || 0);
}

function showExpedition() {
  const hub = loadHub();
  const continuing = hasContinueRun();
  const activeRun = continuing ? loadRun() : null;
  const maps = Object.values(EXPEDITION_MAPS).map((map) => `<button data-map="${map.id}" class="${selectedMap === map.id ? 'selected' : ''}" style="--map-color:${map.color}"><span>${map.tag}</span><strong>${map.name}</strong><small>${map.description}</small><b>基础难度 +${map.levelOffset}</b></button>`).join('');
  openModal('远征官 · 赫连', `<p>选择新远征的地图。敌人与 Boss 的血量、伤害会随玩家等级提升，高地路线额外提高基础难度；继续远征则保留当前地图。</p><div class="hub-maps">${maps}</div>${activeRun ? `<h3>当前远征</h3><p>${activeRun.routeName || '废弃矿运线'} · ${CHARACTERS[activeRun.characterId]?.name || '当前角色'} · 难度 Lv.${expeditionLevel(activeRun)}</p>` : ''}<h3>本次携带</h3><p>木板 ${hub.warehouse.planks} · 晶石弹 ${hub.warehouse.crystal_round} · 医疗晶 ${hub.warehouse.medkit}</p><div class="hub-actions">${continuing ? '<button data-hub="continue-pve" class="primary">继续未结束远征</button><button data-hub="abandon-pve">放弃并开新局</button>' : '<button data-hub="new-pve" class="primary">开始远征</button>'}<button data-hub="close">离开</button></div>`);
}

function showSettlement(data) {
  const won = data.outcome === 'victory';
  openModal(won ? '远征完成' : data.outcome === 'abandoned' ? '已放弃远征' : '远征失败', `<p>${won ? '最终 Boss 已被击败，永久奖励已结算。' : data.outcome === 'abandoned' ? '本局临时进度已清理。' : '你已在主城复活，本局临时进度已清理。'}</p><p>生存世界、主城仓库和永久天赋均保留。当前共享背包中的遗迹碎片：<b>${survivalMaterials().relic_fragment}</b>，可在兑换商处换取晶石弹。</p><button data-hub="close" class="primary">返回广场</button>`);
}

function enterScene(url) {
  closeModal();
  sceneMode = 'scene';
  $('#landing-screen').classList.add('hidden');
  const frame = $('#scene-frame');
  frame.classList.remove('hidden');
  $('#hub-ui').classList.add('hidden');
  $('#hub-canvas').classList.add('hidden');
  frame.src = url;
}

function returnToHub(data) {
  sceneMode = 'hub';
  $('#landing-screen').classList.add('hidden');
  const frame = $('#scene-frame');
  frame.classList.add('hidden');
  frame.removeAttribute('src');
  $('#hub-ui').classList.remove('hidden');
  $('#hub-canvas').classList.remove('hidden');
  player.position.copy(world.getSpawn()); player.yaw = 0; player.pitch = -0.08; player.velocityY = 0;
  world.updateChunks(player.position, true);
  if (data?.type === 'pve-end') showSettlement(data);
}

$('#landing-screen').addEventListener('click', (event) => {
  const character = event.target.closest('[data-character]')?.dataset.character;
  if (character) { selectCharacter(character); return; }
  const action = event.target.closest('[data-landing]')?.dataset.landing;
  if (action === 'enter') enterHub();
  else if (action === 'survival') enterScene(`./survival.html?entry=${worldSummary() ? 'resume' : 'new'}`);
  else if (action === 'expedition') {
    if (hasContinueRun()) enterScene('./pve.html?entry=expedition&action=continue');
    else { enterHub(); showExpedition(); }
  }
});

$('#hub-inventory-btn').addEventListener('click', showInventory);
$('#hub-character-change').addEventListener('click', showHubCharacterSelect);

$('#hub-modal').addEventListener('click', async (event) => {
  const exchange = event.target.closest('[data-exchange]')?.dataset.exchange;
  const purchase = event.target.closest('[data-buy]')?.dataset.buy;
  const recycle = event.target.closest('[data-recycle]')?.dataset.recycle;
  const category = event.target.closest('[data-merchant-tab]')?.dataset.merchantTab;
  const merchantItem = event.target.closest('[data-merchant-item]')?.dataset.merchantItem;
  const recycleStep = Number(event.target.closest('[data-recycle-step]')?.dataset.recycleStep || 0);
  const character = event.target.closest('[data-character]')?.dataset.character;
  const map = event.target.closest('[data-map]')?.dataset.map;
  const action = event.target.closest('[data-hub]')?.dataset.hub;
  if (merchantItem) {
    merchantSelection[merchantTab] = merchantItem;
    await showMerchant();
  } else if (category) {
    merchantTab = category;
    await showMerchant();
  } else if (recycleStep) {
    merchantRecycleQuantity = Math.max(1, merchantRecycleQuantity + recycleStep);
    await showMerchant();
  } else if (recycle) {
    const button = event.target.closest('[data-recycle]'); button.disabled = true;
    const result = await recycleItem(recycle, merchantRecycleQuantity);
    if (!result.ok) alert(result.reason);
    merchantRecycleQuantity = 1;
    await showMerchant();
  } else if (exchange || purchase) {
    const button = event.target.closest('[data-exchange], [data-buy]'); button.disabled = true;
    const result = await exchangeMaterial(exchange || purchase, purchase ? 'coins' : 'barter');
    if (!result.ok) alert(result.reason);
    await showMerchant();
  } else if (character) {
    selectExpeditionCharacter(character);
  } else if (map) {
    selectMap(map); showExpedition();
  } else if (action === 'close') closeModal();
  else if (action === 'survival') enterScene(`./survival.html?entry=${worldSummary() ? 'resume' : 'new'}`);
  else if (action === 'new-pve') { clearRun(); enterScene(`./pve.html?entry=expedition&action=new&character=${selectedCharacter}&map=${selectedMap}`); }
  else if (action === 'continue-pve') enterScene('./pve.html?entry=expedition&action=continue');
  else if (action === 'abandon-pve') openModal('放弃当前远征？', '<p>本局敌人、强化和临时装备会清理，生存世界与主城仓库保留。</p><div class="hub-actions"><button data-hub="confirm-abandon" class="primary">确认放弃并开新局</button><button data-hub="close">保留本局</button></div>');
  else if (action === 'confirm-abandon') {
    const run = loadRun();
    if (run) {
      const banked = await bankRunCoins(run.id, run.coins || 0);
      if (!banked.ok) { alert(banked.reason); return; }
    }
    clearRun(); enterScene(`./pve.html?entry=expedition&action=new&character=${selectedCharacter}&map=${selectedMap}`);
  }
});

$('#hub-modal').addEventListener('change', async (event) => {
  const select = event.target.closest('[data-merchant-select]');
  if (select) {
    merchantSelection[select.dataset.merchantSelect] = select.value;
    if (select.dataset.merchantSelect === 'recycle') merchantRecycleQuantity = 1;
    await showMerchant();
    return;
  }
  const quantity = event.target.closest('[data-recycle-quantity]');
  if (quantity) {
    merchantRecycleQuantity = Math.max(1, Math.floor(Number(quantity.value) || 1));
    await showMerchant();
  }
});

window.addEventListener('message', (event) => {
  if (event.data?.type === 'survival-return' || event.data?.type === 'pve-end') returnToHub(event.data);
});

recoverHubTransaction().then((result) => {
  if (!result.ok) openModal('仓库恢复未完成', `<p>${result.reason}</p><p>请保留当前页面并重试；系统不会重复扣除或发放物资。</p>`);
});

renderer.domElement.addEventListener('click', () => { if (sceneMode === 'hub' && !modalOpen && !document.pointerLockElement) renderer.domElement.requestPointerLock(); });
document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement === renderer.domElement) pointerLockAt = performance.now(); });
document.addEventListener('mousemove', (event) => {
  if (document.pointerLockElement !== renderer.domElement || modalOpen || sceneMode !== 'hub') return;
  if (performance.now() - pointerLockAt < 120) return;
  player.yaw -= clamp(event.movementX, -70, 70) * 0.0018;
  player.pitch = clamp(player.pitch - clamp(event.movementY, -70, 70) * 0.0018, -1.45, 1.45);
});
document.addEventListener('keydown', (event) => {
  if (event.code === 'Escape' && modalOpen) { closeModal(); return; }
  if (modalOpen || sceneMode !== 'hub') return;
  keys.add(event.code);
  if (event.repeat) return;
  if (event.code === 'KeyE') {
    if (activeNpc?.id === 'guide') enterScene(`./survival.html?entry=${worldSummary() ? 'resume' : 'new'}`);
    else if (activeNpc?.id === 'expedition') showExpedition();
    else if (activeNpc?.id === 'merchant') showMerchant();
    else showInventory();
  } else if (event.code === 'KeyB') showMerchant();
});
document.addEventListener('keyup', (event) => keys.delete(event.code));
window.addEventListener('blur', () => keys.clear());
window.addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

function animate() {
  requestAnimationFrame(animate);
  const delta = Math.min(clock.getDelta(), 0.05);
  if (sceneMode === 'landing') {
    const t = clock.elapsedTime;
    camera.position.set(8.5 + Math.sin(t * 0.07) * 1.4, 67.5, 20 + Math.cos(t * 0.05) * 1.2);
    camera.lookAt(0, 63, -4);
    renderer.render(scene, camera);
    return;
  }
  if (sceneMode === 'hub') {
    updatePlayer(delta); updateCamera(); updatePrompt();
    for (const npc of npcs) npc.group.rotation.y = Math.atan2(player.position.x - npc.position.x, player.position.z - npc.position.z);
    renderer.render(scene, camera);
  }
}

updateCamera();
refreshLanding();
$('#loading-screen').classList.add('hidden');
animate();
