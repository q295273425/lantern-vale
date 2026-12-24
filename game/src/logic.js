// Lantern Vale — pure world logic (no DOM), shared by the game and selftests.
// A hand-built open valley: eight districts joined by roads, a river crossed
// by two bridges or a boat, and a quest chain that walks the whole map.

export const WORLD = { w: 3600, h: 2600 };

// Terrain bands by x/y. Water is the river + lake; roads are polylines.
export const RIVER = [
  [1780, -60], [1720, 420], [1860, 860], [1760, 1300],
  [1900, 1740], [1840, 2050], [2060, 2230], [2380, 2140],
];
// A canal branches west from the river to Saltwind Harbor, so the boat
// can sail harbor -> river -> lake -> Lantern Point in one crossing.
export const CANAL = [
  [1840, 2050], [1420, 2240], [980, 2340], [640, 2380],
];
export const LAKE = { x: 2820, y: 2050, rx: 560, ry: 380 };

export const LANDMARKS = [
  { id: 'town',    name: 'Emberwick Town',  x: 760,  y: 1420, icon: '⌂', color: '#ffb454' },
  { id: 'harbor',  name: 'Saltwind Harbor', x: 560,  y: 2240, icon: '⚓', color: '#6fd3e7' },
  { id: 'forest',  name: 'Pinewhisper Wood',x: 700,  y: 520,  icon: '♣', color: '#7ed491' },
  { id: 'windmill',name: 'Windmill Hills',  x: 1500, y: 620,  icon: '✿', color: '#ffd97a' },
  { id: 'keep',    name: 'Ruined Keep',     x: 2620, y: 560,  icon: '♜', color: '#c9a7eb' },
  { id: 'crystal', name: 'Crystal Hollow',  x: 3120, y: 1180, icon: '◆', color: '#8ef2ff' },
  { id: 'lighthouse', name: 'Lantern Point',x: 3220, y: 2260, icon: '✦', color: '#ffe9a3' },
  { id: 'shrine',  name: 'Shrine of First Light', x: 2050, y: 1500, icon: '☀', color: '#fff3c4' },
];

// Roads connect the districts; the golden route is drawn on the map.
export const ROADS = [
  [[760, 1420], [1050, 1330], [1420, 1280], [1760, 1300], [2050, 1500], [2480, 1400], [2900, 1300], [3120, 1180]],
  [[760, 1420], [700, 980], [700, 520]],
  [[760, 1420], [660, 1850], [560, 2240]],
  [[1050, 1330], [1280, 950], [1500, 620], [2050, 560], [2620, 560]],
  [[2480, 1400], [2620, 560]],
  [[2900, 1300], [3050, 1750], [3220, 2260]],
];
export const BRIDGES = [
  { x: 1760, y: 1300, w: 300, h: 74, name: 'Old Stone Bridge' },
  { x: 1790, y: 605, w: 320, h: 74, name: 'North Ford Bridge' },
];

export const NPCS = [
  { id: 'mara', name: 'Mayor Mara', x: 820, y: 1360, color: '#e76f8a', role: 'quest' },
  { id: 'finn', name: 'Fisher Finn', x: 620, y: 2180, color: '#5aa9e6', role: 'boat' },
  { id: 'wren', name: 'Wren the Herbalist', x: 740, y: 560, color: '#63b995', role: 'quest' },
  { id: 'odo', name: 'Miller Odo', x: 1460, y: 660, color: '#e0b458', role: 'quest' },
  { id: 'sable', name: 'Sable, Keeper', x: 3180, y: 2200, color: '#b8a7e8', role: 'quest' },
  { id: 'pip', name: 'Pip', x: 700, y: 1500, color: '#f2a65a', role: 'chat' },
  { id: 'una', name: 'Una', x: 900, y: 1480, color: '#7fb5b5', role: 'chat' },
];

export const QUESTS = [
  { id: 'oil', title: 'Oil for the Harbor Lanterns', from: 'mara',
    text: 'Take this crate of lantern oil to Fisher Finn at Saltwind Harbor.',
    target: { x: 620, y: 2180, label: 'Fisher Finn · Saltwind Harbor' }, reward: 30 },
  { id: 'herbs', title: 'Moonpetal for Wren', from: 'wren',
    text: 'Gather 5 moonpetals in Pinewhisper Wood and bring them to Wren.',
    target: { x: 740, y: 560, label: 'Wren · Pinewhisper Wood' }, reward: 40, gather: { kind: 'moonpetal', need: 5 } },
  { id: 'shards', title: 'Star Shards of the Keep', from: 'odo',
    text: 'Recover 4 star shards around the Ruined Keep, then light the Shrine of First Light.',
    target: { x: 2050, y: 1500, label: 'Shrine of First Light' }, reward: 80, gather: { kind: 'shard', need: 4 } },
  { id: 'beacon', title: 'Light Lantern Point', from: 'sable',
    text: 'Carry the First Flame east and light the great beacon at Lantern Point.',
    target: { x: 3220, y: 2260, label: 'Lantern Point beacon' }, reward: 120 },
];

