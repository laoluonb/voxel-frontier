export const WAVE_INTERVAL = 10;

const ring = (types, radius = 6) => ({ types, radius, formation: 'ring' });
const line = (types, radius = 7) => ({ types, radius, formation: 'line' });
const wedge = (types, radius = 7) => ({ types, radius, formation: 'wedge' });

export const WAVE_PLANS = Object.freeze({
  mine_line: Object.freeze([
    { key: 'camp', name: '营地外围', center: [0, 61, 18], ...ring(['rail_walker', 'rail_walker', 'rail_walker'], 6) },
    { key: 'railway', name: '铁路巡逻队', center: [0, 61, 42], ...wedge(['rail_walker', 'rail_walker', 'gate_warden', 'rail_walker'], 7) },
    { key: 'mine', name: '矿洞封锁线', center: [0, 54, 96], ...line(['gate_warden', 'gate_warden', 'dock_brute', 'elite_orange'], 6) },
    { key: 'dock', name: '装卸站防线', center: [0, 59, 120], ...ring(['dock_brute', 'gate_warden', 'dock_brute', 'rail_walker', 'gate_warden'], 7) },
    { key: 'boss', name: '矿脉巨像', center: [0, 59, 123], boss: 'colossus' },
  ]),
  woodland: Object.freeze([
    { key: 'forest_gate', name: '林缘伏击', center: [0, 61, 17], ...wedge(['rail_walker', 'rail_walker', 'rail_walker'], 6) },
    { key: 'forest_trail', name: '松影小径', center: [-30, 63, 18], ...line(['rail_walker', 'rail_walker', 'rail_walker', 'rail_walker'], 7) },
    { key: 'forest_clearing', name: '林间空地', center: [-57, 65, 18], ...ring(['rail_walker', 'rail_walker', 'elite_orange', 'rail_walker', 'rail_walker'], 7) },
    { key: 'forest_ravine', name: '沉林矿谷', center: [0, 54, 96], ...wedge(['gate_warden', 'rail_walker', 'gate_warden', 'dock_brute', 'rail_walker'], 7) },
    { key: 'boss', name: '华子橙', center: [0, 59, 123], boss: 'hanako' },
  ]),
  quarry: Object.freeze([
    { key: 'quarry_gate', name: '采石营地突围', center: [0, 61, 17], ...line(['gate_warden', 'gate_warden', 'dock_brute'], 6) },
    { key: 'quarry_road', name: '石场运输线', center: [30, 60, 59], ...wedge(['gate_warden', 'dock_brute', 'gate_warden', 'dock_brute'], 7) },
    { key: 'quarry_pit', name: '露天采场', center: [56, 60, 59], ...ring(['dock_brute', 'gate_warden', 'elite_orange', 'dock_brute', 'gate_warden'], 7) },
    { key: 'quarry_depths', name: '矿坑深处', center: [0, 54, 96], ...line(['dock_brute', 'gate_warden', 'dock_brute', 'elite_orange', 'gate_warden', 'dock_brute'], 7) },
    { key: 'boss', name: '矿脉巨像', center: [0, 59, 123], boss: 'colossus' },
  ]),
});

export function getWavePlan(routeId) {
  return WAVE_PLANS[routeId] || WAVE_PLANS.mine_line;
}
