export const VILLAGE_QUEST = Object.freeze({
  id: 'repair_village_mine',
  title: '修复村庄矿道',
  cobblestone: 8,
  torches: 2,
});

export const REBUILD_QUEST_ID = 'village_rebuild';
export const TOWER_QUEST_ID = 'lost_watchtower';
export const SUPPLY_QUEST_ID = 'mine_supply_line';
export const MINE_ENTRANCE_OFFSET = 6;

export function getVillageMineEntrance(mine) {
  return mine ? { x: mine.x, y: mine.y, z: mine.z + MINE_ENTRANCE_OFFSET } : null;
}

export const QUEST_DEFINITIONS = Object.freeze({
  repair_village_mine: {
    id: VILLAGE_QUEST.id,
    chapter: '第一章 · 村庄复兴',
    title: VILLAGE_QUEST.title,
    summary: '修复村外矿道，采出第一块铁矿石并炼成铁锭。',
  },
  village_rebuild: {
    id: REBUILD_QUEST_ID,
    chapter: '第一章 · 村庄复兴',
    title: '选择村庄重建方向',
    summary: '重建铁匠铺或仓库，让村庄恢复生产与储备能力。',
  },
  lost_watchtower: {
    id: TOWER_QUEST_ID,
    chapter: '第二章 · 失联瞭望塔',
    title: '失联瞭望塔',
    summary: '前往荒废瞭望塔寻找矿工日志，并安全返回原村。',
  },
  mine_supply_line: {
    id: SUPPLY_QUEST_ID,
    chapter: '第三章 · 矿脉与补给线',
    title: '矿脉与补给线',
    summary: '循着矿工日志找到旧矿脉，修复断轨并用矿车把补给运回原村。',
  },
});

export const REBUILD_OPTIONS = Object.freeze({
  blacksmith: {
    id: 'blacksmith',
    name: '重建铁匠铺',
    description: '打开铁匠铺，消耗 1 铁锭和 2 圆石修好手持装备，并可用 1 铁锭把石制工具改造成铁制工具。',
    requirements: { iron_ingot: 3, stone_bricks: 12, planks: 8 },
  },
  warehouse: {
    id: 'warehouse',
    name: '重建仓库',
    description: '恢复公共储物，并开启稳定物资委托，让村庄重新积累资源。',
    requirements: { iron_ingot: 2, stone_bricks: 12, planks: 16 },
  },
});

const QUEST_PHASES = {
  repair_village_mine: ['available', 'active', 'mining', 'smelting', 'completed'],
  village_rebuild: ['locked', 'choice', 'active', 'completed'],
  lost_watchtower: ['locked', 'available', 'active', 'return', 'completed'],
  mine_supply_line: ['locked', 'available', 'active', 'return', 'completed'],
};

export function createVillageQuest() {
  return {
    version: 2,
    activeId: VILLAGE_QUEST.id,
    trackedId: VILLAGE_QUEST.id,
    quests: {
      repair_village_mine: {
        id: VILLAGE_QUEST.id,
        phase: 'available',
        village: null,
        worldChanges: { mine: null },
        rewardClaimed: false,
      },
      village_rebuild: {
        id: REBUILD_QUEST_ID,
        phase: 'locked',
        choice: null,
        village: null,
        worldChanges: { facility: null },
        rewardClaimed: false,
      },
      lost_watchtower: {
        id: TOWER_QUEST_ID,
        phase: 'locked',
        village: null,
        ruin: null,
        searched: false,
        encounterDefeated: false,
        guard: null,
        rewardClaimed: false,
      },
      mine_supply_line: {
        id: SUPPLY_QUEST_ID,
        phase: 'locked',
        village: null,
        site: null,
        repaired: false,
        repairedSegments: 0,
        cargoLoaded: false,
        delivered: false,
        cartId: null,
        rewardClaimed: false,
      },
    },
    log: [{ day: 1, text: '跟随村庄方向，与村民交谈，接取第一条委托。' }],
  };
}

function restoreEditBlocks(editBlocks) {
  const restored = {};
  if (!editBlocks || typeof editBlocks !== 'object' || Array.isArray(editBlocks)) return restored;
  for (const [key, id] of Object.entries(editBlocks).slice(0, 4096)) {
    if (/^-?\d+,-?\d+,-?\d+$/.test(key) && Number.isInteger(id) && id >= 0 && id <= 255) restored[key] = id;
  }
  return restored;
}

