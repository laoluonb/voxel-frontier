export const VILLAGER_PROFESSIONS = Object.freeze({
  farmer: { name: '农民', color: '#6f7f3e', description: '收购农作物，出售木板、火把与建筑方块。' },
  toolsmith: { name: '工具匠', color: '#6d7478', description: '收购煤炭和圆石，出售耐用的采矿与建造工具。' },
  librarian: { name: '图书管理员', color: '#795a45', description: '收购纸张原料，出售玻璃、红砖与装饰建材。' },
});

export const PROFESSION_KEYS = Object.freeze(Object.keys(VILLAGER_PROFESSIONS));

export const VILLAGER_OFFERS = Object.freeze({
  farmer: [
    { level: 1, input: { id: 'wheat', count: 18 }, output: { id: 'emerald', count: 1 }, stock: 6 },
    { level: 1, input: { id: 'emerald', count: 1 }, output: { id: 'planks', count: 4 }, stock: 8 },
    { level: 2, input: { id: 'emerald', count: 3 }, output: { id: 'crafting_table', count: 1 }, stock: 3 },
    { level: 3, input: { id: 'emerald', count: 2 }, output: { id: 'torch', count: 8 }, stock: 5 },
    { level: 4, input: { id: 'emerald', count: 4 }, output: { id: 'stone_bricks', count: 8 }, stock: 4 },
  ],
  toolsmith: [
    { level: 1, input: { id: 'coal', count: 16 }, output: { id: 'emerald', count: 1 }, stock: 6 },
    { level: 1, input: { id: 'cobblestone', count: 24 }, output: { id: 'emerald', count: 1 }, stock: 6 },
    { level: 2, input: { id: 'emerald', count: 3 }, output: { id: 'stone_pickaxe', count: 1 }, stock: 3 },
    { level: 3, input: { id: 'emerald', count: 4 }, output: { id: 'stone_axe', count: 1 }, stock: 3 },
    { level: 4, input: { id: 'emerald', count: 8 }, output: { id: 'iron_pickaxe', count: 1 }, stock: 2 },
  ],
  librarian: [
    { level: 1, input: { id: 'sand', count: 16 }, output: { id: 'emerald', count: 1 }, stock: 6 },
    { level: 1, input: { id: 'stick', count: 12 }, output: { id: 'emerald', count: 1 }, stock: 6 },
    { level: 1, input: { id: 'paper', count: 12 }, output: { id: 'emerald', count: 1 }, stock: 6 },
    { level: 2, input: { id: 'emerald', count: 2 }, output: { id: 'glass', count: 4 }, stock: 6 },
    { level: 2, input: { id: 'emerald', count: 8 }, output: { id: 'enchanted_book', count: 1, enchantments: { unbreaking: 1 } }, stock: 2 },
    { level: 3, input: { id: 'emerald', count: 3 }, output: { id: 'brick', count: 8 }, stock: 4 },
    { level: 4, input: { id: 'emerald', count: 5 }, output: { id: 'stone_bricks', count: 8 }, stock: 4 },
  ],
});

export const TRADE_LEVEL_NAMES = Object.freeze(['新手', '学徒', '熟练', '专家', '大师']);
export const TRADE_LEVEL_XP = Object.freeze([0, 2, 5, 10, 16]);

export function getWarehouseIronPickaxeOrder(facility) {
  if (facility?.type !== 'warehouse' || !facility.repaired || (facility.commissionsCompleted || 0) <= 0) return null;
  return { cost: facility.ironPickaxeOrderClaimed === true ? 8 : 4 };
}

export function getWarehouseIronPickaxeOrderStatus(inventory, facility) {
  const order = getWarehouseIronPickaxeOrder(facility);
  if (!order) return { ok: false, order: null, reason: '完成一次物资委托后开放铁镐订购', label: '未开放', missingEmeralds: 0 };
  const owned = inventory.countItem('emerald');
  const missingEmeralds = Math.max(0, order.cost - owned);
  if (missingEmeralds) return { ok: false, order, reason: '绿宝石不足', label: `还差 ${missingEmeralds} 颗绿宝石`, missingEmeralds };
  if (!inventory.canExchangeItems('emerald', order.cost, 'iron_pickaxe', 1)) {
    return { ok: false, order, reason: '背包空间不足', label: '背包已满', missingEmeralds };
  }
  return { ok: true, order, reason: '', label: '可以订购', missingEmeralds };
}

