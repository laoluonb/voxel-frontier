export const VILLAGE_QUEST = Object.freeze({
  id: 'repair_village_mine',
  title: '修复村庄矿道',
  cobblestone: 8,
  torches: 2,
});

export const REBUILD_QUEST_ID = 'village_rebuild';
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
});

export const REBUILD_OPTIONS = Object.freeze({
  blacksmith: {
    id: 'blacksmith',
    name: '重建铁匠铺',
    description: '打开铁匠铺，解锁铁质装备配方，并可用铁锭把石制工具改造成铁制工具。',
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
};

export function createVillageQuest() {
  return {
    version: 2,
    activeId: VILLAGE_QUEST.id,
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
        worldChanges: { facility: null },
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
      } else {
        entry.choice = REBUILD_OPTIONS[saved.choice] ? saved.choice : null;
        entry.worldChanges.facility = restoreFacility(saved.worldChanges?.facility);
      }
    }
    quest.activeId = QUEST_DEFINITIONS[data.activeId] ? data.activeId : null;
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
  return inferred || nearestVillage || null;
}

export function getActiveQuest(questState) {
  const entry = getQuestEntry(questState, questState?.activeId);
  return entry ? { definition: QUEST_DEFINITIONS[entry.id], entry } : null;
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
    return { title: '当前目标', label: '自由探索', next: '第一章已经完成，可继续探索、建设或整理村庄。', location: '跟随 HUD 探索', requirements: [], ready: false };
  }
  const { entry, definition } = active;
  const status = getVillageQuestStatus(inventory, questState, furnaces);
  const village = getVillageQuestVillage(questState, nearestVillage);
  let next = status.reason;
  let target = village;
  let targetLabel = '任务村庄';
  if (entry.phase === 'available') {
    next = '前往村庄，右键村民接取“修复村庄矿道”。';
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
  questState.activeId = null;
  addQuestLog(questState, `${option.name}已经完成，村庄恢复了新的能力。`, day);
  return { ok: true, nextPhase: 'completed' };
}

function finishIronChapter(questState, text, day) {
  const active = getActiveQuest(questState);
  active.entry.phase = 'completed';
  active.entry.rewardClaimed = true;
  const rebuild = questState.quests[REBUILD_QUEST_ID];
  rebuild.phase = 'choice';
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
  addQuestLog(questState, `已选择“${REBUILD_OPTIONS[choice].name}”。跟随 HUD 找到施工范围并收集材料。`, day);
  return { ok: true };
}
