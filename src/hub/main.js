import * as THREE from 'three';
import { HubWorld, HUB_NPCS } from './world.js';
import { loadHub, survivalMaterials, exchangeMaterial, recoverHubTransaction } from './state.js';
import { loadWorldLibrary, getWorldSave } from '../saves.js';
import { CHARACTERS } from '../adventure/config.js';
import { clearRun, hasContinueRun } from '../adventure/persistence.js';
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
let selectedCharacter = 'aolan';
let sceneMode = 'hub';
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
  $('#hub-prompt').classList.toggle('hidden', !activeNpc || modalOpen);
  if (activeNpc) $('#hub-prompt').textContent = `E · 与${activeNpc.definition.name}交谈`;
  $('#hub-coords').textContent = `${Math.floor(player.position.x)} / ${Math.floor(player.position.y)} / ${Math.floor(player.position.z)}`;
}

function openModal(title, body) {
  $('#hub-modal-title').textContent = title;
  $('#hub-modal-body').innerHTML = body;
  $('#hub-modal').classList.remove('hidden');
  modalOpen = true;
  if (document.pointerLockElement) document.exitPointerLock();
}

function closeModal() {
  $('#hub-modal').classList.add('hidden');
  modalOpen = false;
}

function worldSummary() {
  const library = loadWorldLibrary();
  if (!library.lastPlayedId) return null;
  const save = getWorldSave(localStorage, library.lastPlayedId);
  return save ? { id: library.lastPlayedId, save } : null;
}

function showGuide() {
  const current = worldSummary();
  openModal('生存向导 · 青禾', `<p>${current ? `你的生存世界已保存：种子 <b>${current.save.seed}</b>，第 <b>${current.save.day}</b> 天。回来时会从上次离开的位置继续。` : '首次进入会创建一个独立生存世界。种子地形、背包、建筑和昼夜都会保存，不会与远征存档混用。'}</p><p class="muted">旧版存档会继续保留，并自动迁移到独立世界槽；不会覆盖原数据。</p><div class="hub-actions"><button data-hub="survival" class="primary">${current ? '进入生存世界' : '创建并进入生存世界'}</button><button data-hub="close">离开</button></div>`);
}

function showMerchant() {
  const materials = survivalMaterials();
  const hub = loadHub();
  const recipes = [
    { id: 'log', name: '原木 → 木板', input: '原木', have: materials.log, need: 1, result: '木板 ×4' },
    { id: 'iron_ore', name: '铁矿 → 晶石弹', input: '铁矿', have: materials.iron_ore, need: 2, result: '晶石弹 ×12' },
    { id: 'diamond', name: '晶矿 → 医疗晶', input: '晶矿', have: materials.diamond, need: 1, result: '医疗晶 ×1' },
    { id: 'relic_fragment', name: '遗迹碎片 → 晶石弹', input: '遗迹碎片', have: materials.relic_fragment, need: 3, result: '晶石弹 ×18' },
  ];
  openModal('兑换商 · 紫瑚', `<p>生存与远征共用同一个背包；材料会直接从共享背包扣除，兑换产物进入主城仓库。</p><div class="hub-table">${recipes.map((recipe) => `<div><strong>${recipe.name}</strong><span>持有 ${recipe.input} ${recipe.have}/${recipe.need}</span><span>${recipe.result}</span><button data-exchange="${recipe.id}" ${recipe.have < recipe.need ? 'disabled' : ''}>${recipe.have < recipe.need ? '材料不足' : '兑换'}</button></div>`).join('')}</div><h3>主城仓库</h3><p>木板 ${hub.warehouse.planks} · 晶石弹 ${hub.warehouse.crystal_round} · 医疗晶 ${hub.warehouse.medkit}</p><button data-hub="close">离开</button>`);
}

function showExpedition() {
  const hub = loadHub();
  const continuing = hasContinueRun();
  openModal('远征官 · 赫连', `<p>基础装备免费提供。仓库物资只在新局出征时取用一次；继续本局不会重复发放。</p><div class="hub-characters">${Object.values(CHARACTERS).map((character) => `<button data-character="${character.id}" class="${selectedCharacter === character.id ? 'selected' : ''}"><strong>${character.name}</strong><span>${character.title}</span><small>${character.skillName}</small></button>`).join('')}</div><h3>本次携带</h3><p>木板 ${hub.warehouse.planks} · 晶石弹 ${hub.warehouse.crystal_round} · 医疗晶 ${hub.warehouse.medkit}</p><div class="hub-actions">${continuing ? '<button data-hub="continue-pve" class="primary">继续未结束远征</button><button data-hub="abandon-pve">放弃并开新局</button>' : '<button data-hub="new-pve" class="primary">开始远征</button>'}<button data-hub="close">离开</button></div>`);
}