export function executeWarehouseIronPickaxeOrder(inventory, facility) {
  const status = getWarehouseIronPickaxeOrderStatus(inventory, facility);
  if (!status.ok) return { ok: false, reason: status.reason };
  if (!inventory.exchangeItems('emerald', status.order.cost, 'iron_pickaxe', 1)) return { ok: false, reason: '背包空间不足' };
  facility.ironPickaxeOrderClaimed = true;
  return { ok: true, reason: '', cost: status.order.cost };
}

export function getTradeLevel(xp) {
  let level = 1;
  for (let index = 1; index < TRADE_LEVEL_XP.length; index++) {
    if (xp >= TRADE_LEVEL_XP[index]) level = index + 1;
  }
  return level;
}

export function getVillagerOffers(state) {
  return VILLAGER_OFFERS[state.profession] || VILLAGER_OFFERS.farmer;
}

export function createVillagerTradeState(profession = 'farmer', day = 1) {
  const safeProfession = VILLAGER_PROFESSIONS[profession] ? profession : 'farmer';
  return {
    profession: safeProfession,
    level: 1,
    xp: 0,
    restockedDay: Math.max(1, Math.floor(day) || 1),
    stock: getVillagerOffers({ profession: safeProfession }).map((offer) => offer.stock),
  };
}

export function restoreVillagerTradeState(data, day = 1) {
  if (!data || !VILLAGER_PROFESSIONS[data.profession]) return createVillagerTradeState('farmer', day);
  const fallback = createVillagerTradeState(data.profession, day);
  const xp = Number.isFinite(data.xp) ? clampInteger(data.xp, 0, 1_000_000) : 0;
  return {
    profession: data.profession,
    level: getTradeLevel(xp),
    xp,
    restockedDay: Number.isInteger(data.restockedDay) ? Math.max(1, data.restockedDay) : fallback.restockedDay,
    stock: getVillagerOffers(fallback).map((offer, index) => {
      const value = Array.isArray(data.stock) ? data.stock[index] : offer.stock;
      return Number.isInteger(value) ? clampInteger(value, 0, offer.stock) : offer.stock;
    }),
  };
}

function clampInteger(value, min, max) {
  return Math.max(min, Math.min(max, Math.floor(value)));
}

export function restockVillager(state, day) {
  const nextDay = Math.max(1, Math.floor(day) || 1);
  if (state.restockedDay >= nextDay) return false;
  const offers = getVillagerOffers(state);
  state.stock = offers.map((offer) => offer.stock);
  state.restockedDay = nextDay;
  return true;
}

export function getTradeStatus(inventory, state, offerIndex, day = 1) {
  restockVillager(state, day);
  const offer = getVillagerOffers(state)[offerIndex];
  if (!offer) return { ok: false, reason: '报价无效', label: '不可交易' };
  if (state.level < offer.level) return { ok: false, reason: `村民达到${TRADE_LEVEL_NAMES[offer.level - 1]}后解锁`, label: `${offer.level} 级解锁` };
  if ((state.stock[offerIndex] || 0) <= 0) return { ok: false, reason: '今日库存已售罄', label: '今日售罄' };
  if (inventory.countItem(offer.input.id) < offer.input.count) return { ok: false, reason: '材料不足', label: '材料不足' };
  if (!inventory.canExchangeItems(offer.input.id, offer.input.count, offer.output.id, offer.output.count)) return { ok: false, reason: '背包空间不足', label: '背包已满' };
  return { ok: true, reason: '', label: '交易' };
}

export function executeVillagerTrade(inventory, state, offerIndex, day = 1) {
  const status = getTradeStatus(inventory, state, offerIndex, day);
  if (!status.ok) return status;
  const offer = getVillagerOffers(state)[offerIndex];
  if (!inventory.exchangeItems(offer.input.id, offer.input.count, offer.output.id, offer.output.count, offer.output.enchantments)) {
    return { ok: false, reason: '背包空间不足', label: '背包已满' };
  }
  const previousLevel = state.level;
  state.stock[offerIndex]--;
  state.xp++;
  state.level = getTradeLevel(state.xp);
  return { ok: true, reason: '', label: '交易成功', leveledUp: state.level > previousLevel };
}