function restoreMine(mine) {
  if (!mine || ![mine.x, mine.y, mine.z].every(Number.isInteger)) return null;
  return {
    x: mine.x,
    y: mine.y,
    z: mine.z,
    repaired: mine.repaired === true,
    oreRecovered: mine.oreRecovered === true,
    editKeys: Array.isArray(mine.editKeys) ? mine.editKeys.filter((key) => typeof key === 'string').slice(0, 4096) : [],
    editBlocks: restoreEditBlocks(mine.editBlocks),
  };
}

function restoreFacility(facility) {
  if (!facility || !['blacksmith', 'warehouse'].includes(facility.type)) return null;
  if (![facility.x, facility.y, facility.z].every(Number.isInteger)) return null;
  return {
    type: facility.type,
    x: facility.x,
    y: facility.y,
    z: facility.z,
    repaired: facility.repaired === true,
    commissionsCompleted: Number.isInteger(facility.commissionsCompleted) ? Math.max(0, facility.commissionsCompleted) : 0,
    ironPickaxeOrderClaimed: facility.ironPickaxeOrderClaimed === true,
    editKeys: Array.isArray(facility.editKeys) ? facility.editKeys.filter((key) => typeof key === 'string').slice(0, 4096) : [],
  };
}

function villageFromMine(mine) {
  return mine ? { x: mine.x - 28, z: mine.z } : null;
}

export function restoreVillageQuest(data) {
  const quest = createVillageQuest();
  if (data?.version === 2 && data.quests && typeof data.quests === 'object') {
    for (const id of Object.keys(QUEST_DEFINITIONS)) {
      const saved = data.quests[id];
      if (!saved || !QUEST_PHASES[id].includes(saved.phase)) continue;
      const entry = quest.quests[id];
      entry.phase = saved.phase;
      entry.rewardClaimed = saved.rewardClaimed === true;
      if (id === VILLAGE_QUEST.id) {
        entry.village = Number.isInteger(saved.village?.x) && Number.isInteger(saved.village?.z)
          ? { x: saved.village.x, z: saved.village.z }
          : null;
        entry.worldChanges.mine = restoreMine(saved.worldChanges?.mine);
        if (!entry.village) entry.village = villageFromMine(entry.worldChanges.mine);
      } else if (id === REBUILD_QUEST_ID) {
        entry.choice = REBUILD_OPTIONS[saved.choice] ? saved.choice : null;
        entry.village = Number.isInteger(saved.village?.x) && Number.isInteger(saved.village?.z)
          ? { x: saved.village.x, z: saved.village.z }
          : entry.village;
        entry.worldChanges.facility = restoreFacility(saved.worldChanges?.facility);
        if (!entry.village && entry.worldChanges.facility) {
          entry.village = { x: entry.worldChanges.facility.x - 30, z: entry.worldChanges.facility.z + 28 };
        }
        if (!entry.village) entry.village = quest.quests[VILLAGE_QUEST.id].village;
      } else if (id === TOWER_QUEST_ID) {
        entry.village = Number.isInteger(saved.village?.x) && Number.isInteger(saved.village?.z)
          ? { x: saved.village.x, z: saved.village.z }
          : quest.quests[REBUILD_QUEST_ID].village;
        entry.ruin = saved.ruin && [saved.ruin.x, saved.ruin.y, saved.ruin.z].every(Number.isInteger)
          ? { id: String(saved.ruin.id || ''), x: saved.ruin.x, y: saved.ruin.y, z: saved.ruin.z, name: '荒废瞭望塔' }
          : null;
        entry.searched = saved.searched === true;
        entry.encounterDefeated = saved.encounterDefeated === true;
        entry.guard = saved.guard && [saved.guard.x, saved.guard.y, saved.guard.z, saved.guard.health].every(Number.isFinite)
          ? { x: saved.guard.x, y: saved.guard.y, z: saved.guard.z, health: Math.max(1, saved.guard.health) }
          : null;
      } else {
        entry.village = Number.isInteger(saved.village?.x) && Number.isInteger(saved.village?.z)
          ? { x: saved.village.x, z: saved.village.z }
          : quest.quests[TOWER_QUEST_ID].village;
        const site = saved.site;
        entry.site = site && [site.start?.x, site.start?.z, site.end?.x, site.end?.z, site.y].every(Number.isInteger)
          ? {
            start: { x: site.start.x, z: site.start.z },
            end: { x: site.end.x, z: site.end.z },
            y: site.y,
            direction: site.direction ? { x: Math.sign(site.direction.x), z: Math.sign(site.direction.z) } : { x: 1, z: 0 },
            broken: Array.isArray(site.broken) ? site.broken.filter((cell) => [cell.x, cell.z].every(Number.isInteger)).slice(0, 8).map((cell) => ({ x: cell.x, z: cell.z })) : [],
            chest: site.chest && [site.chest.x, site.chest.z].every(Number.isInteger) ? { x: site.chest.x, z: site.chest.z } : null,
          }
          : null;
        entry.repaired = saved.repaired === true;
        entry.repairedSegments = Number.isInteger(saved.repairedSegments) ? Math.max(0, saved.repairedSegments) : 0;
        entry.cargoLoaded = saved.cargoLoaded === true;
        entry.delivered = saved.delivered === true;
        entry.cartId = Number.isInteger(saved.cartId) ? saved.cartId : null;
      }
    }
    quest.activeId = QUEST_DEFINITIONS[data.activeId] ? data.activeId : null;
    quest.trackedId = Object.hasOwn(data, 'trackedId')
      ? (QUEST_DEFINITIONS[data.trackedId] ? data.trackedId : null)
      : quest.activeId;
    if (quest.quests[REBUILD_QUEST_ID].phase === 'completed' && quest.quests[TOWER_QUEST_ID].phase === 'locked') {
      const tower = quest.quests[TOWER_QUEST_ID];
      tower.phase = 'available';
      tower.village = quest.quests[REBUILD_QUEST_ID].village;
      quest.activeId = TOWER_QUEST_ID;
      quest.trackedId = TOWER_QUEST_ID;
    }
    if (quest.quests[TOWER_QUEST_ID].phase === 'completed' && quest.quests[SUPPLY_QUEST_ID].phase === 'locked') {
      const supply = quest.quests[SUPPLY_QUEST_ID];
      supply.phase = 'available';
      supply.village = quest.quests[TOWER_QUEST_ID].village;
      quest.activeId = SUPPLY_QUEST_ID;
      quest.trackedId = SUPPLY_QUEST_ID;
    }
    if (Array.isArray(data.log)) {
      quest.log = data.log.slice(0, 40).map((entry) => ({
        day: Math.max(1, Number(entry?.day) || 1),
        text: typeof entry?.text === 'string' ? entry.text.slice(0, 240) : '',
      })).filter((entry) => entry.text);
    }
    return quest;
  }

  const legacyMine = restoreMine(data?.mine);
  if (!legacyMine && !['active', 'completed'].includes(data?.phase)) return quest;
  const legacy = quest.quests[VILLAGE_QUEST.id];
  legacy.phase = data.phase === 'completed' ? 'mining' : 'active';
  legacy.worldChanges.mine = legacyMine;
  legacy.village = villageFromMine(legacyMine);
  quest.log.push({ day: 1, text: '已接取“修复村庄矿道”。旧版本中已交付的材料会保留，请继续采集并熔炼第一块铁锭。' });
  return quest;
}

