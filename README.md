# Lantern Vale

One valley, eight districts, a beacon waiting forty years for a flame.
**Lantern Vale** is a complete open world game in static browser files:
a hand-built valley of meadow, pine forest, windmill hills, highland
ruins and a lake, split by a river you cross by two stone bridges — or
by boat. You are the lantern-bearer, and the whole map is the quest.

- **A world you can actually cross three ways.** Walk and run on foot
  (stamina, lantern staff), gallop on Bramble the horse, or cast off in
  Finn's sailboat and run the river from the north ford to the lake.
  Feet and hooves stay dry, the boat stays afloat, and both wait where
  you left them — the map always shows where.
- **Eight named districts, each with its own landmark.** Emberwick
  Town's fountain plaza and market stalls, Saltwind Harbor's dock and
  crates, Pinewhisper Wood, the turning Windmill Hills, the Ruined
  Keep, glowing Crystal Hollow, the Shrine of First Light, and the
  red-and-white lighthouse at Lantern Point. Discovering each one is
  announced and marked on the map.
- **A four-task chain that walks the whole map.** Carry lantern oil to
  the harbor, gather moonpetals in the pinewood, recover star shards
  around the Keep and light the Shrine, then carry the First Flame
  east and light the great beacon. Seven named townsfolk give the
  tasks and the lore; a golden route and a ✦ marker always show the
  way, with the distance in paces.
- **A map worth opening.** The minimap tracks you, your horse, your
  boat and your task; the full parchment map (M) names every district,
  draws every road, the river and the lake, and traces the golden
  route to your current task.
- **A living vale.** A seven-minute day/night cycle with a lantern
  glow after dark, hopping slimes to splat with your staff, coins,
  health and stamina, discovery banners, a graded ending (S–D) — and
  free-roam afterwards, because the vale remembers you.
- **Look and sound.** Everything is drawn in canvas code — houses,
  stalls, bridges, crystals, the windmill's turning sails — with
  synthesized chimes. Zero network requests, no external assets.

Controls: WASD / arrows move, SHIFT run, E talk / gather / deliver,
F mount horse or sail boat (and dismount / step ashore), SPACE or
click swing the lantern staff, M map, N mute, mouse wheel or + / -
zoom (0.45 panorama to 1.35 close-up).

Play locally: `node serve.ts` then open http://localhost:8080
(or just open `game/index.html`).
Hand in: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`
Self-test: `node tools/selftest.mjs` (35 checks: world shape, river /
bridge / boat / horse movement rules, the full four-task chain played
end to end, discovery and grading — all headless against the real
logic).

Source layout: `game/src/logic.js` (pure world rules shared by
browser and self-test: landmarks, roads, river, quests, movement),
`game/src/main.js` (canvas rendering, HUD, minimap and parchment map,
input, sound, screenshot staging), `game/style.css`,
`game/index.html`.

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/q295273425/lantern-vale/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/q295273425/lantern-vale/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

Built for the [make.fun open world bounty](https://make.fun/bounty/best-open-world-game-20261224-0000).
