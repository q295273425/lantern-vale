// Lantern Vale — rendering, input, HUD, map and staged screenshots.
import * as L from './logic.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
let W = 1280, H = 720;
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = W * dpr; canvas.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize); resize();

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const st = L.createState();
let screen = shot ? 'play' : 'title'; // title | play | map | win
let dialogue = null, toast = null, toastT = 0, banner = null, bannerT = 0;
let cam = { x: st.x, y: st.y };
let keys = {}, mouse = { x: 0, y: 0, down: false };
let slimes = L.SLIMES.map((s, i) => ({ x: s.x, y: s.y, hp: 3, ph: i * 1.7, vx: 0, vy: 0 }));
let particles = [], swingT = 0, hurtT = 0, horse = { x: 905, y: 1680 }, boat = { x: 1785, y: 1460 };
let audio = null, muted = false;
let zoom = 1; // mouse wheel / +/- : 0.45 panorama .. 1.35 close
let guide = { talk: false, ride: false, map: false }; // opening checklist

function beep(freq, dur = 0.12, type = 'sine', gain = 0.05) {
  if (muted || shot) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(gain, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + dur);
    o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + dur);
  } catch (e) { /* sound is optional */ }
}
function say(text, who) { dialogue = { text, who }; }
function showToast(text) { toast = text; toastT = 3.2; }
function showBanner(text) { banner = text; bannerT = 3.4; }

// ---- staged screenshot scenes (real renders of the same world) ----
function stage(name) {
  if (name === 'hero') {
    st.x = 1760; st.y = 1300; st.mode = 'horse'; st.face = 1; st.time = 0.60; st.coins = 86;
    st.quest = 2; st.questStage = 'deliver'; st.gathered = 4; st.done = ['oil', 'herbs'];
    st.discovered = L.LANDMARKS.map(l => l.id);
    guide = { talk: true, ride: true, map: true }; zoom = 0.62;
    showToast('Eight districts, one river, one beacon — cross it all');
  } else if (name === 'town') {
    st.x = 760; st.y = 1610; st.mode = 'foot'; st.time = 0.36;
    st.quest = 0; st.questStage = 'deliver'; st.coins = 12;
    st.discovered = ['town', 'harbor', 'forest'];
    say('Take this crate of lantern oil to Fisher Finn at Saltwind Harbor. The road south is safe — mostly.', 'Mayor Mara');
  } else if (name === 'map') {
    st.x = 1760; st.y = 1360; st.mode = 'horse'; st.time = 0.42; st.coins = 86;
    st.quest = 2; st.questStage = 'gather'; st.gathered = 2; st.done = ['oil', 'herbs'];
    st.discovered = L.LANDMARKS.map(l => l.id);
    guide = { talk: true, ride: true, map: true };
    screen = 'map';
  } else if (name === 'ride') {
    st.x = 1752; st.y = 1300; st.mode = 'horse'; st.face = 1; st.time = 0.55; st.coins = 88;
    st.quest = 2; st.questStage = 'gather'; st.gathered = 2; st.done = ['oil', 'herbs'];
    st.discovered = ['town', 'forest', 'windmill', 'harbor', 'shrine'];
    guide = { talk: true, ride: true, map: true };
    showToast('Crossing the Old Stone Bridge toward the Shrine of First Light');
  } else if (name === 'night' || name === 'beacon') {
    st.x = 3010; st.y = 2380; st.mode = 'boat'; st.time = 0.0; st.coins = 202;
    st.quest = 4; st.questStage = 'talk'; st.beaconLit = true;
    st.done = ['oil', 'herbs', 'shards', 'beacon'];
    st.discovered = L.LANDMARKS.map(l => l.id);
    guide = { talk: true, ride: true, map: true };
    showToast('Lantern Point burns bright — the vale is yours to roam');
  }
  cam = { x: st.x, y: st.y };
  if (name === 'town') cam = { x: 760, y: 1470 };
  if (name === 'night' || name === 'beacon') cam = { x: 3060, y: 2190 };
  if (name === 'hero') cam = { x: 1680, y: 1370 };
}
if (shot) stage(shot);

// ---- input ----
window.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  keys[k] = true;
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  if (screen === 'title' && (k === 'enter' || k === ' ')) { screen = 'play'; beep(660); showToast('Welcome to Emberwick — walk to Mayor Mara by the fountain, press E'); return; }
  if (k === 'm' || k === 'tab') { e.preventDefault(); screen = screen === 'map' ? 'play' : 'map'; guide.map = true; beep(520, 0.07); return; }
  if (k === 'escape') { screen = 'play'; dialogue = null; return; }
  if (screen !== 'play') return;
  if (k === 'e') doInteract();
  if (k === 'f') toggleMount();
  if (k === ' ' || k === 'j') swing();
  if (k === 'n') muted = !muted;
  if (k === '+' || k === '=') zoom = Math.min(1.35, zoom * 1.15);
  if (k === '-') zoom = Math.max(0.45, zoom / 1.15);
});
window.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
canvas.addEventListener('wheel', e => { e.preventDefault(); zoom = Math.max(0.45, Math.min(1.35, zoom * (e.deltaY < 0 ? 1.12 : 0.89))); }, { passive: false });
canvas.addEventListener('pointermove', e => { mouse.x = e.clientX; mouse.y = e.clientY; });
canvas.addEventListener('pointerdown', e => {
  mouse.down = true;
  if (screen === 'title') { screen = 'play'; showToast('Welcome to Emberwick — walk to Mayor Mara by the fountain, press E'); return; }
  if (screen === 'play') swing();
});
window.addEventListener('pointerup', () => { mouse.down = false; });

function toggleMount() {
  if (st.mode === 'horse') {
    st.mode = 'foot';
    for (const [dx, dy] of [[44, 24], [-44, 24], [44, -24], [-44, -24], [0, 56]]) {
      if (!L.isWater(st.x + dx, st.y + dy)) { horse = { x: st.x + dx, y: st.y + dy }; break; }
    }
    showToast('You dismount. Bramble waits here.'); return;
  }
  if (st.mode === 'boat') {
    // step ashore: probe a ring for dry land
    for (let a = 0; a < 16; a++) {
      const x = st.x + Math.cos(a / 16 * 6.283) * 95, y = st.y + Math.sin(a / 16 * 6.283) * 95;
      if (!L.isWater(x, y)) { boat = { x: st.x, y: st.y }; st.x = x; st.y = y; st.mode = 'foot'; showToast('You step ashore.'); return; }
    }
    showToast('No shore in reach — sail closer to land.'); return;
  }
  if (L.dist(st.x, st.y, horse.x, horse.y) < 110) { st.mode = 'horse'; guide.ride = true; showToast('You mount Bramble. Gallop with WASD!'); beep(440); return; }
  if (L.dist(st.x, st.y, boat.x, boat.y) < 130) { st.x = boat.x; st.y = boat.y; st.mode = 'boat'; guide.ride = true; showToast('You cast off. Sail the river and the lake!'); beep(392); return; }
  showToast('Nothing to mount here — Bramble and the boat wait where you left them.');
}

