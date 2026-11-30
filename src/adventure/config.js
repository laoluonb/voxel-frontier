export const MAP_ID = 'abandoned-mine-line';
export const MAP_VERSION = 1;
export const ROUTE_THEME_VERSION = 1;
export const EXPEDITION_MAPS = Object.freeze({
  mine_line: {
    id: 'mine_line', name: '废弃矿运线', tag: '标准远征', description: '铁路、水闸矿洞与装卸站，完整体验矿运线。', color: '#e7c56f', levelOffset: 0, enemyMix: null, finalBoss: null,
    environment: { daySky: '#bbd9dd', nightSky: '#253952', dayFog: '#c5dde0', nightFog: '#405673', groundLight: '#665744', exposure: 1.04 },
    hero: ['第一章 · 废弃矿运线', '矿灯熄灭之后，<br><em>铁轨仍在等你。</em>', '补给营地 · 松影林地 · 旧石料场 · 水闸矿洞 · 装卸站'],
  },
  woodland: {
    id: 'woodland', name: '松影林地', tag: '林地路线', description: '穿越密林、浅池与露天林谷，巡轨者和华子橙镇守路线。', color: '#83d6bd', levelOffset: 1, enemyMix: 'rail_patrol', finalBoss: 'hanako', landmark: 'woodland',
    environment: { daySky: '#91b59b', nightSky: '#172e2a', dayFog: '#b4c9aa', nightFog: '#334f46', groundLight: '#34513b', exposure: 1.02 },
    hero: ['林地路线 · 松影林地', '松风穿过旧轨，<br><em>林谷深处有人等候。</em>', '密林营地 · 松林栈道 · 浅池营地 · 沉林矿谷 · 林间货场'],
    zones: { railway: ['松林栈道', '林地'], mine: ['沉林矿谷', '露天矿谷'], dock: ['林间货场', '林地'] },
    encounters: {
      camp: [['rail_walker', -7.5, 61, 15.5], ['rail_walker', 7.5, 61, 15.5]],
      rail_a: [['rail_walker', 0.5, 61, 24.5], ['rail_walker', -2.5, 61, 30.5], ['rail_walker', 2.5, 61, 35.5]],
      rail_b: [['rail_walker', 0.5, 61, 49.5], ['dock_brute', 2.5, 61, 64.5], ['rail_walker', -2.5, 61, 55.5]],
      mine: [['gate_warden', -1.5, 54, 96.5], ['rail_walker', 2.5, 54, 100.5], ['gate_warden', -2.5, 54, 101.5]],
      dock: [['dock_brute', -7.5, 59, 118.5], ['dock_brute', 7.5, 59, 121.5], ['rail_walker', 0.5, 59, 124.5]],
    },
  },
  quarry: {
    id: 'quarry', name: '旧石料场', tag: '高危路线', description: '裸露岩层、阶梯矿坑与石场吊架，守卫和巨像盘踞其中。', color: '#c39af2', levelOffset: 2, enemyMix: 'gate_wardens', finalBoss: 'colossus', landmark: 'quarry',
    environment: { daySky: '#c2b39a', nightSky: '#292a35', dayFog: '#d0c1a7', nightFog: '#4b4955', groundLight: '#5d5348', exposure: 0.98 },
    hero: ['高危路线 · 旧石料场', '岩层已经挖空，<br><em>巨像仍在采场深处。</em>', '采石营地 · 石场运输线 · 露天矿坑 · 阶梯岩壁 · 石场装卸台'],
    zones: { railway: ['石场运输线', '采场'], mine: ['露天矿坑', '下层采场'], dock: ['石场装卸台', '采场'] },
    encounters: {
      camp: [['gate_warden', -7.5, 61, 15.5], ['dock_brute', 7.5, 61, 15.5]],
      rail_a: [['gate_warden', 0.5, 61, 24.5], ['dock_brute', -2.5, 61, 30.5], ['gate_warden', 2.5, 61, 35.5]],
      rail_b: [['dock_brute', 0.5, 61, 49.5], ['gate_warden', 2.5, 61, 64.5], ['dock_brute', -2.5, 61, 55.5]],
      mine: [['dock_brute', -1.5, 54, 96.5], ['gate_warden', 2.5, 54, 100.5], ['dock_brute', -2.5, 54, 101.5]],
      dock: [['dock_brute', -7.5, 59, 118.5], ['gate_warden', 7.5, 59, 121.5], ['dock_brute', 0.5, 59, 124.5]],
    },
  },
});
export const EASY_MODE = true;
export const SAFE_ZONE = Object.freeze({ minX: -12, maxX: 12, minZ: -18, maxZ: 12 });
export function isSafeZone(x, z) {
  return x >= SAFE_ZONE.minX && x <= SAFE_ZONE.maxX && z >= SAFE_ZONE.minZ && z <= SAFE_ZONE.maxZ;
}

