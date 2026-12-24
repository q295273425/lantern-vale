// Lantern Vale selftests — pure logic, run: node tools/selftest.mjs
import * as L from '../game/src/logic.js';

let pass = 0, fail = 0;
function ok(cond, name) {
  if (cond) { pass++; console.log('ok -', name); }
  else { fail++; console.log('FAIL -', name); }
}

// World shape
ok(L.LANDMARKS.length === 8, 'eight landmarks / districts');
ok(L.QUESTS.length === 4, 'four-task quest chain');
ok(L.isWater(1760, 900) || L.riverDist(1760, 900) < 200, 'river runs through the vale');
ok(!L.isWater(1760, 1300) && L.onBridge(1760, 1300), 'Old Stone Bridge crosses the river dry');
ok(L.isWater(2820, 2050), 'the lake is water');
ok(L.biomeAt(700, 520) === 'forest', 'Pinewhisper Wood is forest biome');
ok(L.onRoad(1050, 1330), 'roads join the districts');
ok(L.TREES.length > 200 && L.FLOWERS.length > 300, 'deterministic scatter is dense');
ok(L.MOONPETALS.length >= 8 && L.SHARDS.length >= 5, 'gatherables exceed quest needs');

// Movement rules
const st = L.createState();
ok(st.mode === 'foot' && st.quest === 0, 'starts on foot in Emberwick');
const x0 = st.x;
for (let i = 0; i < 60; i++) L.tryMove(st, 1, 0, 1 / 60, false);
ok(st.x > x0 + 120, 'walking east moves the character');
st.x = 1600; st.y = 1300;
for (let i = 0; i < 240; i++) L.tryMove(st, 1, 0, 1 / 60, true);
ok(st.x > 1900, 'running crosses the bridge to the east bank');
st.x = 1700; st.y = 1050; // riverbank, no bridge here
for (let i = 0; i < 240; i++) L.tryMove(st, 1, 0, 1 / 60, false);
ok(!L.isWater(st.x, st.y), 'feet cannot walk into the river');
st.mode = 'boat'; st.x = 1780; st.y = 1100;
for (let i = 0; i < 120; i++) L.tryMove(st, 0, 1, 1 / 60, false);
ok(st.y > 1500 && (L.isWater(st.x, st.y) || L.onBridge(st.x, st.y)), 'boat sails down the river');
const boatY = st.y;
for (let i = 0; i < 240; i++) L.tryMove(st, -1, 0, 1 / 60, false);
ok(L.isWater(st.x, st.y) || L.onBridge(st.x, st.y), 'boat cannot sail onto dry land');
st.mode = 'horse'; st.x = 760; st.y = 1520;
const hx = st.x;
for (let i = 0; i < 60; i++) L.tryMove(st, 1, -0.28, 1 / 60, false);
ok(st.x - hx > 380, 'horse gallops far faster than walking');

// Full quest chain, walked end to end (teleport between legs, real interact)
const g = L.createState();
const go = (x, y) => { g.x = x; g.y = y; };
go(820, 1360); ok(L.interact(g) === 'accept:oil', 'accept oil task from Mayor Mara');
ok(L.questTarget(g).label.includes('Saltwind'), 'golden route points to the harbor');
go(620, 2180); ok(L.interact(g) === 'complete:oil' && g.coins > 12, 'deliver oil, earn coins');
go(740, 560); ok(L.interact(g) === 'accept:herbs', 'accept moonpetal task from Wren');
for (const p of g.petals.slice(0, 5)) { go(p.x, p.y); L.interact(g); }
ok(g.gathered === 5 && g.questStage === 'deliver', 'gathered 5 moonpetals');
go(740, 560); ok(L.interact(g) === 'complete:herbs', 'deliver moonpetals');
go(1460, 660); ok(L.interact(g) === 'accept:shards', 'accept star shard task from Odo');
for (const p of g.shards.slice(0, 4)) { go(p.x, p.y); L.interact(g); }
ok(g.gathered === 4 && g.questStage === 'deliver', 'recovered 4 star shards');
go(2050, 1500); ok(L.interact(g) === 'complete:shards', 'light the Shrine of First Light');
go(3180, 2200); ok(L.interact(g) === 'accept:beacon', 'accept beacon task from Sable');
go(3220, 2260); ok(L.interact(g) === 'beacon' && g.beaconLit && g.won, 'light Lantern Point and win');
ok(g.done.length === 4, 'all four tasks complete');

// Discovery + grade
const d = L.createState();
for (const l of L.LANDMARKS) { d.x = l.x; d.y = l.y; L.discover(d); }
ok(d.discovered.length === 8, 'visiting every district discovers all eight');
d.done = ['oil', 'herbs', 'shards', 'beacon']; d.beaconLit = true; d.coins = 200;
ok(L.grade(d) === 'S', 'full completion earns grade S');
ok(L.grade(L.createState()) === 'D', 'a fresh start grades D');

// Water route: harbor canal -> river -> lake is one connected crossing
ok(L.isWater(880, 2380), 'canal reaches Saltwind Harbor dock');
ok(L.isWater(2060, 2230) && L.isWater(2380, 2140), 'river flows into the lake');
ok(L.onBridge(1790, 605) && !L.isWater(1790, 605), 'North Ford Bridge carries the windmill-keep road');
const gt = L.createState();
gt.quest = 2; gt.questStage = 'gather'; gt.x = 2620; gt.y = 560;
ok(L.dist(gt.x, gt.y, L.questTarget(gt).x, L.questTarget(gt).y) < 700,
  'gather marker points at a shard, not the shrine');

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
