export const MAP_RADIUS = 4;
export const RUIN_GRID_CHUNKS = 24;
export const RUIN_BLOCK_SPACING = RUIN_GRID_CHUNKS * 16;

function hash2(x, z, seed) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263) ^ Math.imul(seed | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

export function createExplorationState() {
  return { visitedChunks: [], discoveredRuins: [], claimedRuins: [] };
}

export function restoreExplorationState(data) {
  const visitedChunks = Array.isArray(data?.visitedChunks)
    ? [...new Set(data.visitedChunks.filter((key) => typeof key === 'string' && /^-?\d+,-?\d+$/.test(key)))].slice(0, 100000)
    : [];
  const discoveredRuins = Array.isArray(data?.discoveredRuins)
    ? [...new Set(data.discoveredRuins.filter((id) => typeof id === 'string' && /^-?\d+,-?\d+$/.test(id)))].slice(0, 10000)
    : [];
  const claimedRuins = Array.isArray(data?.claimedRuins)
    ? [...new Set(data.claimedRuins.filter((id) => typeof id === 'string' && /^-?\d+,-?\d+$/.test(id)))].slice(0, 10000)
    : [];
  return { visitedChunks, discoveredRuins, claimedRuins };
}

export function recordExploredChunk(state, cx, cz) {
  const key = `${cx},${cz}`;
  if (state.visitedChunks.includes(key)) return false;
  state.visitedChunks.push(key);
  if (state.visitedChunks.length > 100000) state.visitedChunks.shift();
  return true;
}

export function getRuinSite(seed, gx, gz) {
  const jitterX = Math.floor((hash2(gx, gz, seed + 9101) - 0.5) * 160);
  const jitterZ = Math.floor((hash2(gx, gz, seed + 9102) - 0.5) * 160);
  return {
    id: `${gx},${gz}`,
    x: Math.floor((gx + 0.5) * RUIN_BLOCK_SPACING) + jitterX,
    z: Math.floor((gz + 0.5) * RUIN_BLOCK_SPACING) + jitterZ,
    name: '荒废瞭望塔',
  };
}

export function getRuinSitesNear(seed, cx, cz, radius = 1) {
  const sites = [];
  const minX = Math.floor((cx - radius) / RUIN_GRID_CHUNKS);
  const maxX = Math.floor((cx + radius) / RUIN_GRID_CHUNKS);
  const minZ = Math.floor((cz - radius) / RUIN_GRID_CHUNKS);
  const maxZ = Math.floor((cz + radius) / RUIN_GRID_CHUNKS);
  for (let gx = minX; gx <= maxX; gx++) {
    for (let gz = minZ; gz <= maxZ; gz++) sites.push(getRuinSite(seed, gx, gz));
  }
  return sites;
}

export function discoverNearbyRuins(state, seed, x, z, isValid = () => true) {
  const cx = Math.floor(x / 16);
  const cz = Math.floor(z / 16);
  let changed = false;
  for (const site of getRuinSitesNear(seed, cx, cz, 2)) {
    if (!isValid(site) || Math.hypot(site.x - x, site.z - z) > 32 || state.discoveredRuins.includes(site.id)) continue;
    state.discoveredRuins.push(site.id);
    changed = true;
  }
  return changed;
}

export function buildMapView(state, seed, x, z, radius = MAP_RADIUS, isValid = () => true) {
  const centerX = Math.floor(x / 16);
  const centerZ = Math.floor(z / 16);
  const visited = new Set(state.visitedChunks);
  const discovered = new Set(state.discoveredRuins);
  const ruins = getRuinSitesNear(seed, centerX, centerZ, radius).filter(isValid);
  const clueRuins = getRuinSitesNear(seed, centerX, centerZ, RUIN_GRID_CHUNKS * 2).filter(isValid);
  const cells = [];
  for (let dz = -radius; dz <= radius; dz++) {
    for (let dx = -radius; dx <= radius; dx++) {
      const cx = centerX + dx;
      const cz = centerZ + dz;
      const ruin = ruins.find((site) => Math.floor(site.x / 16) === cx && Math.floor(site.z / 16) === cz);
      cells.push({
        cx, cz, dx, dz,
        explored: visited.has(`${cx},${cz}`),
        current: dx === 0 && dz === 0,
        ruin: ruin ? { id: ruin.id, name: ruin.name, discovered: discovered.has(ruin.id) } : null,
      });
    }
  }
  const nearest = clueRuins
    .map((site) => ({ ...site, distance: Math.hypot(site.x - x, site.z - z), discovered: discovered.has(site.id) }))
    .sort((a, b) => a.distance - b.distance)[0] || null;
  return { cells, nearest, centerX, centerZ, radius };
}