export const CHARACTERS = Object.freeze({
  aolan: {
    id: 'aolan', name: '岚砾', title: '岩盾守卫', color: '#e7b45d',
    description: '剑盾控场。格挡后反击可冻结敌人。',
    skill: 'guard', skillName: '碎岩盾击', cooldown: 7,
    maxHp: 140, speed: 5.2, startingWeapon: 'iron_sword',
  },
  yuxia: {
    id: 'yuxia', name: '羽夏', title: '疾风游侠', color: '#72c6b2',
    description: '弓与机动。闪避后下一次普攻贯穿。',
    skill: 'dash', skillName: '风行闪步', cooldown: 5,
    maxHp: 105, speed: 6.4, startingWeapon: 'bow',
  },
  liji: {
    id: 'liji', name: '璃机', title: '晶石医师', color: '#c79be8',
    description: '治疗支援。溢出治疗转化为护盾。',
    skill: 'heal', skillName: '急救晶束', cooldown: 9,
    maxHp: 115, speed: 5.6, startingWeapon: 'crystal_pistol',
  },
});

export const WEAPONS = Object.freeze({
  iron_sword: { id: 'iron_sword', name: '铁剑', kind: 'melee', damage: 24, range: 3.4, cooldown: 0.42, color: '#d5dde0' },
  bow: { id: 'bow', name: '短弓', kind: 'bow', damage: 26, range: 28, cooldown: 0.65, draw: 0.32, color: '#b78b55' },
  crystal_pistol: { id: 'crystal_pistol', name: '晶石手炮', kind: 'gun', damage: 21, range: 32, cooldown: 0.3, magazine: 8, reload: 1.25, color: '#79d9d1' },
  crystal_rifle: { id: 'crystal_rifle', name: '连发晶枪', kind: 'gun', damage: 15, range: 36, cooldown: 0.16, magazine: 18, reload: 1.7, pierce: 1, color: '#a48bea' },
  shield: { id: 'shield', name: '盾牌', kind: 'shield', color: '#8b969a' },
});

export const UPGRADES = Object.freeze([
  { id: 'sharpened_edge', name: '磨砺刃口', text: '近战伤害提高 22%。', tags: ['melee'], maxRank: 3, apply: (run) => { run.statsMods.meleeDamage += 0.22; } },
  { id: 'piercing_shot', name: '贯穿晶弹', text: '枪械与箭矢额外贯穿 1 个敌人。', tags: ['ranged'], maxRank: 2, apply: (run) => { run.statsMods.pierce += 1; } },
  { id: 'quick_hands', name: '快手装填', text: '装填速度提高 25%。', tags: ['gun'], maxRank: 2, apply: (run) => { run.statsMods.reloadSpeed += 0.25; } },
  { id: 'deep_reserve', name: '深层弹仓', text: '晶石备用弹增加 24 发。', tags: ['gun'], maxRank: 3, apply: (run) => { run.ammoReserve += 24; } },
  { id: 'counter_frost', name: '凝霜反击', text: '格挡后的下一次反击冻结敌人。', tags: ['guard'], maxRank: 1, apply: (run) => { run.flags.counterFrost = true; } },
  { id: 'phantom_step', name: '幻影步伐', text: '闪避后的下一次普攻贯穿。', tags: ['dash'], maxRank: 1, apply: (run) => { run.flags.dashPierce = true; } },
  { id: 'overflow_care', name: '盈满生命', text: '溢出治疗转化为护盾。', tags: ['heal'], maxRank: 1, apply: (run) => { run.flags.overflowShield = true; } },
  { id: 'field_dressing', name: '战地包扎', text: '每次治疗多恢复 18 点生命。', tags: ['heal'], maxRank: 3, apply: (run) => { run.statsMods.healBonus += 18; } },
  { id: 'second_wind', name: '重整旗鼓', text: '最大生命提高 25 点，并立即恢复。', tags: ['defense'], maxRank: 3, apply: (run) => { run.maxHp += 25; run.hp = Math.min(run.maxHp, run.hp + 25); } },
  { id: 'quickened_pulse', name: '急速脉冲', text: '技能冷却缩短 18%。', tags: ['skill'], maxRank: 3, apply: (run) => { run.statsMods.cooldown -= 0.18; } },
  { id: 'crystal_echo', name: '晶石回响', text: '晶石武器伤害提高 18%。', tags: ['gun'], maxRank: 3, apply: (run) => { run.statsMods.crystalDamage += 0.18; } },
  { id: 'hunters_mark', name: '猎手印记', text: '对精英与 Boss 伤害提高 20%。', tags: ['boss'], maxRank: 2, apply: (run) => { run.statsMods.bossDamage += 0.2; } },
]);

