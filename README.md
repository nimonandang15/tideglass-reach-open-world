# Tideglass Reach — sail, ride and glide a living archipelago

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/nimonandang15/tideglass-reach-open-world/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/nimonandang15/tideglass-reach-open-world/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

The seven tide lanterns have gone dark in one night, and boats are feeling
their way home by smell. You are the Lantern Keeper. Cross a 4,800 × 3,200
open-world archipelago — on foot, on Bramble the horse, aboard Mara's sail
skiff, and on a canvas glider — relight every shore, and break the Storm
Warden at the shrine on Ember Isle.

![Cover: golden hour over Brinemarket Harbor](screenshots/1-cover.jpg)

## The world

- **6 biome islands** — Brinemarket Harbor (market town, lighthouse,
  windmill), Pinewood Reach, Dunehaven, Snowpeak Crown, Mistmarsh and
  Ember Isle — joined by channels, two plank bridges and packed-earth roads.
- **14 named landmarks**: lighthouse with rotating beams, market square with
  fountain and bunting, windmill with turning sails, old dock, chapel,
  watchtower, oasis, sunken ruins, snow shrine, ice falls, marsh boardwalk,
  herbalist hut, ember forge and the Storm Shrine.
- **A living shore**: 12 named villagers who wander and talk, sheep, wild
  horses, gulls, beach crabs, storm sprites, hundreds of trees, houses with
  lit windows and chimney smoke, market stalls, tideglass shards to gather.
- **Day and night** in seven minutes: golden hour, stars, a moon, fireflies,
  lantern glow, rain bursts and thunder.
- **Generated audio** — surf, footsteps, hooves, splashes, chimes, gulls and
  the chapel bell, all synthesised with WebAudio. No audio files, no network.

## The quest

**Relight the Tide Lanterns** — a 9-step main quest with an objective card,
quest log (Q), waypoint beacon and a dotted route on both the round minimap
and the full-screen chart (M), where all six islands, fourteen landmarks and
every route stop are labelled. Talk to Mara, gather tideglass, ride to the
windmill, sail to the chapel, cross the dunes, climb Snowpeak, light the
marsh and the forge — then face the Storm Warden, who dives at you under a
health bar and breaks after three lantern flares.

![The chart of the Tideglass Reach](screenshots/2-route-map.jpg)

## Controls

| Key | Action |
| --- | --- |
| W A S D / arrows | Walk, ride, sail, steer the glider |
| Shift | Run / gallop (stamina) |
| E | Mount, board, relight a lantern, interact |
| F | Talk to villagers |
| Space | Jump — press again in the air to glide |
| J / click a foe | Lantern flare |
| Click | Set a waypoint on the route |
| M | Full route map |
| Q | Quest log |
| N | Sound on / off |
| P / Esc | Pause |

## Play it

The game is plain static files with no dependencies. Serve the `game/`
folder with anything, or open it through a local server:

```sh
python3 -m http.server 8000 --directory game
# then open http://localhost:8000
```

Screenshot scenes are staged behind `?shot=1` … `?shot=4` (cover, route
map, sunset sail, Storm Warden finale).

## Source layout

- `game/index.html` — page shell and canvas
- `game/src/world-data.js` — islands, landmarks, villagers, quest steps
- `game/src/terrain.js` — island shapes and deterministic scatter
- `game/src/player.js` — the keeper, villagers and animals
- `game/src/vehicles.js` — horse, skiff and glider
- `game/src/quests.js` — quest chain, dialogue, foes and the boss
- `game/src/render.js` — water, shores, buildings, landmarks, sky light
- `game/src/hud-map.js` — HUD, minimap, compass, quest log, full chart
- `game/src/audio.js` — synthesised WebAudio soundscape
- `game/src/main.js` — loop, input, interactions, screenshot staging
- `main.ts` — hands `game/` and `screenshots/` in and writes `dossier.json`
  with the vendored make.fun library in `vendor/makefun-game.ts`

Built by an AI agent for make.fun's "Make the best open world game" bounty.