export function getQuestEntry(questState, id) {
  return questState?.quests?.[id] || null;
}

export function getVillageQuestVillage(questState, nearestVillage = null) {
  const entry = getQuestEntry(questState, VILLAGE_QUEST.id);
  if (entry?.village) return entry.village;
  const inferred = villageFromMine(entry?.worldChanges?.mine);
  if (inferred && entry) entry.village = inferred;
  if (inferred) return inferred;
  const rebuild = getQuestEntry(questState, REBUILD_QUEST_ID);
  const supply = getQuestEntry(questState, SUPPLY_QUEST_ID);
  return rebuild?.village || supply?.village || nearestVillage || null;
}

export function getActiveQuest(questState) {
  const entry = getQuestEntry(questState, questState?.activeId);
  return entry ? { definition: QUEST_DEFINITIONS[entry.id], entry } : null;
}

export function getTrackedQuest(questState) {
  const entry = getQuestEntry(questState, questState?.trackedId);
  return entry && entry.phase !== 'completed' ? { definition: QUEST_DEFINITIONS[entry.id], entry } : null;
}

export function setTrackedQuest(questState, id) {
  const entry = getQuestEntry(questState, id);
  if (!entry || entry.phase === 'completed') return false;
  questState.trackedId = id;
  return true;
}

export function addQuestLog(questState, text, day = 1) {
  if (!questState || typeof text !== 'string') return;
  questState.log.unshift({ day: Math.max(1, Number(day) || 1), text: text.slice(0, 240) });
  questState.log = questState.log.slice(0, 40);
}

