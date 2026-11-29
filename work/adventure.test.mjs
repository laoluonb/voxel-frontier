import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BossController } from '../src/adventure/boss.js';
import { CombatSystem } from '../src/adventure/combat.js';
import { WEAPONS } from '../src/adventure/config.js';
import { BLOCK } from '../src/adventure/voxel.js';
import { Rng } from '../src/adventure/rng.js';
import { createMeta, createRun, restoreMeta, restoreRun, rollUpgradeOffers, chooseUpgrade, settleRun, spendTalent, getUnlocks, clearRoom, buyItem } from '../src/adventure/run.js';

const first = new Rng('same-seed');
const second = new Rng('same-seed');
assert.deepEqual(Array.from({ length: 20 }, () => first.next('layout')), Array.from({ length: 20 }, () => second.next('layout')));
const restoredRng = Rng.restore(JSON.parse(JSON.stringify(first)));
assert.equal(restoredRng.next('layout'), first.next('layout'));

const meta = createMeta();
const run = createRun('aolan', meta, 'chapter-seed');
assert.equal(run.status, 'active');
assert.equal(run.mapId, 'abandoned-mine-line');
assert.equal(run.layout.chests.length, 4);
assert.equal(run.weapons.crystal_rifle.magazine, 0, 'zero-talent runs keep the rifle as a permanent-unlock reward');
const restored = restoreRun(JSON.parse(JSON.stringify(run)));
assert.equal(restored.id, run.id);
assert.deepEqual(restored.layout, run.layout);
rollUpgradeOffers(restored, 'rail_a');
const pending = JSON.stringify(restored.pendingReward);
assert.equal(JSON.stringify(restoreRun(JSON.parse(JSON.stringify(restored))).pendingReward), pending, 'refresh cannot reroll a pending reward');
const picked = chooseUpgrade(restored, 0);
assert.equal(picked.ok, true);
assert.equal(restored.pendingReward, null);
assert.equal(restored.upgrades.length, 1);
assert.equal(clearRoom(restored, 'rail_b').ok, true);
assert.equal(clearRoom(restored, 'rail_b').ok, false, 'a room cannot grant repeated clear rewards');
assert.ok(restored.pendingReward, 'clearing a new room creates a persisted offer');

meta.talentPoints = 20;
assert.equal(spendTalent(meta, 'power').ok, true);
assert.equal(spendTalent(meta, 'power').ok, true);
assert.ok(getUnlocks(meta).has('rifle_case'), 'two ranks unlock the merchant rifle supply');
const restoredMeta = restoreMeta(JSON.parse(JSON.stringify(meta)));
assert.deepEqual(restoredMeta.talents, meta.talents);
assert.deepEqual(restoredMeta.unlocks, meta.unlocks);

restored.status = 'victory';
restored.progress.clearedRooms = ['camp', 'rail_a', 'rail_b', 'mine', 'dock'];
restored.stats.elites = 1;
const settlement = settleRun(restored, meta);
assert.equal(settlement.ok, true);
const points = meta.talentPoints;
const repeat = settleRun(restored, meta);
assert.equal(repeat.alreadySettled, true);
assert.equal(meta.talentPoints, points, 'settlement is idempotent');
assert.equal(meta.lifetime.wins, 1);
const interruptedMeta = createMeta();
interruptedMeta.lastSettlementId = restored.settlement.id;
const interruptedPoints = interruptedMeta.talentPoints;
assert.equal(settleRun(restored, interruptedMeta).alreadySettled, true);
assert.equal(interruptedMeta.talentPoints, interruptedPoints, 'meta-first settlement guard prevents duplicate awards after interrupted writes');

const shopRun = createRun('aolan', createMeta(), 'shop-seed');
shopRun.coins = 100;
shopRun.layout.merchantStock = ['crystal_round', 'bread', 'medkit'];
const purchase = buyItem(shopRun, 'crystal_round', createMeta());
assert.equal(purchase.ok, true);
assert.equal(shopRun.merchantPurchases.crystal_round, 1);
assert.equal(restoreRun(JSON.parse(JSON.stringify(shopRun))).merchantPurchases.crystal_round, 1);

const fakeWorld = {
  getBlock: () => BLOCK.RAIL,
  setRawBlock() {}, recordEdit() {}, rebuildChunk() {},
  chunkKey: (cx, cz) => `${cx},${cz}`, chunkCoords: (x, z) => [Math.floor(x / 16), Math.floor(z / 16)],
};
let bossDamage = 0;
const boss = new BossController(new THREE.Scene(), fakeWorld, { onDamage: () => { bossDamage++; }, toast() {} });
boss.spawn('shift_lanes', 'colossus');
boss.attackIndex = 3; boss.timer = 0; boss.phase = 2;
boss.update(0.016, { position: new THREE.Vector3(0, 59, 118) });
assert.equal(boss.activeLane, 6, 'lane variation changes the safe rail');
boss.state = 'rail-charge'; boss.group.position.set(0, 59, 120); boss.railHit = false;
const railPlayer = { position: new THREE.Vector3(0, 59, 120) };
boss.update(0.016, railPlayer); boss.update(0.016, railPlayer);
assert.equal(bossDamage, 1, 'a rail charge damages at most once');

const reloadRun = createRun('liji', createMeta(), 'reload-seed');
reloadRun.weapons.crystal_pistol.magazine = 7;
const combat = new CombatSystem(new THREE.Scene(), fakeWorld);
assert.equal(combat.reload(reloadRun), true);
reloadRun.weaponId = 'crystal_rifle';
reloadRun.rifleOwned = true;
reloadRun.weapons.crystal_rifle.magazine = WEAPONS.crystal_rifle.magazine;
combat.update(1.3, { position: new THREE.Vector3() }, new THREE.PerspectiveCamera(), reloadRun);
assert.equal(reloadRun.weapons.crystal_pistol.magazine, WEAPONS.crystal_pistol.magazine, 'reload completes the original gun after swapping');
assert.equal(reloadRun.weapons.crystal_rifle.magazine, WEAPONS.crystal_rifle.magazine, 'switching guns does not partially reload the new gun');
console.log('Adventure tests passed: deterministic layout, persisted rewards, room clears, talent unlocks, merchant limits, boss lanes and idempotent settlement.');
