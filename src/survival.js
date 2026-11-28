export const MAX_HEALTH = 20;
export const MAX_HUNGER = 20;
export const MAX_OXYGEN = 20;

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function createSurvivalState(saved = null) {
  const value = (key, fallback, max) => Number.isFinite(saved?.[key]) ? clamp(saved[key], 0, max) : fallback;
  return {
    health: value('health', MAX_HEALTH, MAX_HEALTH),
    hunger: value('hunger', MAX_HUNGER, MAX_HUNGER),
    saturation: value('saturation', 5, MAX_HUNGER),
    oxygen: value('oxygen', MAX_OXYGEN, MAX_OXYGEN),
    exhaustion: value('exhaustion', 0, 20),
    regenTimer: value('regenTimer', 0, 4),
    starveTimer: value('starveTimer', 0, 4),
    drowningTimer: value('drowningTimer', 0, 1),
    invulnerable: value('invulnerable', 0, 2),
    eatCooldown: value('eatCooldown', 0, 2),
    dead: saved?.dead === true,
    deathReason: typeof saved?.deathReason === 'string' ? saved.deathReason.slice(0, 80) : '',
    deaths: Number.isInteger(saved?.deaths) && saved.deaths >= 0 ? saved.deaths : 0,
    xp: Number.isFinite(saved?.xp) ? Math.max(0, Math.floor(saved.xp)) : 0,
  };
}

export function getXpForLevel(level) {
  return 2 * Math.max(0, Math.floor(level)) ** 2;
}

export function getPlayerLevel(xp) {
  return Math.max(0, Math.floor(Math.sqrt(Math.max(0, xp) / 2)));
}

export function addPlayerXp(survival, amount) {
  if (survival.dead || !Number.isFinite(amount) || amount <= 0) return 0;
  const before = getPlayerLevel(survival.xp);
  survival.xp += Math.floor(amount);
  return getPlayerLevel(survival.xp) - before;
}

export function spendPlayerLevels(survival, levels) {
  const current = getPlayerLevel(survival.xp);
  const cost = Math.max(0, Math.floor(levels));
  if (current < cost) return false;
  survival.xp -= getXpForLevel(current) - getXpForLevel(current - cost);
  return true;
}

export function addExhaustion(survival, amount) {
  if (survival.dead || !Number.isFinite(amount) || amount <= 0) return;
  survival.exhaustion = Math.min(20, survival.exhaustion + amount);
}

export function damageSurvival(survival, amount, options = {}) {
  const damage = Math.max(0, Math.floor(Number(amount) || 0));
  if (survival.dead || damage <= 0) return { applied: 0, died: false };
  if (!options.ignoreInvulnerability && survival.invulnerable > 0) return { applied: 0, died: false };
  const applied = Math.min(survival.health, damage);
  survival.health = Math.max(0, survival.health - damage);
  if (!options.noInvulnerability) survival.invulnerable = 0.5;
  if (survival.health === 0) {
    survival.dead = true;
    survival.deathReason = options.reason || '你倒在了荒野中';
    return { applied, died: true };
  }
  return { applied, died: false };
}

export function healSurvival(survival, amount) {
  if (survival.dead) return 0;
  const healed = Math.min(MAX_HEALTH - survival.health, Math.max(0, Math.floor(amount)));
  survival.health += healed;
  return healed;
}

export function eatFood(survival, food) {
  if (!food || survival.dead || survival.eatCooldown > 0 || survival.hunger >= MAX_HUNGER) return false;
  survival.hunger = clamp(survival.hunger + Math.max(0, food.hunger || 0), 0, MAX_HUNGER);
  survival.saturation = clamp(survival.saturation + Math.max(0, food.saturation || 0), 0, survival.hunger);
  survival.eatCooldown = 1;
  return true;
}

export function fallDamage(distance) {
  return Math.max(0, Math.floor(Number(distance) || 0) - 3);
}

export function tickSurvival(survival, delta, activity = {}) {
  const events = [];
  const elapsed = clamp(Number(delta) || 0, 0, 1);
  if (survival.dead || elapsed <= 0) return events;
  survival.invulnerable = Math.max(0, survival.invulnerable - elapsed);
  survival.eatCooldown = Math.max(0, survival.eatCooldown - elapsed);

  if (activity.moving) addExhaustion(survival, elapsed * (activity.sprinting ? 0.16 : 0.07));
  if (activity.digging) addExhaustion(survival, elapsed * 0.08);
  while (survival.exhaustion >= 4) {
    survival.exhaustion -= 4;
    if (survival.saturation > 0) survival.saturation = Math.max(0, survival.saturation - 1);
    else survival.hunger = Math.max(0, survival.hunger - 1);
  }

  if (activity.headUnderwater) {
    survival.oxygen = Math.max(0, survival.oxygen - elapsed);
    if (survival.oxygen <= 0) {
      survival.drowningTimer += elapsed;
      if (survival.drowningTimer >= 1) {
        survival.drowningTimer -= 1;
        const result = damageSurvival(survival, 1, { ignoreInvulnerability: true, reason: '你溺水了' });
        if (result.applied) events.push('drown');
        if (result.died) events.push('death');
      }
    }
  } else {
    survival.oxygen = Math.min(MAX_OXYGEN, survival.oxygen + elapsed * 4);
    survival.drowningTimer = 0;
  }

  if (survival.dead) return events;
  if (survival.hunger >= 18 && survival.health < MAX_HEALTH) {
    survival.regenTimer += elapsed;
    if (survival.regenTimer >= 4) {
      survival.regenTimer -= 4;
      if (healSurvival(survival, 1)) {
        addExhaustion(survival, 1.5);
        events.push('regen');
      }
    }
  } else {
    survival.regenTimer = 0;
  }

  if (survival.hunger <= 0) {
    survival.starveTimer += elapsed;
    if (survival.starveTimer >= 4) {
      survival.starveTimer -= 4;
      const result = damageSurvival(survival, 1, { ignoreInvulnerability: true, reason: '你饿死了' });
      if (result.applied) events.push('starve');
      if (result.died) events.push('death');
    }
  } else {
    survival.starveTimer = 0;
  }
  return events;
}