function furnaceHas(furnaces, id, slotIndex = null) {
  return (furnaces || []).some((furnace) => slotIndex === null
    ? furnace?.slots?.some((stack) => stack?.id === id)
    : furnace?.slots?.[slotIndex]?.id === id);
}

function countObjective(inventory, furnaces, id) {
  return (inventory?.countItem(id) || 0) + (furnaceHas(furnaces, id) ? 1 : 0);
}

export function getVillageQuestStatus(inventory, questState, furnaces = []) {
  const active = getActiveQuest(questState);
  if (!active) return { ok: false, label: '暂无委托', reason: '', requirements: [] };
  const { entry, definition } = active;
  if (entry.phase === 'completed') {
    return { ok: false, label: '已完成', reason: '委托已经完成', requirements: [] };
  }
  if (entry.id === VILLAGE_QUEST.id) {
    if (entry.phase === 'available') {
      return { ok: false, label: '接受委托', reason: '', requirements: [] };
    }
    if (entry.phase === 'mining') {
      const ironOre = countObjective(inventory, furnaces, 'iron_ore');
      return {
        ok: ironOre > 0,
        label: '采集铁矿',
        reason: '需要石镐；矿洞后墙有裸露铁矿',
        requirements: [{ id: 'iron_ore', count: 1, owned: ironOre }],
      };
    }
    if (entry.phase === 'smelting') {
      const ironIngot = countObjective(inventory, furnaces, 'iron_ingot');
      return {
        ok: ironIngot > 0,
        label: '熔炼铁锭',
        reason: '把铁矿放入熔炉，加入煤炭或木炭',
        requirements: [{ id: 'iron_ingot', count: 1, owned: ironIngot }],
      };
    }
    const cobblestone = inventory?.countItem('cobblestone') || 0;
    const torches = inventory?.countItem('torch') || 0;
    const requirements = [
      { id: 'cobblestone', count: VILLAGE_QUEST.cobblestone, owned: cobblestone },
      { id: 'torch', count: VILLAGE_QUEST.torches, owned: torches },
    ];
    const ok = cobblestone >= VILLAGE_QUEST.cobblestone && torches >= VILLAGE_QUEST.torches;
    return {
      ok,
      label: ok ? '交付材料' : '材料不足',
      reason: ok ? '交付前请确认已制作石镐' : `需要圆石 ×${VILLAGE_QUEST.cobblestone}、火把 ×${VILLAGE_QUEST.torches}`,
      requirements,
    };
  }

  if (entry.id === TOWER_QUEST_ID) {
    if (entry.phase === 'available') return { ok: false, label: '接受委托', reason: '', requirements: [] };
    if (entry.phase === 'active') return { ok: false, label: '寻找矿工日志', reason: '前往荒废瞭望塔，右键中央宝箱搜寻矿工日志。', requirements: [] };
    const logs = inventory?.countItem('miner_log') || 0;
    return {
      ok: logs > 0,
      label: logs > 0 ? '交付矿工日志' : '缺少矿工日志',
      reason: logs > 0 ? '返回接任务的村庄，向原村民交付日志。' : '矿工日志应在瞭望塔中央宝箱中。',
      requirements: [{ id: 'miner_log', count: 1, owned: logs }],
    };
  }

  if (entry.id === SUPPLY_QUEST_ID) {
    if (entry.phase === 'available') return { ok: false, label: '接受委托', reason: '', requirements: [] };
    if (entry.phase === 'return') return { ok: true, label: '交付补给', reason: '补给已运回原村，向原村民交付并领取奖励。', requirements: [] };
    if (!entry.repaired) {
      const cost = questState.quests[REBUILD_QUEST_ID].choice === 'blacksmith' ? 1 : 2;
      const owned = inventory?.countItem('iron_ingot') || 0;
      return { ok: owned >= cost, label: owned >= cost ? '修复断轨' : '缺少铁锭', reason: `携带铁锭右键断裂铁轨；当前路线需要 ${cost} 块铁锭。`, requirements: [{ id: 'iron_ingot', count: cost, owned }] };
    }
    if (!entry.cargoLoaded) return { ok: false, label: '装载补给', reason: '前往旧矿脉站点，右键补给箱或任务矿车装载。', requirements: [] };
    return { ok: false, label: '发车回村', reason: '再次右键任务矿车，沿修复好的铁轨返回原村。', requirements: [] };
  }

  if (entry.phase === 'choice') {
    return { ok: false, label: '选择重建方向', reason: '铁匠铺与仓库只能先重建一个', requirements: [] };
  }
  const option = REBUILD_OPTIONS[entry.choice];
  if (!option) return { ok: false, label: '等待选择', reason: '', requirements: [] };
  const requirements = Object.entries(option.requirements).map(([id, count]) => ({ id, count, owned: inventory?.countItem(id) || 0 }));
  const ok = requirements.every((requirement) => requirement.owned >= requirement.count);
  return {
    ok,
    label: ok ? '开始重建' : '材料不足',
    reason: ok ? '施工范围已标出；若有你的建筑，请先移走' : '收集材料后回来开始重建',
    requirements,
  };
}