const CHAT = {
  mara: 'Emberwick glows because everyone carries one lantern for someone else. That is the whole secret.',
  finn: 'Canal runs east from my dock to the river, then south to the lake and Lantern Point. Boat is yours whenever, friend.',
  wren: 'Moonpetals only open where the pines hum. Follow the sparkle, mind the slimes.',
  odo: 'Windmill turns, valley eats. Star shards fell on the Keep years ago — still warm, they say.',
  sable: 'I have kept this light unlit for forty years, waiting for a flame worth carrying. Perhaps today.',
  pip: 'I saw a slime wearing a leaf like a hat! Best day ever. Press M to see the whole vale!',
  una: 'Ride Bramble if your feet tire — she is faster than the wind off Windmill Hills. F to mount.',
};
function doInteract() {
  if (dialogue) { dialogue = null; return; }
  const ev = L.interact(st);
  if (!ev) { showToast('Nothing here. Follow the golden marker — M opens the map.'); return; }
  const q = L.currentQuest(st);
  if (ev.startsWith('accept:')) { guide.talk = true; say(L.QUESTS[st.quest].text, L.NPCS.find(n => n.id === L.QUESTS[st.quest].from).name); showToast('New task: ' + L.QUESTS[st.quest].title); beep(784); }
  else if (ev.startsWith('gather:')) { showToast('Gathered ' + ev.slice(7) + (st.questStage === 'deliver' ? ' — now deliver it!' : '')); beep(988); sparkle(st.x, st.y - 30, '#b8f2c9'); }
  else if (ev.startsWith('complete:')) {
    const doneQ = L.QUESTS.find(x => x.id === ev.slice(9));
    showBanner('Task complete · ' + doneQ.title + '  +' + doneQ.reward + ' coins');
    beep(1046, 0.25); sparkle(st.x, st.y - 40, '#ffe9a3');
    if (q) showToast('Next: talk to ' + L.NPCS.find(n => n.id === q.from).name);
  }
  else if (ev === 'beacon') { screen = 'win'; beep(1318, 0.5); }
  else if (ev.startsWith('chat:')) { const id = ev.slice(5); guide.talk = true; say(CHAT[id], L.NPCS.find(n => n.id === id).name); beep(587, 0.08); }
}
function swing() {
  if (swingT > 0) return;
  swingT = 0.32; beep(220, 0.06, 'triangle', 0.03);
  for (const s of slimes) {
    if (L.dist(st.x, st.y, s.x, s.y) < 105) {
      s.hp--; s.vx = (s.x - st.x) * 4; s.vy = (s.y - st.y) * 4;
      sparkle(s.x, s.y - 16, '#9fe870');
      if (s.hp <= 0) { st.coins += 6; showToast('Slime splatted! +6 coins'); beep(880); s.x = -9999; }
    }
  }
}
function sparkle(x, y, color) {
  for (let i = 0; i < 16; i++)
    particles.push({ x, y, vx: (Math.random() - 0.5) * 160, vy: -Math.random() * 160, life: 0.8, color });
}

// ---- update ----
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!shot) update(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

function update(dt) {
  toastT -= dt; bannerT -= dt; swingT -= dt; hurtT -= dt;
  particles = particles.filter(p => (p.life -= dt) > 0);
  for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; }
  if (screen !== 'play') return;
  st.playSeconds += dt;
  st.time = (st.time + dt / 420) % 1; // a full day in seven minutes
  let dx = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0);
  let dy = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0);
  const running = keys.shift;
  if (dx || dy) {
    const moved = L.tryMove(st, dx, dy, dt, running);
    if (running && st.mode === 'foot') st.stamina = Math.max(0, st.stamina - dt * 26);
    if (moved && Math.random() < dt * 6) particles.push({ x: st.x, y: st.y + 18, vx: -dx * 30, vy: -20, life: 0.4, color: '#ffffff88' });
  } else st.stamina = Math.min(100, st.stamina + dt * 20);
  if (st.mode === 'foot' && !running) st.stamina = Math.min(100, st.stamina + dt * 10);
  st.hp = Math.min(100, st.hp + dt * 1.2);
  for (const l of L.discover(st)) { showBanner('✦  ' + l.name + ' discovered  ✦'); beep(740, 0.2); }
  // slimes hop toward the player and bump
  for (const s of slimes) {
    if (s.x < -9000) continue;
    const d = L.dist(st.x, st.y, s.x, s.y);
    s.ph += dt * 5;
    if (d < 340 && d > 46) { s.x += (st.x - s.x) / d * 62 * dt; s.y += (st.y - s.y) / d * 62 * dt; }
    s.x += s.vx * dt; s.y += s.vy * dt; s.vx *= 0.86; s.vy *= 0.86;
    if (d < 48 && hurtT <= 0 && st.mode === 'foot') {
      st.hp = Math.max(1, st.hp - 7); hurtT = 0.9; beep(160, 0.15, 'sawtooth', 0.04);
      showToast('A slime bumps you! SPACE to swing your lantern staff.');
    }
  }
  cam.x += (st.x - cam.x) * Math.min(1, dt * 5);
  cam.y += (st.y - cam.y) * Math.min(1, dt * 5);
  statusEl.textContent = 'Lantern Vale. ' + (L.currentQuest(st)?.title || 'Beacon lit') +
    '. Coins ' + st.coins + '. Press M for the map.';
}

// ---- drawing helpers ----
function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function text(str, x, y, size, color, align = 'left', weight = '700') {
  ctx.font = weight + ' ' + size + 'px Georgia, "Times New Roman", serif';
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(20,16,8,0.55)'; ctx.fillText(str, x + 1.5, y + 1.5);
  ctx.fillStyle = color; ctx.fillText(str, x, y);
}
// shrink the font until the string fits maxW (narrow windows, long hints)
function fitSize(str, size, maxW, weight = '700') {
  ctx.font = weight + ' ' + size + 'px Georgia, "Times New Roman", serif';
  const w = ctx.measureText(str).width;
  return w > maxW ? Math.max(10, size * maxW / w) : size;
}
function daylight() { // 0 night .. 1 noon
  return Math.max(0, Math.sin(st.time * Math.PI * 2 - Math.PI / 2) * 0.5 + 0.5);
}

function draw() {
  if (screen === 'title') return drawTitle();
  drawWorld();
  if (screen !== 'map') drawHud();
  if (screen === 'map') drawMap();
  if (screen === 'win') drawWin();
}

function drawTitle() {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#1d2a52'); g.addColorStop(0.55, '#7a4a7e'); g.addColorStop(1, '#e8906f');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // layered hills + lighthouse silhouette
  const hill = (base, amp, color, ph) => {
    ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 24) ctx.lineTo(x, base + Math.sin(x / 190 + ph) * amp);
    ctx.lineTo(W, H); ctx.fill();
  };
  ctx.fillStyle = '#ffe9a3'; ctx.beginPath(); ctx.arc(W * 0.78, H * 0.30, 46, 0, 7); ctx.fill();
  hill(H * 0.62, 42, '#3d4a7a', 1); hill(H * 0.74, 36, '#2c3a5e', 4); hill(H * 0.87, 26, '#1c2745', 2);
  ctx.fillStyle = '#141d33';
  ctx.fillRect(W * 0.80, H * 0.52, 30, H * 0.30);
  ctx.fillStyle = '#ffd97a'; ctx.beginPath(); ctx.arc(W * 0.80 + 15, H * 0.50, 13, 0, 7); ctx.fill();
  const beam = ctx.createLinearGradient(W * 0.80, H * 0.50, W * 0.35, H * 0.38);
  beam.addColorStop(0, 'rgba(255,233,163,0.5)'); beam.addColorStop(1, 'rgba(255,233,163,0)');
  ctx.fillStyle = beam; ctx.beginPath();
  ctx.moveTo(W * 0.80 + 10, H * 0.50); ctx.lineTo(W * 0.35, H * 0.34); ctx.lineTo(W * 0.35, H * 0.46); ctx.fill();
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = 'rgba(255,255,255,' + (0.35 + (i % 5) / 8) + ')';
    ctx.fillRect((i * 173) % W, (i * 97) % (H * 0.5), 2.4, 2.4);
  }
  text('LANTERN VALE', W / 2, H * 0.30, 76, '#fff3c4', 'center');
  text('An open valley to cross on foot, on horseback, and by boat', W / 2, H * 0.30 + 62, 24, '#ffe9d2', 'center', '400');
  text('Eight districts · one great beacon · a road that remembers you', W / 2, H * 0.30 + 98, 19, '#d9c9f2', 'center', '400');
  rr(W / 2 - 190, H * 0.68, 380, 62, 16); ctx.fillStyle = '#ffb454'; ctx.fill();
  text('▶  Begin the crossing', W / 2, H * 0.68 + 32, 27, '#3a2410', 'center');
  text('WASD move · SHIFT run · E talk / gather · F mount · SPACE swing · M map · wheel zoom', W / 2, H * 0.82, 18, '#e8ddff', 'center', '400');
}