export function dist(ax, ay, bx, by) { return Math.hypot(bx - ax, by - ay); }

function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
  return dist(px, py, ax + t * dx, ay + t * dy);
}

function lineDist(line, x, y) {
  let best = 1e9;
  for (let i = 0; i + 1 < line.length; i++)
    best = Math.min(best, segDist(x, y, line[i][0], line[i][1], line[i + 1][0], line[i + 1][1]));
  return best;
}
export function riverDist(x, y) { return lineDist(RIVER, x, y); }
export function canalDist(x, y) { return lineDist(CANAL, x, y); }
export function inLake(x, y) {
  const dx = (x - LAKE.x) / LAKE.rx, dy = (y - LAKE.y) / LAKE.ry;
  return dx * dx + dy * dy < 1;
}
export function onBridge(x, y) {
  return BRIDGES.some(b => Math.abs(x - b.x) < b.w / 2 && Math.abs(y - b.y) < b.h / 2);
}
export function isWater(x, y) {
  if (onBridge(x, y)) return false;
  return riverDist(x, y) < 78 || canalDist(x, y) < 58 || inLake(x, y);
}
export function onRoad(x, y) {
  for (const road of ROADS)
    for (let i = 0; i + 1 < road.length; i++)
      if (segDist(x, y, road[i][0], road[i][1], road[i + 1][0], road[i + 1][1]) < 46) return true;
  return onBridge(x, y);
}
export function biomeAt(x, y) {
  if (isWater(x, y)) return 'water';
  if (dist(x, y, 700, 520) < 560) return 'forest';
  if (dist(x, y, 2620, 560) < 620 || dist(x, y, 3120, 1180) < 520) return 'highland';
  if (y > 2050 && x < 1300) return 'shore';
  if (dist(x, y, 1500, 620) < 640) return 'hills';
  return 'meadow';
}

// Deterministic scatter so every visit (and screenshot) sees the same vale.
export function scatter(seed, count, accept) {
  let s = seed >>> 0;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const out = [];
  let guard = count * 40;
  while (out.length < count && guard-- > 0) {
    const x = 60 + rnd() * (WORLD.w - 120), y = 60 + rnd() * (WORLD.h - 120);
    const item = { x, y, r: rnd(), k: rnd() };
    if (!accept || accept(item)) out.push(item);
  }
  return out;
}

export const TREES = scatter(12345, 520, t =>
  !isWater(t.x, t.y) && !onRoad(t.x, t.y) &&
  LANDMARKS.every(l => dist(t.x, t.y, l.x, l.y) > 280) &&
  dist(t.x, t.y, 760, 1520) > 240 &&
  (biomeAt(t.x, t.y) === 'forest' ? t.k < 0.92 : t.k < 0.30));
export const ROCKS = scatter(777, 130, t =>
  !isWater(t.x, t.y) && !onRoad(t.x, t.y) &&
  LANDMARKS.every(l => dist(t.x, t.y, l.x, l.y) > 260) &&
  dist(t.x, t.y, 760, 1520) > 260);
export const FLOWERS = scatter(4242, 700, t => !isWater(t.x, t.y));
export const MOONPETALS = scatter(99, 14, t =>
  dist(t.x, t.y, 700, 520) < 520 && !isWater(t.x, t.y) && !onRoad(t.x, t.y));
export const SHARDS = [
  { x: 2440, y: 420 }, { x: 2820, y: 430 }, { x: 2520, y: 760 },
  { x: 2980, y: 900 }, { x: 3120, y: 1080 }, { x: 2280, y: 640 },
];
export const SLIMES = scatter(31337, 16, t =>
  !isWater(t.x, t.y) && !onRoad(t.x, t.y) &&
  LANDMARKS.every(l => dist(t.x, t.y, l.x, l.y) > 440));

export function createState() {
  return {
    x: 760, y: 1520, vx: 0, vy: 0, face: 1, mode: 'foot', // foot | horse | boat
    hp: 100, stamina: 100, coins: 12, time: 0.32, // day fraction
    quest: 0, questStage: 'talk', gathered: 0, done: [],
    petals: MOONPETALS.map(p => ({ ...p, taken: false })),
    shards: SHARDS.map(p => ({ ...p, taken: false })),
    discovered: ['town'], beaconLit: false, won: false, playSeconds: 0,
  };
}

export const BUILDINGS = [
  { x: 600, y: 1300, r: 72 }, { x: 920, y: 1290, r: 72 }, { x: 560, y: 1560, r: 72 },
  { x: 960, y: 1560, r: 72 }, { x: 760, y: 1210, r: 72 }, { x: 410, y: 2180, r: 66 },
  { x: 890, y: 610, r: 60 }, { x: 1500, y: 620, r: 58 }, { x: 2620, y: 560, r: 150 },
  { x: 3220, y: 2260, r: 52 },
];
export const SPEEDS = { foot: 235, run: 360, horse: 520, boat: 430 };