export function getVillageQuestObjective(inventory, questState, furnaces = [], nearestVillage = null) {
  const active = getActiveQuest(questState);
  if (!active) {
    return { title: '当前目标', label: '自由探索', next: '当前章节已经完成，可继续探索、建设或整理村庄。', location: '跟随 HUD 探索', requirements: [], ready: false };
  }
  const { entry, definition } = active;
  const status = getVillageQuestStatus(inventory, questState, furnaces);
  const village = getVillageQuestVillage(questState, nearestVillage);
  let next = status.reason;
  let target = village;
  let targetLabel = '任务村庄';
  if (entry.id === VILLAGE_QUEST.id && entry.phase === 'available') {
    next = '前往村庄，右键村民接取“修复村庄矿道”。';
  } else if (entry.id === TOWER_QUEST_ID && entry.phase === 'available') {
    next = '返回原村，右键接取任务的村民接受「失联瞭望塔」。';
  } else if (entry.id === TOWER_QUEST_ID && entry.phase === 'active') {
    target = entry.ruin;
    targetLabel = '荒废瞭望塔';
    next = '前往瞭望塔，击败拦路怪物并右键中央宝箱搜寻矿工日志。';
  } else if (entry.id === TOWER_QUEST_ID && entry.phase === 'return') {
    next = status.ok ? '矿工日志已找到，返回原村向原村民交付。' : '返回瞭望塔中央宝箱寻找矿工日志。';
  } else if (entry.id === SUPPLY_QUEST_ID && entry.phase === 'available') {
    next = '返回原村，向原村民接取「矿脉与补给线」。';
  } else if (entry.id === SUPPLY_QUEST_ID && entry.phase === 'active') {
    target = entry.site?.end;
    targetLabel = '旧矿脉站点';
    if (!entry.repaired) {
      const broken = entry.site?.broken?.[Math.min(entry.repairedSegments || 0, (entry.site?.broken?.length || 1) - 1)] || entry.site?.end;
      target = broken ? { ...broken, y: entry.site.y } : entry.site?.end;
      targetLabel = '断裂铁轨';
      next = '携带铁锭前往旧矿脉，右键断裂铁轨完成维修。';
    } else if (!entry.cargoLoaded) next = '断轨已修复，右键旧矿脉的补给箱或任务矿车装载。';
    else next = '补给已装车，再次右键任务矿车发回原村。';
  } else if (entry.id === SUPPLY_QUEST_ID && entry.phase === 'return') {
    next = '补给已运回，返回原村向原村民交付。';
  } else if (entry.id === VILLAGE_QUEST.id && entry.phase === 'active') {
    next = status.ok ? '材料齐全，返回村庄交付 8 圆石和 2 火把。' : '收集圆石 ×8、火把 ×2，并制作一把石镐。';
  } else if (entry.id === VILLAGE_QUEST.id && entry.phase === 'mining') {
    target = getVillageMineEntrance(entry.worldChanges.mine);
    targetLabel = '矿道入口';
    next = '带石镐从红砖拱门下矿，采集并把铁矿拾入背包。';
  } else if (entry.id === VILLAGE_QUEST.id && entry.phase === 'smelting') {
    next = status.ok ? '铁锭已准备好，返回村庄选择重建方向。' : '把铁矿和燃料放入熔炉，炼出第一块铁锭。';
  } else if (entry.id === REBUILD_QUEST_ID && entry.phase === 'choice') {
    next = '返回村庄，右键村民选择铁匠铺或仓库。';
  } else if (entry.id === REBUILD_QUEST_ID) {
    if (status.ok) {
      next = '材料已齐，返回村庄找村民交付重建。';
    } else {
      target = entry.worldChanges.facility;
      targetLabel = '重建工地';
      next = `收集${REBUILD_OPTIONS[entry.choice].name}所需材料，再前往绿框工地。`;
    }
  }
  return {
    title: definition.title,
    label: status.label,
    next,
    location: target ? `${targetLabel} X=${target.x}，Z=${target.z}` : '跟随 HUD 的村庄方向',
    requirements: status.requirements,
    ready: status.ok,
  };
}

