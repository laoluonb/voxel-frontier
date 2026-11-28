export function createFishingState() {
  return { active: false, waiting: 0, bite: false, biteTimer: 0 };
}

export function castFishing(state, random = Math.random) {
  state.active = true;
  state.bite = false;
  state.waiting = 4 + random() * 5;
  state.biteTimer = 0;
  return true;
}

export function updateFishing(state, delta) {
  if (!state.active || !Number.isFinite(delta) || delta <= 0) return [];
  const events = [];
  if (state.bite) {
    state.biteTimer -= delta;
    if (state.biteTimer <= 0) {
      state.active = false;
      state.bite = false;
      events.push('escape');
    }
    return events;
  }
  state.waiting -= delta;
  if (state.waiting <= 0) {
    state.bite = true;
    state.biteTimer = 1.4;
    events.push('bite');
  }
  return events;
}

export function reelFishing(state) {
  if (!state.active) return { ok: false, caught: false };
  const caught = state.bite;
  state.active = false;
  state.bite = false;
  state.waiting = 0;
  state.biteTimer = 0;
  return { ok: true, caught };
}