export function tryMove(st, dx, dy, dt, running) {
  const speed = st.mode === 'horse' ? SPEEDS.horse
    : st.mode === 'boat' ? SPEEDS.boat
    : (running && st.stamina > 1 ? SPEEDS.run : SPEEDS.foot);
  const len = Math.hypot(dx, dy) || 1;
  const nx = Math.max(40, Math.min(WORLD.w - 40, st.x + (dx / len) * speed * dt));
  const ny = Math.max(40, Math.min(WORLD.h - 40, st.y + (dy / len) * speed * dt));
  const water = isWater(nx, ny);
  if (st.mode === 'boat') {
    if (!water && !onBridge(nx, ny)) return false; // boat stays afloat
  } else if (water) return false; // feet and hooves stay dry
  // Trees and rocks block (small radius, slide-friendly: axis fallback).
  const blocked = (x, y) =>
    TREES.some(t => dist(x, y, t.x, t.y) < 14) ||
    ROCKS.some(t => dist(x, y, t.x, t.y) < 24) ||
    BUILDINGS.some(b => dist(x, y, b.x, b.y) < b.r);
  if (st.mode !== 'boat' && blocked(nx, ny)) {
    if (!blocked(nx, st.y) && !isWater(nx, st.y)) { st.x = nx; return true; }
    if (!blocked(st.x, ny) && !isWater(st.x, ny)) { st.y = ny; return true; }
    return false;
  }
  st.x = nx; st.y = ny;
  if (dx) st.face = dx > 0 ? 1 : -1;
  return true;
}

export function nearestNpc(st, range = 95) {
  let best = null, bd = range;
  for (const n of NPCS) {
    const d = dist(st.x, st.y, n.x, n.y);
    if (d < bd) { bd = d; best = n; }
  }
  return best;
}

export function currentQuest(st) { return QUESTS[st.quest] || null; }

export function questTarget(st) {
  const q = currentQuest(st);
  if (!q) return null;
  if (st.questStage === 'talk') {
    const npc = NPCS.find(n => n.id === q.from);
    return { x: npc.x, y: npc.y, label: 'Talk to ' + npc.name };
  }
  if (st.questStage === 'gather' && q.gather) {
    const pool = q.gather.kind === 'moonpetal' ? st.petals : st.shards;
    let best = null, bd = 1e9;
    for (const item of pool) {
      if (item.taken) continue;
      const d = dist(st.x, st.y, item.x, item.y);
      if (d < bd) { bd = d; best = item; }
    }
    if (best) return { x: best.x, y: best.y,
      label: 'Nearest ' + q.gather.kind + ' · ' + st.gathered + ' / ' + q.gather.need };
  }
  return q.target;
}

// Advance the quest chain. Returns an event string for the UI, or null.
export function interact(st) {
  const q = currentQuest(st);
  const npc = nearestNpc(st);
  if (!q) {
    if (!st.beaconLit && dist(st.x, st.y, 3220, 2260) < 130) return lightBeacon(st);
    return npc ? 'chat:' + npc.id : null;
  }
  if (st.questStage === 'talk') {
    if (npc && npc.id === q.from) {
      st.questStage = q.gather ? 'gather' : 'deliver';
      st.gathered = 0;
      return 'accept:' + q.id;
    }
    return npc ? 'chat:' + npc.id : null;
  }
  if (q.gather && st.questStage === 'gather') {
    const pool = q.gather.kind === 'moonpetal' ? st.petals : st.shards;
    const item = pool.find(p => !p.taken && dist(st.x, st.y, p.x, p.y) < 80);
    if (item) {
      item.taken = true; st.gathered++;
      if (st.gathered >= q.gather.need) st.questStage = 'deliver';
      return 'gather:' + st.gathered + '/' + q.gather.need;
    }
    return npc ? 'chat:' + npc.id : null;
  }
  if (st.questStage === 'deliver' && dist(st.x, st.y, q.target.x, q.target.y) < 150) {
    st.coins += q.reward; st.done.push(q.id);
    const finished = q.id;
    st.quest++; st.questStage = 'talk'; st.gathered = 0;
    if (finished === 'beacon') return lightBeacon(st);
    return 'complete:' + finished;
  }
  return npc ? 'chat:' + npc.id : null;
}

function lightBeacon(st) {
  st.beaconLit = true; st.won = true;
  return 'beacon';
}

export function discover(st) {
  const fresh = [];
  for (const l of LANDMARKS)
    if (!st.discovered.includes(l.id) && dist(st.x, st.y, l.x, l.y) < 340) {
      st.discovered.push(l.id); fresh.push(l);
    }
  return fresh;
}

export function grade(st) {
  const score = st.done.length * 18 + st.discovered.length * 5 +
    (st.beaconLit ? 15 : 0) + Math.min(5, st.coins / 40);
  return score >= 115 ? 'S' : score >= 92 ? 'A' : score >= 66 ? 'B' : score >= 40 ? 'C' : 'D';
}