function showSettlement(data) {
  const won = data.outcome === 'victory';
  openModal(won ? '远征完成' : data.outcome === 'abandoned' ? '已放弃远征' : '远征失败', `<p>${won ? '最终 Boss 已被击败，永久奖励已结算。' : data.outcome === 'abandoned' ? '本局临时进度已清理。' : '你已在主城复活，本局临时进度已清理。'}</p><p>生存世界、主城仓库和永久天赋均保留。当前共享背包中的遗迹碎片：<b>${survivalMaterials().relic_fragment}</b>，可在兑换商处换取晶石弹。</p><button data-hub="close" class="primary">返回广场</button>`);
}

function enterScene(url) {
  closeModal();
  sceneMode = 'scene';
  const frame = $('#scene-frame');
  frame.classList.remove('hidden');
  $('#hub-ui').classList.add('hidden');
  $('#hub-canvas').classList.add('hidden');
  frame.src = url;
}

function returnToHub(data) {
  sceneMode = 'hub';
  const frame = $('#scene-frame');
  frame.classList.add('hidden');
  frame.removeAttribute('src');
  $('#hub-ui').classList.remove('hidden');
  $('#hub-canvas').classList.remove('hidden');
  player.position.copy(world.getSpawn()); player.yaw = 0; player.pitch = -0.08; player.velocityY = 0;
  world.updateChunks(player.position, true);
  if (data?.type === 'pve-end') showSettlement(data);
}

$('#hub-modal').addEventListener('click', async (event) => {
  const exchange = event.target.closest('[data-exchange]')?.dataset.exchange;
  const character = event.target.closest('[data-character]')?.dataset.character;
  const action = event.target.closest('[data-hub]')?.dataset.hub;
  if (exchange) {
    const button = event.target.closest('[data-exchange]'); button.disabled = true;
    const result = await exchangeMaterial(exchange);
    if (!result.ok) alert(result.reason);
    showMerchant();
  } else if (character) {
    selectedCharacter = character; showExpedition();
  } else if (action === 'close') closeModal();
  else if (action === 'survival') enterScene(`./survival.html?entry=${worldSummary() ? 'resume' : 'new'}`);
  else if (action === 'new-pve') { clearRun(); enterScene(`./pve.html?entry=expedition&action=new&character=${selectedCharacter}`); }
  else if (action === 'continue-pve') enterScene('./pve.html?entry=expedition&action=continue');
  else if (action === 'abandon-pve') openModal('放弃当前远征？', '<p>本局敌人、强化和临时装备会清理，生存世界与主城仓库保留。</p><div class="hub-actions"><button data-hub="confirm-abandon" class="primary">确认放弃并开新局</button><button data-hub="close">保留本局</button></div>');
  else if (action === 'confirm-abandon') { clearRun(); enterScene(`./pve.html?entry=expedition&action=new&character=${selectedCharacter}`); }
});

window.addEventListener('message', (event) => {
  if (event.data?.type === 'survival-return' || event.data?.type === 'pve-end') returnToHub(event.data);
});

recoverHubTransaction().then((result) => {
  if (!result.ok) openModal('仓库恢复未完成', `<p>${result.reason}</p><p>请保留当前页面并重试；系统不会重复扣除或发放物资。</p>`);
});

renderer.domElement.addEventListener('click', () => { if (!modalOpen && !document.pointerLockElement) renderer.domElement.requestPointerLock(); });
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
  if (event.code === 'KeyE' && activeNpc) {
    if (activeNpc.id === 'guide') showGuide();
    else if (activeNpc.id === 'expedition') showExpedition();
    else showMerchant();
  }
});
document.addEventListener('keyup', (event) => keys.delete(event.code));
window.addEventListener('blur', () => keys.clear());
window.addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

function animate() {
  requestAnimationFrame(animate);
  const delta = Math.min(clock.getDelta(), 0.05);
  if (sceneMode === 'hub') {
    updatePlayer(delta); updateCamera(); updatePrompt();
    for (const npc of npcs) npc.group.rotation.y = Math.atan2(player.position.x - npc.position.x, player.position.z - npc.position.z);
    renderer.render(scene, camera);
  }
}

updateCamera();
$('#loading-screen').classList.add('hidden');
animate();