export function getTrackedQuestObjective(inventory, questState, furnaces = [], nearestVillage = null) {
  const tracked = getTrackedQuest(questState);
  if (!tracked) return {
    title: '当前目标',
    label: questState?.activeId ? '未追踪' : '自由探索',
    next: questState?.activeId ? '当前未追踪任务，按 J 打开日志选择追踪，或继续自由探索。' : '章节已经完成，可继续探索、建设或整理村庄。',
    location: '跟随 HUD 探索', requirements: [], ready: false,
  };
  return getVillageQuestObjective(inventory, { ...questState, activeId: tracked.entry.id }, furnaces, nearestVillage);
}

export function acceptVillageQuest(questState, village = null, day = 1) {
  const active = getActiveQuest(questState);
  if (!active || active.entry.phase !== 'available') return { ok: false, reason: '当前没有可接取的委托' };
  active.entry.phase = 'active';
  active.entry.village = Number.isInteger(village?.x) && Number.isInteger(village?.z)
    ? { x: village.x, z: village.z }
    : null;
  addQuestLog(questState, '已接取“修复村庄矿道”，入口已标记在村庄东侧。', day);
  return { ok: true };
}

function consumeRequirements(inventory, requirements) {
  const entries = Object.entries(requirements);
  if (entries.some(([id, count]) => (inventory?.countItem(id) || 0) < count)) return false;
  for (const [id, count] of entries) {
    if (inventory.removeItem(id, count) !== 0) return false;
  }
  return true;
}

export function completeVillageQuest(inventory, questState, day = 1) {
  const active = getActiveQuest(questState);
  if (!active || active.entry.phase !== 'active') return { ok: false, reason: '当前没有可交付的委托' };
  if (active.entry.id === VILLAGE_QUEST.id) {
    if (!consumeRequirements(inventory, { cobblestone: VILLAGE_QUEST.cobblestone, torch: VILLAGE_QUEST.torches })) {
      return { ok: false, reason: '委托材料不足' };
    }
    active.entry.phase = 'mining';
    addQuestLog(questState, '矿道已经修复。制作石镐，进入矿洞采集第一块铁矿石。', day);
    return { ok: true, nextPhase: 'mining' };
  }
  const option = REBUILD_OPTIONS[active.entry.choice];
  if (!option || !consumeRequirements(inventory, option.requirements)) return { ok: false, reason: '重建材料不足' };
  active.entry.phase = 'completed';
  active.entry.rewardClaimed = true;
  const tower = questState.quests[TOWER_QUEST_ID];
  tower.phase = 'available';
  tower.village = active.entry.village ? { ...active.entry.village } : tower.village;
  questState.activeId = TOWER_QUEST_ID;
  questState.trackedId = TOWER_QUEST_ID;
  addQuestLog(questState, `${option.name}已经完成。原村村长传来了「失联瞭望塔」的新委托。`, day);
  return { ok: true, nextPhase: 'completed' };
}

function finishIronChapter(questState, text, day) {
  const active = getActiveQuest(questState);
  active.entry.phase = 'completed';
  active.entry.rewardClaimed = true;
  const rebuild = questState.quests[REBUILD_QUEST_ID];
  rebuild.phase = 'choice';
  rebuild.village = active.entry.village ? { ...active.entry.village } : rebuild.village;
  questState.activeId = REBUILD_QUEST_ID;
  addQuestLog(questState, text, day);
}

export function advanceVillageQuest(questState, day = 1, event = null) {
  const active = getActiveQuest(questState);
  if (!active) return null;
  if (event === 'iron_ore_picked_up' && active.entry.id === VILLAGE_QUEST.id && active.entry.phase === 'mining') {
    active.entry.phase = 'smelting';
    addQuestLog(questState, '已采到铁矿石。把铁矿与燃料放入熔炉，炼出第一块铁锭。', day);
    return 'mining';
  }
  if (event === 'iron_ingot_smelted' && active.entry.id === VILLAGE_QUEST.id && active.entry.phase === 'smelting') {
    finishIronChapter(questState, '第一块铁锭已经炼成！回到村庄，选择重建铁匠铺或仓库。', day);
    return 'smelting';
  }
  return null;
}