function drawWorld() {
  const ox = W / 2 - cam.x, oy = H / 2 - cam.y;
  const dl = daylight();
  const vw = W / zoom, vh = H / zoom; // visible world size at this zoom
  ctx.save();
  ctx.translate(W / 2, H / 2); ctx.scale(zoom, zoom); ctx.translate(-W / 2, -H / 2);
  // ground: biome tint tiles
  const tile = 180;
  for (let gx = Math.floor((cam.x - vw / 2) / tile) * tile; gx < cam.x + vw / 2 + tile; gx += tile)
    for (let gy = Math.floor((cam.y - vh / 2) / tile) * tile; gy < cam.y + vh / 2 + tile; gy += tile) {
      const b = L.biomeAt(gx + tile / 2, gy + tile / 2);
      ctx.fillStyle = { meadow: '#79b657', forest: '#4e8f4a', hills: '#93bd5e', highland: '#8d9a72', shore: '#d9c48a', water: '#3f8fb5' }[b];
      ctx.fillRect(gx + ox - 1, gy + oy - 1, tile + 2, tile + 2);
    }
  // lake + river
  ctx.fillStyle = '#3f8fb5';
  ctx.beginPath(); ctx.ellipse(L.LAKE.x + ox, L.LAKE.y + oy, L.LAKE.rx, L.LAKE.ry, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = '#3f8fb5'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.lineWidth = 156; ctx.beginPath();
  L.RIVER.forEach((p, i) => i ? ctx.lineTo(p[0] + ox, p[1] + oy) : ctx.moveTo(p[0] + ox, p[1] + oy));
  ctx.stroke();
  ctx.strokeStyle = '#3f8fb5'; ctx.lineWidth = 116; ctx.beginPath();
  L.CANAL.forEach((p, i) => i ? ctx.lineTo(p[0] + ox, p[1] + oy) : ctx.moveTo(p[0] + ox, p[1] + oy));
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 5;
  for (let i = 0; i < 18; i++) {
    const p = L.RIVER[i % (L.RIVER.length - 1)], q = L.RIVER[i % (L.RIVER.length - 1) + 1];
    const t = ((i * 0.37 + performance.now() / 9000) % 1);
    const x = p[0] + (q[0] - p[0]) * t + ox + Math.sin(i * 7) * 34;
    const y = p[1] + (q[1] - p[1]) * t + oy;
    ctx.beginPath(); ctx.moveTo(x - 22, y); ctx.lineTo(x + 22, y); ctx.stroke();
  }
  // roads
  for (const road of L.ROADS) {
    ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 52; ctx.beginPath();
    road.forEach((p, i) => i ? ctx.lineTo(p[0] + ox, p[1] + oy) : ctx.moveTo(p[0] + ox, p[1] + oy));
    ctx.stroke();
    ctx.strokeStyle = '#e3c98f'; ctx.lineWidth = 38; ctx.stroke();
  }
  // golden route to the current task
  const target = L.questTarget(st);
  if (target && screen !== 'map') {
    ctx.strokeStyle = 'rgba(255,205,80,0.9)'; ctx.lineWidth = 6; ctx.setLineDash([16, 14]);
    ctx.lineDashOffset = -performance.now() / 40;
    ctx.beginPath(); ctx.moveTo(st.x + ox, st.y + oy); ctx.lineTo(target.x + ox, target.y + oy); ctx.stroke();
    ctx.setLineDash([]);
  }
  // bridges
  for (const b of L.BRIDGES) {
    ctx.fillStyle = '#9a7b55'; rr(b.x + ox - b.w / 2, b.y + oy - b.h / 2, b.w, b.h, 10); ctx.fill();
    ctx.fillStyle = '#b08d5f';
    for (let i = -6; i <= 6; i++) ctx.fillRect(b.x + ox + i * 22 - 8, b.y + oy - b.h / 2 + 5, 16, b.h - 10);
    ctx.fillStyle = '#7c5f3d';
    ctx.fillRect(b.x + ox - b.w / 2, b.y + oy - b.h / 2, b.w, 8);
    ctx.fillRect(b.x + ox - b.w / 2, b.y + oy + b.h / 2 - 8, b.w, 8);
  }
  // flowers, rocks, trees (only on screen)
  const onScr = (x, y, m = 90) => { const mm = m / zoom; return x + ox > W / 2 - vw / 2 - mm && x + ox < W / 2 + vw / 2 + mm && y + oy > H / 2 - vh / 2 - mm && y + oy < H / 2 + vh / 2 + mm; };
  for (const f of L.FLOWERS) if (onScr(f.x, f.y, 20)) {
    ctx.fillStyle = ['#ffd1e8', '#fff3a3', '#ffffff', '#c9b8ff'][Math.floor(f.r * 4)];
    ctx.beginPath(); ctx.arc(f.x + ox, f.y + oy, 3.4, 0, 7); ctx.fill();
  }
  const drawables = [];
  for (const t of L.TREES) if (onScr(t.x, t.y)) drawables.push({ y: t.y, fn: () => drawTree(t.x + ox, t.y + oy, t.r) });
  for (const r of L.ROCKS) if (onScr(r.x, r.y)) drawables.push({ y: r.y, fn: () => drawRock(r.x + ox, r.y + oy, r.r) });
  drawLandmarks(ox, oy, drawables);
  for (const n of L.NPCS) if (onScr(n.x, n.y)) drawables.push({ y: n.y, fn: () => drawPerson(n.x + ox, n.y + oy, n.color, n.name, false) });
  for (const s of slimes) if (s.x > -9000 && onScr(s.x, s.y)) drawables.push({ y: s.y, fn: () => drawSlime(s.x + ox, s.y + oy, s.ph) });
  if (st.mode !== 'horse') drawables.push({ y: horse.y, fn: () => drawHorse(horse.x + ox, horse.y + oy, 1, false) });
  if (st.mode !== 'boat') drawables.push({ y: boat.y, fn: () => drawBoat(boat.x + ox, boat.y + oy, false) });
  // gatherables
  const q = L.currentQuest(st);
  if (q && q.gather && st.questStage === 'gather') {
    const pool = q.gather.kind === 'moonpetal' ? st.petals : st.shards;
    for (const p of pool) if (!p.taken && onScr(p.x, p.y))
      drawables.push({ y: p.y, fn: () => drawGlowItem(p.x + ox, p.y + oy, q.gather.kind) });
  }
  drawables.push({ y: st.y, fn: () => drawPlayer(st.x + ox, st.y + oy) });
  drawables.sort((a, b) => a.y - b.y).forEach(d => d.fn());
  // particles
  for (const p of particles) { ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x + ox, p.y + oy, 4, 0, 7); ctx.fill(); }
  ctx.restore();
  // target marker (screen space: clamp margins hold at any zoom)
  if (target && screen !== 'map') {
    const rawX = W / 2 + (target.x - cam.x) * zoom, rawY = H / 2 + (target.y - cam.y) * zoom;
    const tx = Math.max(50, Math.min(W - 50, rawX));
    const ty = Math.max(90, Math.min(H - 90, rawY));
    const bob = Math.sin(performance.now() / 300) * 6;
    ctx.fillStyle = '#ffcd50';
    ctx.beginPath(); ctx.moveTo(tx, ty - 34 + bob); ctx.lineTo(tx - 15, ty - 62 + bob); ctx.lineTo(tx + 15, ty - 62 + bob); ctx.fill();
    text('✦', tx, ty - 78 + bob, 30, '#ffcd50', 'center');
    if (tx !== rawX || ty !== rawY) { // off-screen: arrow points the true way, with distance
      const ang = Math.atan2(rawY - H / 2, rawX - W / 2);
      ctx.save(); ctx.translate(tx, ty - 8 + bob); ctx.rotate(ang);
      ctx.fillStyle = '#ff9d2e';
      ctx.beginPath(); ctx.moveTo(26, 0); ctx.lineTo(6, -11); ctx.lineTo(6, 11); ctx.fill();
      ctx.restore();
      const paces = Math.round(L.dist(st.x, st.y, target.x, target.y) / 10);
      text(paces + ' paces', tx, ty + 16 + bob, 15, '#ffe9a3', 'center');
    }
  }
  // day/night wash + lantern glow (screen space, any zoom)
  if (dl < 0.75) {
    ctx.fillStyle = 'rgba(16,20,54,' + ((0.75 - dl) * 0.62) + ')'; ctx.fillRect(0, 0, W, H);
    if (dl < 0.35) { // stars
      for (let i = 0; i < 140; i++) {
        const sx = (i * 173 + 41) % W, sy = (i * 97 + 23) % Math.floor(H * 0.62);
        ctx.fillStyle = 'rgba(255,255,255,' + (0.25 + (i % 5) / 7) * (0.35 - dl) / 0.35 + ')';
        ctx.fillRect(sx, sy, 2.2, 2.2);
      }
      // fireflies drifting over the vale
      for (let i = 0; i < 18; i++) {
        const fx = (i * 311 + Math.sin(performance.now() / 1600 + i * 2.1) * 40 + W) % W;
        const fy = H * 0.35 + ((i * 137) % Math.floor(H * 0.55)) + Math.cos(performance.now() / 1300 + i) * 16;
        const fg = ctx.createRadialGradient(fx, fy, 1, fx, fy, 8);
        fg.addColorStop(0, 'rgba(255,240,170,0.55)'); fg.addColorStop(1, 'rgba(255,240,170,0)');
        ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(fx, fy, 8, 0, 7); ctx.fill();
      }
    }
    const glow = ctx.createRadialGradient(W / 2, H / 2, 30, W / 2, H / 2, 340);
    glow.addColorStop(0, 'rgba(255,205,110,0.34)'); glow.addColorStop(1, 'rgba(255,205,110,0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
    if (st.beaconLit) { // rotating beacon beam, world -> screen
      const bx = W / 2 + (3220 - cam.x) * zoom, by = H / 2 + (2260 - 216 - cam.y) * zoom;
      const ang = (performance.now() / 2600) % (Math.PI * 2); // full rotation
      const ex = bx + Math.cos(ang) * 760, ey = by + Math.sin(ang) * 760;
      const beam = ctx.createLinearGradient(bx, by, ex, ey);
      beam.addColorStop(0, 'rgba(255,233,163,0.55)'); beam.addColorStop(1, 'rgba(255,233,163,0)');
      ctx.fillStyle = beam; ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(ex - Math.sin(ang) * 95, ey + Math.cos(ang) * 95);
      ctx.lineTo(ex + Math.sin(ang) * 95, ey - Math.cos(ang) * 95);
      ctx.fill();
    }
  }
  // vignette
  const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(10,14,30,0.34)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
}

function drawTree(x, y, r) {
  const s = 0.8 + r * 0.7;
  ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.ellipse(x, y + 6, 26 * s, 9 * s, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#6b4a2f'; ctx.fillRect(x - 5 * s, y - 26 * s, 10 * s, 30 * s);
  const greens = ['#2f7a3d', '#3c9448', '#55ad57'];
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = greens[i];
    ctx.beginPath();
    ctx.moveTo(x, y - (86 - i * 24) * s);
    ctx.lineTo(x - (34 - i * 7) * s, y - (26 - i * 6) * s);
    ctx.lineTo(x + (34 - i * 7) * s, y - (26 - i * 6) * s);
    ctx.fill();
  }
}
function drawRock(x, y, r) {
  const s = 0.7 + r;
  ctx.fillStyle = '#8d94a0'; ctx.beginPath();
  ctx.moveTo(x - 26 * s, y + 8); ctx.lineTo(x - 12 * s, y - 22 * s);
  ctx.lineTo(x + 14 * s, y - 26 * s); ctx.lineTo(x + 28 * s, y + 8); ctx.fill();
  ctx.fillStyle = '#aab2bd'; ctx.beginPath();
  ctx.moveTo(x - 12 * s, y - 22 * s); ctx.lineTo(x + 14 * s, y - 26 * s); ctx.lineTo(x + 6 * s, y); ctx.lineTo(x - 16 * s, y); ctx.fill();
}
function drawGlowItem(x, y, kind) {
  const bob = Math.sin(performance.now() / 280 + x) * 5;
  const glow = ctx.createRadialGradient(x, y + bob, 2, x, y + bob, 44);
  glow.addColorStop(0, kind === 'shard' ? 'rgba(255,220,120,0.85)' : 'rgba(190,255,210,0.8)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y + bob, 44, 0, 7); ctx.fill();
  text(kind === 'shard' ? '✦' : '❀', x, y + bob, 34, kind === 'shard' ? '#ffe27a' : '#d8ffe2', 'center');
}
function drawSlime(x, y, ph) {
  const squash = 1 + Math.sin(ph) * 0.16;
  ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.beginPath(); ctx.ellipse(x, y + 12, 24, 8, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#69c24a'; ctx.beginPath();
  ctx.ellipse(x, y, 25 * squash, 21 / squash, 0, Math.PI, 0); ctx.fill();
  ctx.fillRect(x - 25 * squash, y - 2, 50 * squash, 12);
  ctx.fillStyle = '#173d10';
  ctx.beginPath(); ctx.arc(x - 8, y - 6, 3.4, 0, 7); ctx.arc(x + 8, y - 6, 3.4, 0, 7); ctx.fill();
  ctx.fillStyle = '#8fdc6a'; ctx.beginPath(); ctx.ellipse(x - 9, y - 14, 8, 5, -0.5, 0, 7); ctx.fill();
}
function drawPerson(x, y, color, name, isPlayer) {
  const bob = Math.sin(performance.now() / 240 + x * 0.05) * 2;
  ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.ellipse(x, y + 24, 17, 6, 0, 0, 7); ctx.fill();
  ctx.fillStyle = color; rr(x - 13, y - 16 + bob, 26, 36, 10); ctx.fill(); // cloak
  ctx.fillStyle = '#f2c49b'; ctx.beginPath(); ctx.arc(x, y - 28 + bob, 12, 0, 7); ctx.fill(); // head
  ctx.fillStyle = isPlayer ? '#2e6f8e' : '#5a4632';
  ctx.beginPath(); ctx.arc(x, y - 33 + bob, 13, Math.PI, 0); ctx.fill(); // hood / hair
  ctx.fillRect(x - 13, y - 34 + bob, 26, 5);
  if (name) text(name, x, y - 58 + bob, 15, '#ffffff', 'center');
}
function drawHorse(x, y, face, ridden) {
  ctx.save(); ctx.translate(x, y); ctx.scale(face, 1);
  const trot = ridden ? Math.sin(performance.now() / 90) * 7 : 0;
  ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.ellipse(0, 30, 52, 11, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = '#6b4a2f'; ctx.lineWidth = 9; ctx.lineCap = 'round';
  for (const [lx, ph] of [[-34, 0], [-22, 3], [30, 3], [42, 0]]) {
    ctx.beginPath(); ctx.moveTo(lx, 12); ctx.lineTo(lx + Math.sin(performance.now() / 90 + ph) * (ridden ? 12 : 0), 34); ctx.stroke();
  }
  ctx.fillStyle = '#8a5a36'; ctx.beginPath(); ctx.ellipse(0, 0, 54, 27, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(52, -26, 26, 15, -0.7, 0, 7); ctx.fill(); // neck+head
  ctx.fillStyle = '#5a3a22';
  ctx.beginPath(); ctx.ellipse(38, -34, 22, 9, -0.8, 0, 7); ctx.fill(); // mane
  ctx.beginPath(); ctx.ellipse(-56, -4 + trot * 0.3, 10, 26, 0.4, 0, 7); ctx.fill(); // tail
  ctx.fillStyle = '#c94f4f'; rr(-20, -30, 42, 20, 7); ctx.fill(); // saddle blanket
  ctx.fillStyle = '#2b1c10'; ctx.beginPath(); ctx.arc(66, -34, 3.6, 0, 7); ctx.fill();
  if (!ridden) text('Bramble · F to ride', 0, -72, 16, '#ffffff', 'center');
  ctx.restore();
}
function drawBoat(x, y, ridden) {
  const bob = Math.sin(performance.now() / 500 + x) * 3;
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath(); ctx.ellipse(x, y + 22 + bob, 62, 13, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#8a5a36'; ctx.beginPath();
  ctx.moveTo(x - 58, y + bob); ctx.lineTo(x + 58, y + bob);
  ctx.lineTo(x + 38, y + 26 + bob); ctx.lineTo(x - 38, y + 26 + bob); ctx.fill();
  ctx.fillStyle = '#a5713f'; ctx.fillRect(x - 58, y - 8 + bob, 116, 10);
  ctx.strokeStyle = '#6b4a2f'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(x, y - 6 + bob); ctx.lineTo(x, y - 86 + bob); ctx.stroke();
  ctx.fillStyle = '#fff6e0'; ctx.beginPath();
  ctx.moveTo(x + 4, y - 84 + bob); ctx.lineTo(x + 4, y - 14 + bob); ctx.lineTo(x + 48, y - 14 + bob); ctx.fill();
  ctx.fillStyle = '#ff8c5a'; ctx.beginPath();
  ctx.moveTo(x - 4, y - 80 + bob); ctx.lineTo(x - 4, y - 16 + bob); ctx.lineTo(x - 36, y - 16 + bob); ctx.fill();
  if (!ridden) text('Finn’s boat · F to sail', x, y - 108 + bob, 16, '#ffffff', 'center');
}
function drawPlayer(x, y) {
  if (st.mode === 'horse') { drawHorse(x, y + 8, st.face, true); drawPerson(x, y - 44, '#2e8e7a', 'You', true); return; }
  if (st.mode === 'boat') { drawBoat(x, y + 14, true); drawPerson(x - 18, y - 22, '#2e8e7a', 'You', true); return; }
  drawPerson(x, y, '#2e8e7a', 'You', true);
  // lantern staff + swing arc
  const sx = x + st.face * 20, sy = y - 6;
  ctx.strokeStyle = '#6b4a2f'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(sx, sy + 26); ctx.lineTo(sx + st.face * 6, sy - 44); ctx.stroke();
  const glow = ctx.createRadialGradient(sx + st.face * 6, sy - 50, 2, sx + st.face * 6, sy - 50, 52);
  glow.addColorStop(0, 'rgba(255,214,120,0.95)'); glow.addColorStop(1, 'rgba(255,214,120,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(sx + st.face * 6, sy - 50, 52, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffcd50'; rr(sx + st.face * 6 - 8, sy - 62, 16, 22, 4); ctx.fill();
  ctx.strokeStyle = '#7c5a1e'; ctx.lineWidth = 2.4; rr(sx + st.face * 6 - 8, sy - 62, 16, 22, 4); ctx.stroke();
  if (swingT > 0) {
    ctx.strokeStyle = 'rgba(255,233,163,0.85)'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(x, y - 14, 66, st.face > 0 ? -1.1 : 2.0, st.face > 0 ? 0.7 : 3.8); ctx.stroke();
  }
}

function house(x, y, w, h, wall, roof) {
  ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.beginPath(); ctx.ellipse(x, y + h / 2 + 8, w * 0.62, 12, 0, 0, 7); ctx.fill();
  ctx.fillStyle = wall; rr(x - w / 2, y - h / 2, w, h, 6); ctx.fill();
  ctx.fillStyle = roof; ctx.beginPath();
  ctx.moveTo(x - w / 2 - 14, y - h / 2 + 4); ctx.lineTo(x, y - h / 2 - h * 0.52); ctx.lineTo(x + w / 2 + 14, y - h / 2 + 4); ctx.fill();
  ctx.fillStyle = '#5a3a22'; rr(x - 13, y + h / 2 - 46, 26, 46, 8); ctx.fill();
  ctx.fillStyle = '#ffe9a3';
  ctx.fillRect(x - w / 2 + 16, y - 18, 22, 26); ctx.fillRect(x + w / 2 - 38, y - 18, 22, 26);
  ctx.strokeStyle = '#7c5a3a'; ctx.lineWidth = 3;
  ctx.strokeRect(x - w / 2 + 16, y - 18, 22, 26); ctx.strokeRect(x + w / 2 - 38, y - 18, 22, 26);
}
function drawLandmarks(ox, oy, drawables) {
  const add = (x, y, fn) => { const m = 460 / zoom; if (x + ox > W / 2 - W / zoom / 2 - m && x + ox < W / 2 + W / zoom / 2 + m && y + oy > H / 2 - H / zoom / 2 - m && y + oy < H / 2 + H / zoom / 2 + m) drawables.push({ y, fn: () => fn(x + ox, y + oy) }); };
  // Emberwick Town: plaza houses + lantern posts + market stalls
  const houses = [
    [600, 1300, '#f2ddba', '#b5543c'], [920, 1290, '#e8d3ae', '#8e5aa8'], [560, 1560, '#f6e7c8', '#3f7f8e'],
    [960, 1560, '#eed9b8', '#c96f3c'], [760, 1210, '#f9ecd2', '#a83e4f'],
  ];
  for (const [x, y, wall, roof] of houses) add(x, y, (sx, sy) => house(sx, sy, 150, 118, wall, roof));
  add(760, 1420, (x, y) => { // fountain plaza
    ctx.fillStyle = '#d9c9a8'; ctx.beginPath(); ctx.ellipse(x, y + 30, 150, 52, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#7fc4d8'; ctx.beginPath(); ctx.ellipse(x, y + 26, 62, 24, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#b8a888'; ctx.fillRect(x - 7, y - 38, 14, 58);
    ctx.fillStyle = '#ffcd50'; ctx.beginPath(); ctx.arc(x, y - 50, 13, 0, 7); ctx.fill();
    text('Emberwick Town', x, y - 96, 26, '#ffffff', 'center');
  });
  for (const [x, y, c] of [[640, 1440, '#e76f8a'], [880, 1440, '#5aa9e6']])
    add(x, y, (sx, sy) => { // market stall
      ctx.fillStyle = '#8a5a36'; ctx.fillRect(sx - 52, sy, 104, 34);
      ctx.fillStyle = c; ctx.beginPath();
      ctx.moveTo(sx - 64, sy + 2); ctx.lineTo(sx, sy - 52); ctx.lineTo(sx + 64, sy + 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      for (let i = -2; i <= 2; i++) ctx.fillRect(sx + i * 24 - 6, sy - 30 + Math.abs(i) * 7, 12, 26);
      ctx.fillStyle = '#ffb454';
      for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(sx - 36 + i * 18, sy - 4, 8, 0, 7); ctx.fill(); }
    });
  // Saltwind Harbor: dock, crates, moored boats
  add(560, 2240, (x, y) => {
    ctx.fillStyle = '#9a7b55'; ctx.fillRect(x - 40, y + 60, 340, 34);
    ctx.fillStyle = '#7c5f3d';
    for (let i = 0; i < 8; i++) ctx.fillRect(x - 30 + i * 44, y + 60, 8, 62);
    house(x - 150, y - 60, 140, 108, '#d8e6ea', '#3f6f9e');
    for (const [cx, cy] of [[90, 20], [130, 34], [104, -6]]) {
      ctx.fillStyle = '#b08d5f'; ctx.fillRect(x + cx, y + cy, 42, 42);
      ctx.strokeStyle = '#7c5f3d'; ctx.lineWidth = 3; ctx.strokeRect(x + cx, y + cy, 42, 42);
    }
    text('Saltwind Harbor', x, y - 176, 26, '#ffffff', 'center');
  });
  add(880, 2380, (x, y) => drawBoat(x, y, true));
  // Pinewhisper Wood sign + herb garden
  add(700, 520, (x, y) => {
    ctx.fillStyle = '#6b4a2f'; ctx.fillRect(x - 6, y - 10, 12, 74);
    ctx.fillStyle = '#8a5a36'; rr(x - 118, y - 74, 236, 52, 10); ctx.fill();
    text('♣ Pinewhisper Wood', x, y - 47, 23, '#eaffea', 'center');
    house(x + 190, y + 90, 124, 98, '#e6efdc', '#4e8f4a');
  });
  // Windmill Hills
  add(1500, 620, (x, y) => {
    ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.beginPath(); ctx.ellipse(x, y + 128, 92, 16, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#f2e3c2'; ctx.beginPath();
    ctx.moveTo(x - 62, y + 126); ctx.lineTo(x - 34, y - 120); ctx.lineTo(x + 34, y - 120); ctx.lineTo(x + 62, y + 126); ctx.fill();
    ctx.fillStyle = '#b5543c'; ctx.beginPath();
    ctx.moveTo(x - 48, y - 116); ctx.lineTo(x, y - 178); ctx.lineTo(x + 48, y - 116); ctx.fill();
    const a = performance.now() / 1400;
    ctx.strokeStyle = '#fff6e0'; ctx.lineWidth = 15; ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const ang = a + i * Math.PI / 2;
      ctx.beginPath(); ctx.moveTo(x, y - 96);
      ctx.lineTo(x + Math.cos(ang) * 118, y - 96 + Math.sin(ang) * 118); ctx.stroke();
    }
    ctx.fillStyle = '#7c5a3a'; ctx.beginPath(); ctx.arc(x, y - 96, 14, 0, 7); ctx.fill();
    ctx.fillStyle = '#5a3a22'; rr(x - 16, y + 72, 32, 54, 9); ctx.fill();
    ctx.fillStyle = '#ffe9a3'; ctx.fillRect(x - 12, y - 30, 24, 30);
    text('Windmill Hills', x, y - 216, 26, '#ffffff', 'center');
  });
  // Ruined Keep
  add(2620, 560, (x, y) => {
    ctx.fillStyle = '#7d8494';
    ctx.fillRect(x - 150, y - 40, 300, 150);
    ctx.fillRect(x - 190, y - 170, 84, 280); ctx.fillRect(x + 106, y - 130, 84, 240);
    ctx.fillStyle = '#98a0ae';
    for (let i = 0; i < 6; i++) ctx.fillRect(x - 190 + i * 15, y - 196, 11, 30);
    for (let i = 0; i < 6; i++) ctx.fillRect(x + 106 + i * 15, y - 156, 11, 30);
    ctx.fillStyle = '#3d4350';
    rr(x - 34, y + 20, 68, 92, 30); ctx.fill();
    ctx.fillRect(x - 162, y - 120, 26, 44); ctx.fillRect(x + 134, y - 84, 26, 44);
    ctx.strokeStyle = '#5d6472'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x - 90, y - 40); ctx.lineTo(x - 60, y + 40); ctx.lineTo(x - 96, y + 100); ctx.stroke();
    ctx.fillStyle = '#c94f6d'; ctx.beginPath(); // torn banner
    ctx.moveTo(x - 148, y - 196); ctx.lineTo(x - 96, y - 182); ctx.lineTo(x - 148, y - 158); ctx.fill();
    text('Ruined Keep', x, y - 238, 26, '#ffffff', 'center');
  });
  // Crystal Hollow
  add(3120, 1180, (x, y) => {
    const crystals = [[-90, 40, 130], [-30, 60, 190], [40, 50, 150], [100, 66, 104], [0, 84, 90]];
    for (const [dx, dy, h] of crystals) {
      const g = ctx.createLinearGradient(x + dx, y + dy - h, x + dx, y + dy);
      g.addColorStop(0, '#c9fbff'); g.addColorStop(1, '#3fa8c9');
      ctx.fillStyle = g; ctx.beginPath();
      ctx.moveTo(x + dx - 30, y + dy); ctx.lineTo(x + dx, y + dy - h); ctx.lineTo(x + dx + 30, y + dy); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.beginPath();
      ctx.moveTo(x + dx - 30, y + dy); ctx.lineTo(x + dx, y + dy - h); ctx.lineTo(x + dx, y + dy); ctx.fill();
    }
    text('◆ Crystal Hollow', x, y - 168, 26, '#eaffff', 'center');
  });
  // Shrine of First Light
  add(2050, 1500, (x, y) => {
    ctx.fillStyle = '#e8dcc0'; ctx.beginPath(); ctx.ellipse(x, y + 66, 128, 34, 0, 0, 7); ctx.fill();
    for (const dx of [-86, -30, 30, 86]) {
      ctx.fillStyle = '#f6ecd4'; ctx.fillRect(x + dx - 13, y - 92, 26, 150);
      ctx.fillStyle = '#d9c9a8'; ctx.fillRect(x + dx - 19, y - 106, 38, 16); ctx.fillRect(x + dx - 19, y + 44, 38, 16);
    }
    ctx.fillStyle = '#c9a86a'; ctx.beginPath();
    ctx.moveTo(x - 128, y - 104); ctx.lineTo(x, y - 168); ctx.lineTo(x + 128, y - 104); ctx.fill();
    const glow = ctx.createRadialGradient(x, y - 6, 4, x, y - 6, 92);
    glow.addColorStop(0, 'rgba(255,236,170,0.95)'); glow.addColorStop(1, 'rgba(255,236,170,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y - 6, 92, 0, 7); ctx.fill();
    text('☀', x, y - 8, 54, '#ffdf7a', 'center');
    text('Shrine of First Light', x, y - 196, 25, '#ffffff', 'center');
  });
  // Lantern Point lighthouse
  add(3220, 2260, (x, y) => {
    ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.ellipse(x, y + 96, 86, 15, 0, 0, 7); ctx.fill();
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? '#e8e2d4' : '#c94f4f';
      const wTop = 44 - i * 3, wBot = 50 - i * 3, yy = y + 92 - i * 52;
      ctx.beginPath();
      ctx.moveTo(x - wBot, yy); ctx.lineTo(x - wTop, yy - 52);
      ctx.lineTo(x + wTop, yy - 52); ctx.lineTo(x + wBot, yy); ctx.fill();
    }
    ctx.fillStyle = '#3d4350'; ctx.fillRect(x - 34, y - 196, 68, 30);
    ctx.fillStyle = st.beaconLit ? '#ffe27a' : '#b8c4cc';
    rr(x - 25, y - 238, 50, 44, 8); ctx.fill();
    ctx.fillStyle = '#3d4350'; ctx.beginPath();
    ctx.moveTo(x - 36, y - 236); ctx.lineTo(x, y - 282); ctx.lineTo(x + 36, y - 236); ctx.fill();
    if (st.beaconLit) {
      const glow = ctx.createRadialGradient(x, y - 216, 4, x, y - 216, 150);
      glow.addColorStop(0, 'rgba(255,233,163,0.9)'); glow.addColorStop(1, 'rgba(255,233,163,0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y - 216, 150, 0, 7); ctx.fill();
    }
    text('✦ Lantern Point', x, y - 322, 27, '#ffffff', 'center');
  });
}

function drawHud() {
  const q = L.currentQuest(st);
  // top-left: vitals
  rr(18, 16, 300, 92, 14); ctx.fillStyle = 'rgba(24,28,44,0.78)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,233,195,0.5)'; ctx.lineWidth = 2; rr(18, 16, 300, 92, 14); ctx.stroke();
  text('✦ Lantern Vale', 36, 38, 21, '#ffe9c3');
  text('◉ ' + st.coins, 252, 38, 20, '#ffcd50', 'right');
  const bar = (y, frac, color, label) => {
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; rr(36, y, 264, 13, 6); ctx.fill();
    ctx.fillStyle = color; rr(36, y, Math.max(8, 264 * frac), 13, 6); ctx.fill();
    text(label, 42, y + 7, 11, '#ffffff');
  };
  bar(56, st.hp / 100, '#e76f8a', 'HP');
  bar(78, st.stamina / 100, '#7ed491', st.mode === 'horse' ? 'BRAMBLE' : st.mode === 'boat' ? 'SAILING' : 'STAMINA');
  // top-center: task card
  const tw = Math.min(560, W - 700);
  if (tw > 300) {
    rr(W / 2 - tw / 2, 16, tw, 92, 14); ctx.fillStyle = 'rgba(58,42,18,0.82)'; ctx.fill();
    ctx.strokeStyle = '#ffcd50'; ctx.lineWidth = 2; rr(W / 2 - tw / 2, 16, tw, 92, 14); ctx.stroke();
    if (q) {
      const target = L.questTarget(st);
      const d = Math.round(L.dist(st.x, st.y, target.x, target.y) / 10);
      text('TASK · ' + q.title, W / 2, 38, 20, '#ffe9a3', 'center');
      const sub = st.questStage === 'gather'
        ? 'Gather ' + q.gather.kind + 's · ' + st.gathered + ' / ' + q.gather.need + '  —  follow the ✦ marker'
        : target.label + '  ·  ' + d + ' paces';
      text(sub, W / 2, 66, 17, '#fff6e0', 'center', '400');
      text('Tasks done ' + st.done.length + ' / 4 · Districts found ' + st.discovered.length + ' / 8', W / 2, 90, 14, '#e8d9b8', 'center', '400');
    } else {
      text('✦ The beacon burns. The vale is yours. ✦', W / 2, 52, 21, '#ffe9a3', 'center');
      text('Free-roam: ride, sail, and visit every district', W / 2, 82, 16, '#fff6e0', 'center', '400');
    }
  }
  drawMinimap();
  // opening guide checklist (until all three are done)
  if (!(guide.talk && guide.ride && guide.map)) {
    const narrow = W < 560;
    const rows = narrow ? [
      [guide.talk, 'E talk to Mayor Mara'],
      [guide.ride, 'F ride Bramble'],
      [guide.map, 'M map · follow ✦'],
    ] : [
      [guide.talk, 'WASD walk · E talk to Mayor Mara, take task 1'],
      [guide.ride, 'F mount Bramble by the plaza — ride, don’t walk'],
      [guide.map, 'M map · follow the ✦ marker and golden route'],
    ];
    const gw = Math.min(392, W - 36);
    rr(18, H - 196, gw, 128, 14); ctx.fillStyle = 'rgba(24,28,44,0.82)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,205,80,0.65)'; ctx.lineWidth = 2; rr(18, H - 196, gw, 128, 14); ctx.stroke();
    text(narrow ? '✦ First steps' : '✦ First steps — three keys and you’re off', 36, H - 172, narrow ? 15 : 18, '#ffe9a3');
    rows.forEach(([done, label], i) =>
      text((done ? '☑ ' : '☐ ') + label, 36, H - 140 + i * 30, narrow ? 13 : 15.5, done ? '#9fe8b0' : '#fff6e0', 'left', '400'));
  }
  // persistent mount / dismount hint
  let mountHint = null;
  if (st.mode === 'horse') mountHint = '♞ Riding Bramble · WASD gallop · F dismount';
  else if (st.mode === 'boat') mountHint = '⛵ Sailing · WASD steer · F step ashore near land';
  else if (L.dist(st.x, st.y, horse.x, horse.y) < 170) mountHint = '♞ Bramble is here — press F to ride';
  else if (L.dist(st.x, st.y, boat.x, boat.y) < 190) mountHint = '⛵ Finn’s boat — press F to sail';
  if (mountHint && !dialogue) {
    // clamp inside the window at any width; keep clear of the checklist when it fits
    const pillW = Math.min(480, W - 36);
    let pillX = W / 2 - pillW / 2;
    const guideOpen = !(guide.talk && guide.ride && guide.map);
    if (guideOpen && W >= 920) pillX = Math.max(pillX, 420);
    pillX = Math.max(18, Math.min(W - pillW - 18, pillX));
    // 800-919px: checklist occupies the bottom-left, so stack the pill above it
    const pillY = guideOpen && W < 920 ? H - 248 : H - 104;
    rr(pillX, pillY, pillW, 40, 20); ctx.fillStyle = 'rgba(58,42,18,0.88)'; ctx.fill();
    ctx.strokeStyle = '#ffcd50'; ctx.lineWidth = 2; rr(pillX, pillY, pillW, 40, 20); ctx.stroke();
    text(mountHint, pillX + pillW / 2, pillY + 21,
      fitSize(mountHint, pillW < 340 ? 12.5 : pillW < 440 ? 15 : 18, pillW - 28), '#ffe9a3', 'center');
  }
  // bottom hint bar
  const hintW = Math.min(860, W - 36);
  rr(W / 2 - hintW / 2, H - 52, hintW, 38, 12); ctx.fillStyle = 'rgba(24,28,44,0.72)'; ctx.fill();
  text(W < 560 ? 'WASD · E talk · F mount · M map'
    : W < 920 ? 'WASD move · E talk · F mount · SPACE swing · M map'
    : 'WASD move · SHIFT run · E talk / gather / deliver · F ride horse or sail boat · SPACE swing · M map',
    W / 2, H - 32, W < 560 ? 13 : 16.5, '#e8ddff', 'center', '400');
  if (dialogue) {
    const dlgW = Math.min(860, W - 36), dlgX = W / 2 - dlgW / 2;
    rr(dlgX, H - 196, dlgW, 118, 16); ctx.fillStyle = 'rgba(255,248,232,0.96)'; ctx.fill();
    ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 3; rr(dlgX, H - 196, dlgW, 118, 16); ctx.stroke();
    text(dialogue.who, dlgX + 32, H - 168, 21, '#8e5a1e');
    wrapText(dialogue.text, dlgX + 32, H - 136, dlgW - 64, 21, '#3a2c18');
    text('E to continue', dlgX + dlgW - 32, H - 96, 14, '#9a7b55', 'right', '400');
  }
  if (toast && toastT > 0) {
    const toastW = Math.min(660, W - 36);
    rr(W / 2 - toastW / 2, 124, toastW, 44, 12); ctx.fillStyle = 'rgba(24,28,44,0.85)'; ctx.fill();
    text(toast, W / 2, 147, fitSize(toast, toastW < 420 ? 14 : 19, toastW - 28), '#ffe9c3', 'center');
  }
  if (banner && bannerT > 0) {
    ctx.fillStyle = 'rgba(24,28,44,0.55)'; ctx.fillRect(0, H * 0.30, W, 86);
    text(banner, W / 2, H * 0.30 + 44, 38, '#ffe9a3', 'center');
  }
}
function wrapText(str, x, y, maxW, size, color) {
  ctx.font = '400 ' + size + 'px Georgia, serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  const words = str.split(' '); let line = '', ly = y;
  for (const w of words) {
    if (ctx.measureText(line + w).width > maxW) { ctx.fillStyle = color; ctx.fillText(line, x, ly); line = ''; ly += size + 7; }
    line += w + ' ';
  }
  ctx.fillStyle = color; ctx.fillText(line, x, ly);
}

function drawMinimap() {
  const mw = 252, mh = 182, mx = W - mw - 18, my = 16;
  rr(mx - 6, my - 6, mw + 12, mh + 12, 14); ctx.fillStyle = 'rgba(24,28,44,0.82)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,233,195,0.6)'; ctx.lineWidth = 2; rr(mx - 6, my - 6, mw + 12, mh + 12, 14); ctx.stroke();
  paintMap(mx, my, mw, mh, true);
  text('M · MAP', mx + mw - 4, my + mh - 8, 13, '#ffe9c3', 'right');
}

function paintMap(mx, my, mw, mh, mini) {
  const sx = x => mx + x / L.WORLD.w * mw, sy = y => my + y / L.WORLD.h * mh;
  ctx.save(); rr(mx, my, mw, mh, 10); ctx.clip();
  ctx.fillStyle = '#8fbf6a'; ctx.fillRect(mx, my, mw, mh);
  ctx.fillStyle = '#5d9c52'; ctx.beginPath(); ctx.arc(sx(700), sy(520), mw * 0.16, 0, 7); ctx.fill();
  ctx.fillStyle = '#a8ad84'; ctx.beginPath(); ctx.arc(sx(2620), sy(560), mw * 0.17, 0, 7); ctx.fill();
  ctx.fillStyle = '#d9c48a'; ctx.fillRect(mx, sy(2080), mw * 0.36, mh * 0.2);
  ctx.fillStyle = '#4a9ec4';
  ctx.beginPath(); ctx.ellipse(sx(L.LAKE.x), sy(L.LAKE.y), L.LAKE.rx / L.WORLD.w * mw, L.LAKE.ry / L.WORLD.h * mh, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = '#4a9ec4'; ctx.lineWidth = Math.max(4, mw * 0.035); ctx.lineCap = 'round';
  ctx.beginPath(); L.RIVER.forEach((p, i) => i ? ctx.lineTo(sx(p[0]), sy(p[1])) : ctx.moveTo(sx(p[0]), sy(p[1]))); ctx.stroke();
  ctx.strokeStyle = '#4a9ec4'; ctx.lineWidth = Math.max(3, mw * 0.026);
  ctx.beginPath(); L.CANAL.forEach((p, i) => i ? ctx.lineTo(sx(p[0]), sy(p[1])) : ctx.moveTo(sx(p[0]), sy(p[1]))); ctx.stroke();
  ctx.strokeStyle = '#e3c98f'; ctx.lineWidth = Math.max(2.4, mw * 0.016);
  for (const road of L.ROADS) {
    ctx.beginPath(); road.forEach((p, i) => i ? ctx.lineTo(sx(p[0]), sy(p[1])) : ctx.moveTo(sx(p[0]), sy(p[1]))); ctx.stroke();
  }
  // golden route
  const target = L.questTarget(st);
  if (target) {
    ctx.strokeStyle = '#ff9d2e'; ctx.lineWidth = Math.max(3, mw * 0.012); ctx.setLineDash([8, 7]);
    ctx.beginPath(); ctx.moveTo(sx(st.x), sy(st.y)); ctx.lineTo(sx(target.x), sy(target.y)); ctx.stroke();
    ctx.setLineDash([]);
    text('✦', sx(target.x), sy(target.y) - 10, mini ? 20 : 34, '#ff9d2e', 'center');
  }
  for (const l of L.LANDMARKS) {
    const found = st.discovered.includes(l.id);
    ctx.fillStyle = found ? l.color : 'rgba(60,60,60,0.55)';
    ctx.beginPath(); ctx.arc(sx(l.x), sy(l.y), mini ? 7 : 13, 0, 7); ctx.fill();
    ctx.strokeStyle = '#fff6e0'; ctx.lineWidth = 2; ctx.stroke();
    text(found ? l.icon : '?', sx(l.x), sy(l.y) + 1, mini ? 11 : 17, '#2c2414', 'center');
    if (!mini && found) text(l.name, sx(l.x), sy(l.y) + 30, 17, '#2c2414', 'center');
  }
  // horse + boat + player
  if (st.mode !== 'horse') text('♞', sx(horse.x), sy(horse.y), mini ? 15 : 24, '#6b4a2f', 'center');
  if (st.mode !== 'boat') text('⛵', sx(boat.x), sy(boat.y), mini ? 13 : 22, '#2e6f8e', 'center');
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(sx(st.x), sy(st.y), mini ? 7 : 11, 0, 7); ctx.fill();
  ctx.fillStyle = '#c94f4f'; ctx.beginPath(); ctx.arc(sx(st.x), sy(st.y), mini ? 4.6 : 7, 0, 7); ctx.fill();
  if (!mini) text('YOU', sx(st.x), sy(st.y) - 24, 16, '#c94f4f', 'center');
  ctx.restore();
}

function drawMap() {
  ctx.fillStyle = 'rgba(16,18,34,0.72)'; ctx.fillRect(0, 0, W, H);
  const mh = Math.min(H - 250, 520), mw = mh * L.WORLD.w / L.WORLD.h;
  const mx = (W - mw) / 2, my = (H - mh) / 2 + 26;
  rr(mx - 22, my - 86, mw + 44, mh + 122, 20); ctx.fillStyle = '#f6ecd4'; ctx.fill();
  ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 4; rr(mx - 22, my - 86, mw + 44, mh + 122, 20); ctx.stroke();
  text('🗺  Map of Lantern Vale', W / 2, my - 52, 34, '#5a3a16', 'center');
  const q = L.currentQuest(st);
  text(q ? 'Golden route → ' + L.questTarget(st).label : 'The beacon is lit — roam free',
    W / 2, my - 20, 19, '#8e5a1e', 'center', '400');
  paintMap(mx, my, mw, mh, false);
  text('♞ Bramble   ⛵ boat   ● you   ✦ task',
    W / 2, my + mh + 24, 16.5, '#5a3a16', 'center', '400');
}

function drawWin() {
  ctx.fillStyle = 'rgba(16,18,40,0.66)'; ctx.fillRect(0, 0, W, H);
  rr(W / 2 - 400, H / 2 - 250, 800, 500, 24); ctx.fillStyle = 'rgba(255,248,232,0.97)'; ctx.fill();
  ctx.strokeStyle = '#ffcd50'; ctx.lineWidth = 4; rr(W / 2 - 400, H / 2 - 250, 800, 500, 24); ctx.stroke();
  text('✦', W / 2, H / 2 - 176, 72, '#ffb454', 'center');
  text('Lantern Point Burns Bright', W / 2, H / 2 - 104, 42, '#5a3a16', 'center');
  text('You crossed the whole vale — on foot, on horseback, and by boat.', W / 2, H / 2 - 58, 20, '#7c5a3a', 'center', '400');
  const mins = Math.floor(st.playSeconds / 60), secs = Math.round(st.playSeconds % 60);
  text('Tasks complete  ' + st.done.length + ' / 4      Districts discovered  ' + st.discovered.length + ' / 8', W / 2, H / 2 + 6, 22, '#3a2c18', 'center');
  text('Coins  ' + st.coins + '      Crossing time  ' + mins + ':' + String(secs).padStart(2, '0'), W / 2, H / 2 + 48, 22, '#3a2c18', 'center');
  text('Grade', W / 2 - 70, H / 2 + 122, 24, '#7c5a3a', 'center');
  text(L.grade(st), W / 2 + 40, H / 2 + 122, 64, '#c94f4f', 'center');
  text('Press M for the map, or keep roaming the vale — it remembers you.', W / 2, H / 2 + 196, 18, '#7c5a3a', 'center', '400');
}