export const TALENTS = Object.freeze({
  vitality: { id: 'vitality', name: '坚韧', text: '每级开局最大生命 +12。', maxRank: 3, cost: [1, 2, 3], unlock: null },
  power: { id: 'power', name: '锋芒', text: '每级开局伤害 +5%。', maxRank: 3, cost: [1, 2, 3], unlock: 'rifle_case', unlockRank: 2 },
  mobility: { id: 'mobility', name: '疾行', text: '每级移动速度 +4%；2 级后闪避冷却缩短 15%。', maxRank: 3, cost: [1, 2, 3], unlock: 'skill_dash', unlockRank: 2 },
  recovery: { id: 'recovery', name: '回响', text: '每级治疗与补给效果 +8%；2 级后额外携带 1 枚医疗晶。', maxRank: 3, cost: [1, 2, 3], unlock: 'field_med', unlockRank: 2 },
  fortune: { id: 'fortune', name: '拾遗', text: '每级金币获取 +10%；2 级后宝箱奖励提升。', maxRank: 3, cost: [1, 2, 3], unlock: 'lucky_cache', unlockRank: 2 },
});

export const ENCOUNTERS = Object.freeze({
  rail_walker: { name: '巡轨者', hp: 58, damage: 10, speed: 2.8, color: '#b75c4d' },
  gate_warden: { name: '水闸守卫', hp: 82, damage: 13, speed: 2.5, color: '#5f9c9d' },
  dock_brute: { name: '装卸站打手', hp: 96, damage: 15, speed: 2.7, color: '#c1844c' },
  elite_orange: { name: '橙晶精英', hp: 170, damage: 18, speed: 3.1, color: '#e58b3e', elite: true },
});

export const MERCHANT_STOCK = Object.freeze([
  { id: 'crystal_round', name: '晶石弹', count: 18, cost: 14, limit: 3 },
  { id: 'bread', name: '应急口粮', count: 3, cost: 10, limit: 2 },
  { id: 'medkit', name: '医疗晶', count: 2, cost: 18, limit: 2 },
  { id: 'bow', name: '短弓', count: 1, cost: 24, limit: 1, delivery: 'shared', durability: 385 },
  { id: 'iron_sword', name: '铁剑', count: 1, cost: 20, limit: 1, delivery: 'shared', durability: 251 },
  { id: 'shield', name: '盾牌', count: 1, cost: 16, limit: 1, delivery: 'shared', durability: 336 },
  { id: 'iron_helmet', name: '铁头盔', count: 1, cost: 22, limit: 1, delivery: 'shared', durability: 136 },
  { id: 'iron_chestplate', name: '铁胸甲', count: 1, cost: 30, limit: 1, delivery: 'shared', durability: 241 },
  { id: 'iron_leggings', name: '铁护腿', count: 1, cost: 26, limit: 1, delivery: 'shared', durability: 196 },
  { id: 'iron_boots', name: '铁靴子', count: 1, cost: 18, limit: 1, delivery: 'shared', durability: 197 },
  { id: 'rifle_case', name: '连发晶枪', count: 1, cost: 55, limit: 1, unlock: 'rifle_case' },
]);

export const ZONES = Object.freeze([
  { id: 'camp', name: '补给营地', floor: '安全区', color: '#d6b96d' },
  { id: 'railway', name: '废弃铁路', floor: '地表', color: '#9aa6a8' },
  { id: 'mine', name: '水闸矿洞', floor: '下层', color: '#69b7b2' },
  { id: 'dock', name: '废弃装卸站', floor: '码头层', color: '#e28a4b' },
]);