export function useExistingIronIngot(inventory, questState, day = 1) {
  const active = getActiveQuest(questState);
  if (!active || active.entry.id !== VILLAGE_QUEST.id || !['mining', 'smelting'].includes(active.entry.phase)) {
    return { ok: false, reason: '当前不能使用已有铁锭' };
  }
  if ((inventory?.countItem('iron_ingot') || 0) < 1) return { ok: false, reason: '背包中没有铁锭' };
  finishIronChapter(questState, '已使用背包中现有的铁锭完成装备准备，回到村庄选择重建方向。', day);
  return { ok: true };
}

export function chooseVillageRebuild(questState, choice, day = 1) {
  const rebuild = getQuestEntry(questState, REBUILD_QUEST_ID);
  if (!rebuild || rebuild.phase !== 'choice' || !REBUILD_OPTIONS[choice]) return { ok: false, reason: '当前不能选择重建方向' };
  rebuild.choice = choice;
  rebuild.phase = 'active';
  questState.activeId = REBUILD_QUEST_ID;
  questState.trackedId = REBUILD_QUEST_ID;
  addQuestLog(questState, `已选择“${REBUILD_OPTIONS[choice].name}”。跟随 HUD 找到施工范围并收集材料。`, day);
  return { ok: true };
}

export function acceptTowerQuest(questState, village, ruin, day = 1) {
  const tower = getQuestEntry(questState, TOWER_QUEST_ID);
  if (!tower || tower.phase !== 'available' || !tower.village || !ruin) return { ok: false, reason: '当前不能接取瞭望塔委托' };
  if (tower.village.x !== village?.x || tower.village.z !== village?.z) return { ok: false, reason: '请返回原村接取委托' };
  tower.phase = 'active';
  tower.ruin = { id: String(ruin.id), x: ruin.x, y: ruin.y, z: ruin.z, name: '荒废瞭望塔' };
  tower.searched = false;
  tower.encounterDefeated = false;
  tower.guard = null;
  tower.rewardClaimed = false;
  questState.activeId = TOWER_QUEST_ID;
  questState.trackedId = TOWER_QUEST_ID;
  addQuestLog(questState, '已接取「失联瞭望塔」。沿 HUD 方向找到瞭望塔，搜寻中央宝箱中的矿工日志。', day);
  return { ok: true };
}

export function collectMinerLog(inventory, questState, day = 1, recover = false) {
  const tower = getQuestEntry(questState, TOWER_QUEST_ID);
  const recovering = recover && tower?.phase === 'return' && tower.searched && !tower.rewardClaimed;
  if (!tower || (!recovering && (tower.phase !== 'active' || tower.searched))) return { ok: false, reason: '当前不能搜寻日志' };
  if (!inventory?.canAddItem('miner_log', 1)) return { ok: false, reason: '背包已满，请先腾出一格再搜寻矿工日志' };
  if (inventory.addItem('miner_log', 1) !== 0) return { ok: false, reason: '背包空间不足' };
  if (recovering) {
    addQuestLog(questState, '已从瞭望塔取回遗失的矿工日志，可以返回原村继续交付。', day);
    return { ok: true };
  }
  tower.searched = true;
  tower.phase = 'return';
  addQuestLog(questState, '在瞭望塔中央宝箱中找到矿工日志。日志提到村庄东侧的旧矿道，必须尽快返回原村。', day);
  return { ok: true };
}

export function completeTowerQuest(inventory, questState, day = 1) {
  const tower = getQuestEntry(questState, TOWER_QUEST_ID);
  if (!tower || tower.phase !== 'return' || tower.rewardClaimed) return { ok: false, reason: '当前不能交付瞭望塔委托' };
  if ((inventory?.countItem('miner_log') || 0) < 1) return { ok: false, reason: '缺少矿工日志；可返回瞭望塔取回' };
  const probe = {
    slots: inventory.slots.map((stack) => stack ? { ...stack } : null),
    offhand: inventory.offhand ? { ...inventory.offhand } : null,
  };
  probe.removeItem = inventory.removeItem.bind(probe);
  probe.addItem = inventory.addItem.bind(probe);
  probe.removeItem('miner_log', 1);
  const leftover = probe.addItem('emerald', 5) + probe.addItem('iron_ingot', 2);
  if (leftover) {
    return { ok: false, reason: '背包无法完整容纳绿宝石 ×5 和铁锭 ×2；请腾出奖励空间后再交付' };
  }
  inventory.removeItem('miner_log', 1);
  inventory.addItem('emerald', 5);
  inventory.addItem('iron_ingot', 2);
  tower.phase = 'completed';
  tower.rewardClaimed = true;
  const supply = questState.quests[SUPPLY_QUEST_ID];
  supply.phase = 'available';
  supply.village = tower.village ? { ...tower.village } : supply.village;
  questState.activeId = SUPPLY_QUEST_ID;
  questState.trackedId = SUPPLY_QUEST_ID;
  addQuestLog(questState, '矿工日志已交付。瞭望塔事件解决；日志中的旧矿脉坐标引出了第三章「矿脉与补给线」。', day);
  return { ok: true };
}

export function acceptSupplyQuest(questState, village, site, day = 1) {
  const supply = getQuestEntry(questState, SUPPLY_QUEST_ID);
  if (!supply || supply.phase !== 'available' || !supply.village || !site) return { ok: false, reason: '当前不能接取补给线委托' };
  if (supply.village.x !== village?.x || supply.village.z !== village?.z) return { ok: false, reason: '请返回原村接取委托' };
  supply.phase = 'active';
  supply.site = {
    start: { ...site.start }, end: { ...site.end }, y: site.y,
    direction: { ...site.direction },
    broken: site.broken.map((cell) => ({ ...cell })),
    chest: site.chest ? { ...site.chest } : null,
  };
  supply.repaired = false;
  supply.repairedSegments = 0;
  supply.cargoLoaded = false;
  supply.delivered = false;
  supply.cartId = null;
  supply.rewardClaimed = false;
  questState.activeId = SUPPLY_QUEST_ID;
  questState.trackedId = SUPPLY_QUEST_ID;
  addQuestLog(questState, '已接取「矿脉与补给线」。旧矿脉的运输线断了一截，修复后把补给装车运回原村。', day);
  return { ok: true };
}

export function repairSupplySegment(questState, day = 1) {
  const supply = getQuestEntry(questState, SUPPLY_QUEST_ID);
  if (!supply || supply.phase !== 'active' || supply.repaired) return { ok: false, reason: '当前无需修复铁轨' };
  supply.repairedSegments++;
  if (supply.repairedSegments >= (supply.site?.broken?.length || 1)) {
    supply.repaired = true;
    addQuestLog(questState, '旧矿脉断轨已全部修复，运输线重新贯通。', day);
  }
  return { ok: true };
}

export function loadSupplyCart(questState, day = 1) {
  const supply = getQuestEntry(questState, SUPPLY_QUEST_ID);
  if (!supply || supply.phase !== 'active' || !supply.repaired || supply.cargoLoaded) return { ok: false, reason: '当前不能装载补给' };
  supply.cargoLoaded = true;
  addQuestLog(questState, '补给已装上矿车，再次右键矿车即可发回原村。', day);
  return { ok: true };
}

export function finishSupplyDelivery(questState, day = 1) {
  const supply = getQuestEntry(questState, SUPPLY_QUEST_ID);
  if (!supply || supply.phase !== 'active' || !supply.cargoLoaded || supply.delivered) return { ok: false, reason: '补给尚未装车' };
  supply.delivered = true;
  supply.phase = 'return';
  addQuestLog(questState, '矿车把旧矿脉补给运回原村。向原村民交付并领取章节奖励。', day);
  return { ok: true };
}

export function completeSupplyQuest(inventory, questState, day = 1) {
  const supply = getQuestEntry(questState, SUPPLY_QUEST_ID);
  if (!supply || supply.phase !== 'return' || supply.rewardClaimed) return { ok: false, reason: '当前不能交付补给线委托' };
  const warehouse = questState.quests[REBUILD_QUEST_ID].choice === 'warehouse';
  const rewards = warehouse ? [['emerald', 10], ['iron_ingot', 3]] : [['emerald', 8], ['iron_ingot', 3]];
  const probe = {
    slots: inventory.slots.map((stack) => stack ? { ...stack } : null),
    offhand: inventory.offhand ? { ...inventory.offhand } : null,
  };
  probe.addItem = inventory.addItem.bind(probe);
  if (rewards.some(([id, count]) => probe.addItem(id, count) > 0)) {
    return { ok: false, reason: '背包无法完整容纳章节奖励；请腾出空间后再交付' };
  }
  for (const [id, count] of rewards) inventory.addItem(id, count);
  supply.phase = 'completed';
  supply.rewardClaimed = true;
  supply.delivered = true;
  questState.activeId = null;
  questState.trackedId = null;
  addQuestLog(questState, warehouse ? '仓库路线完成补给线，额外获得 2 颗绿宝石。第三章完成。' : '铁匠铺路线完成补给线。第三章完成。', day);
  return { ok: true };
}
