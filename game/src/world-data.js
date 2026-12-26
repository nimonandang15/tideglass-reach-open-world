'use strict';
/* Tideglass Reach — world data.
   One archipelago, six biome islands, fourteen named landmarks, a nine-step
   lantern quest. Everything the other modules need to agree on lives here:
   geography, people, dialogue, quest steps and small shared helpers. */
window.TR = window.TR || {};
(function (TR) {

TR.WORLD_W = 4800;
TR.WORLD_H = 3200;
TR.TITLE = 'TIDEGLASS REACH';
TR.SUBTITLE = 'Sail, ride and glide a living archipelago';

/* Deterministic random source so the archipelago is the same on every visit
   and every screenshot is reproducible. */
TR.makeRng = function (seed) {
  let s = (seed >>> 0) || 1;
  return function () {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
};
TR.clamp = function (v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); };
TR.lerp = function (a, b, t) { return a + (b - a) * t; };
TR.dist = function (ax, ay, bx, by) { const dx = ax - bx, dy = ay - by; return Math.sqrt(dx * dx + dy * dy); };
TR.dist2 = function (ax, ay, bx, by) { const dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; };
TR.angleLerp = function (a, b, t) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
};
TR.fmtDist = function (px) {
  const m = Math.round(px / 6);
  return m >= 1000 ? (m / 1000).toFixed(1) + ' km' : m + ' m';
};

/* The six islands. rx/ry are ellipse radii; wobble roughens the coastline so
   no shore is a perfect oval. Each biome carries its own palette. */
TR.ISLANDS = [
  { id: 'harbor', name: 'Brinemarket Harbor', short: 'Brinemarket', biome: 'town',
    x: 880, y: 2140, rx: 660, ry: 500, wobble: 0.10, seed: 11,
    sand: '#ecd9a0', grass: '#79b657', grass2: '#5f9c46', dark: '#477a35',
    blurb: 'Market town, lighthouse and the last safe dock.' },
  { id: 'pine', name: 'Pinewood Reach', short: 'Pinewood', biome: 'pine',
    x: 1180, y: 820, rx: 710, ry: 530, wobble: 0.13, seed: 23,
    sand: '#e3d3a4', grass: '#4e8f57', grass2: '#3c7547', dark: '#2b5a36',
    blurb: 'Tall pines, a chapel bell and a watchtower.' },
  { id: 'dune', name: 'Dunehaven', short: 'Dunehaven', biome: 'dune',
    x: 2460, y: 2380, rx: 690, ry: 510, wobble: 0.09, seed: 37,
    sand: '#f2dd9e', grass: '#e8c97e', grass2: '#dcb968', dark: '#c29b4a',
    blurb: 'Oasis palms and ruins half-swallowed by sand.' },
  { id: 'snow', name: 'Snowpeak Crown', short: 'Snowpeak', biome: 'snow',
    x: 2560, y: 780, rx: 730, ry: 550, wobble: 0.12, seed: 41,
    sand: '#dfe9ee', grass: '#eef5f8', grass2: '#d7e6ee', dark: '#a9c4d4',
    blurb: 'A white crown; glide from the shrine ledge.' },
  { id: 'marsh', name: 'Mistmarsh', short: 'Mistmarsh', biome: 'marsh',
    x: 3780, y: 2180, rx: 660, ry: 510, wobble: 0.15, seed: 53,
    sand: '#cdbb8d', grass: '#6d9a5e', grass2: '#557e4e', dark: '#3d6039',
    blurb: 'Boardwalks, reeds, fireflies and herbalists.' },
  { id: 'ember', name: 'Ember Isle', short: 'Ember Isle', biome: 'ember',
    x: 3980, y: 760, rx: 630, ry: 490, wobble: 0.11, seed: 67,
    sand: '#8a6a58', grass: '#6e5a4e', grass2: '#5b4a40', dark: '#43352e',
    blurb: 'A forge, black rock and the Storm Shrine.' },
];

/* Fourteen landmarks. kind drives the drawing; icon drives the map glyph. */
TR.LANDMARKS = [
  { id: 'lighthouse', name: 'Brine Lighthouse', kind: 'lighthouse', icon: '▲', x: 430, y: 1900, island: 'harbor' },
  { id: 'market', name: 'Market Square', kind: 'market', icon: '◆', x: 900, y: 2150, island: 'harbor' },
  { id: 'windmill', name: 'Windmill Hill', kind: 'windmill', icon: '✳', x: 1250, y: 1900, island: 'harbor' },
  { id: 'dock', name: 'Old Dock', kind: 'dock', icon: '⚓', x: 560, y: 2380, island: 'harbor' },
  { id: 'chapel', name: 'Pinewood Chapel', kind: 'chapel', icon: '✚', x: 1050, y: 900, island: 'pine' },
  { id: 'tower', name: 'Watchtower', kind: 'tower', icon: '♜', x: 1450, y: 620, island: 'pine' },
  { id: 'oasis', name: 'Dune Oasis', kind: 'oasis', icon: '◉', x: 2350, y: 2320, island: 'dune' },
  { id: 'ruins', name: 'Sunken Ruins', kind: 'ruins', icon: '⌂', x: 2720, y: 2560, island: 'dune' },
  { id: 'shrine-snow', name: 'Snowpeak Shrine', kind: 'shrine', icon: '✦', x: 2560, y: 640, island: 'snow' },
  { id: 'falls', name: 'Ice Falls', kind: 'falls', icon: '≋', x: 2150, y: 980, island: 'snow' },
  { id: 'boardwalk', name: 'Marsh Boardwalk', kind: 'boardwalk', icon: '═', x: 3600, y: 2250, island: 'marsh' },
  { id: 'herbalist', name: 'Herbalist Hut', kind: 'hut', icon: '❀', x: 3950, y: 2000, island: 'marsh' },
  { id: 'forge', name: 'Ember Forge', kind: 'forge', icon: '♨', x: 3850, y: 900, island: 'ember' },
  { id: 'storm-shrine', name: 'Storm Shrine', kind: 'storm', icon: 'ϟ', x: 4180, y: 560, island: 'ember' },
];
TR.landmarkById = function (id) {
  for (const lm of TR.LANDMARKS) if (lm.id === id) return lm;
  return null;
};

/* The seven tide lanterns the quest relights, one per shore and shrine. */
TR.LANTERNS = [
  { id: 'lan-harbor', name: 'Harbor Lantern', x: 640, y: 2050 },
  { id: 'lan-windmill', name: 'Windmill Lantern', x: 1310, y: 1960 },
  { id: 'lan-pine', name: 'Chapel Lantern', x: 1120, y: 960 },
  { id: 'lan-dune', name: 'Ruins Lantern', x: 2660, y: 2500 },
  { id: 'lan-snow', name: 'Shrine Lantern', x: 2500, y: 700 },
  { id: 'lan-marsh', name: 'Boardwalk Lantern', x: 3680, y: 2180 },
  { id: 'lan-ember', name: 'Forge Lantern', x: 3920, y: 840 },
];

/* Villagers. Each wanders near home, can be talked to with F, and some carry
   a quest step. Lines rotate so a second chat is not identical. */
TR.NPCS = [
  { id: 'mara', name: 'Mara the Keeper', role: 'Lighthouse keeper', x: 700, y: 2070, home: [700, 2070], r: 90,
    coat: '#b84a5e', hat: '#f2d492', skin: '#e8b48c',
    lines: ['The tide lanterns went dark in one night, all seven. Boats are feeling their way home by smell.',
            'Light them in order and the Reach remembers its roads. Start with the harbor lantern, west of the square.',
            'Take my skiff at the Old Dock when the water calls. She answers to a kind hand.'] },
  { id: 'tomas', name: 'Tomas', role: 'Fishmonger', x: 860, y: 2200, home: [860, 2200], r: 120,
    coat: '#3e7a8c', hat: '#e8e0c8', skin: '#c98a5e',
    lines: ['Fresh silverfin! Well, fresh-ish. The storm sprites have been stealing my best catch.',
            'Crabs on the east beach pinch first and apologise never. Mind your ankles.'] },
  { id: 'pip', name: 'Pip', role: 'Stable hand', x: 1120, y: 2260, home: [1120, 2260], r: 110,
    coat: '#7a9a3e', hat: '#8a5a34', skin: '#f0c49a',
    lines: ['Bramble is the chestnut by the fence. Press E beside him and he is yours for the day.',
            'Hold Shift and he gallops. He loves a straight road and hates a deep marsh.'] },
  { id: 'sister-ana', name: 'Sister Ana', role: 'Chapel bell-ringer', x: 1080, y: 860, home: [1080, 860], r: 100,
    coat: '#5e5aa8', hat: '#e8e4f4', skin: '#e8b48c',
    lines: ['When the chapel lantern burns, the pines stop whispering. Mostly.',
            'Climb the watchtower if you like heights. Jump, then jump again — your glider catches the wind.'] },
  { id: 'old-ren', name: 'Old Ren', role: 'Watchtower guard', x: 1420, y: 660, home: [1420, 660], r: 80,
    coat: '#6e4a2e', hat: '#4a4a52', skin: '#c98a5e',
    lines: ['From up here you can see all six islands on a clear morning. Press M and see them any time.',
            'Storm sprites gather where the lanterns are dark. Light the shore and they thin out.'] },
  { id: 'zahra', name: 'Zahra', role: 'Oasis trader', x: 2400, y: 2380, home: [2400, 2380], r: 120,
    coat: '#d98a3e', hat: '#f4ead2', skin: '#a86a42',
    lines: ['Dates, salt, sailcloth, gossip. The ruins east of here swallow lantern light — go and prove me wrong.',
            'Tideglass shards wash up everywhere. Three make a fine offering, thirty make a fine hat.'] },
  { id: 'kito', name: 'Kito', role: 'Shrine acolyte', x: 2600, y: 700, home: [2600, 700], r: 90,
    coat: '#e8eef4', hat: '#b84a5e', skin: '#f0c49a',
    lines: ['The shrine lantern freezes shut every winter. A warm flare — J, or click — thaws anything.',
            'Glide off the ledge south of here and the whole Reach opens under you.'] },
  { id: 'wren', name: 'Wren', role: 'Herbalist', x: 3920, y: 2050, home: [3920, 2050], r: 110,
    coat: '#4e7a4e', hat: '#c8d89a', skin: '#e8b48c',
    lines: ['Boardwalk lantern, then the forge. The marsh fireflies will show you the planks at night.',
            'If a storm sprite singes you, eat, rest, and let your hearts mend. No shame in it.'] },
  { id: 'brann', name: 'Brann', role: 'Ember smith', x: 3800, y: 960, home: [3800, 960], r: 100,
    coat: '#8c3e2e', hat: '#3a3a42', skin: '#c98a5e',
    lines: ['Forge lantern lit, the Warden stirs. He hates a lit shore, that one.',
            'Flare him when he dives. Three good hits and the storm breaks.'] },
  { id: 'nils', name: 'Nils', role: 'Ferryman', x: 600, y: 2440, home: [600, 2440], r: 90,
    coat: '#2e5a7a', hat: '#f2d492', skin: '#f0c49a',
    lines: ['Skiff is yours, keeper said so. E to board, E to step ashore. Mind the shallows.',
            'Click the water to set a waypoint. The dotted line on your map does the remembering.'] },
  { id: 'aya', name: 'Aya', role: 'Cartographer', x: 980, y: 2060, home: [980, 2060], r: 130,
    coat: '#a85e8c', hat: '#f4e8d2', skin: '#a86a42',
    lines: ['I charted every landmark: fourteen, and I will defend that number in a tavern.',
            'Your compass strip up top never lies. The minimap, occasionally, flatters.'] },
  { id: 'juno', name: 'Juno', role: 'Goatherd', x: 2280, y: 2620, home: [2280, 2620], r: 140,
    coat: '#c8a83e', hat: '#7a4a2e', skin: '#e8b48c',
    lines: ['Sheep follow the lantern light home. So do I, if I am honest.',
            'Rain comes in bursts here. Lovely for the oasis, rude for a picnic.'] },
];

/* The nine-step main quest. target is where the waypoint and dotted route
   point; kind tells quests.js how completion is detected. */
TR.QUEST_STEPS = [
  { title: 'Speak with Mara the Keeper', kind: 'talk', npc: 'mara', x: 700, y: 2070,
    text: 'Find Mara by the harbor lantern, west of Market Square. Press F to talk.' },
  { title: 'Gather 3 tideglass shards', kind: 'shards', need: 3, x: 760, y: 2320,
    text: 'Tideglass shards glow teal along the shores. Walk over three to gather them.' },
  { title: 'Relight the Harbor Lantern', kind: 'lantern', lantern: 'lan-harbor', x: 640, y: 2050,
    text: 'Stand by the Harbor Lantern and press E to relight it.' },
  { title: 'Ride to Windmill Hill', kind: 'lantern', lantern: 'lan-windmill', x: 1310, y: 1960,
    text: 'Borrow Bramble the horse (E beside him, Shift to gallop) and light the Windmill Lantern.' },
  { title: 'Sail to Pinewood Chapel', kind: 'lantern', lantern: 'lan-pine', x: 1120, y: 960,
    text: 'Take the skiff from the Old Dock, sail north, and light the Chapel Lantern.' },
  { title: 'Cross Dunehaven to the Ruins', kind: 'lantern', lantern: 'lan-dune', x: 2660, y: 2500,
    text: 'Sail east to Dunehaven, pass the oasis, and relight the Ruins Lantern.' },
  { title: 'Climb Snowpeak Shrine', kind: 'lantern', lantern: 'lan-snow', x: 2500, y: 700,
    text: 'North to Snowpeak Crown. Light the Shrine Lantern, then glide off the ledge.' },
  { title: 'Light the Marsh and Forge lanterns', kind: 'lanternPair', lantern: 'lan-marsh', lantern2: 'lan-ember', x: 3680, y: 2180,
    text: 'Two shores remain: the Mistmarsh boardwalk, then the Ember Forge.' },
  { title: 'Face the Storm Warden', kind: 'boss', x: 4180, y: 560,
    text: 'At the Storm Shrine, break the Warden with lantern flares (J or click). Three hits.' },
];

/* Roads: polylines drawn as packed-earth paths and used by wandering NPCs.
   Bridges join the two closest island pairs so some crossings are on foot. */
TR.ROADS = [
  [[560, 2380], [760, 2280], [900, 2150], [1080, 2050], [1250, 1920]],
  [[900, 2150], [820, 1980], [640, 2050], [470, 1930]],
  [[1050, 900], [1200, 780], [1450, 620]],
  [[1050, 900], [980, 1120], [900, 1300]],
  [[2150, 980], [2350, 820], [2560, 640]],
  [[2350, 2320], [2520, 2440], [2720, 2560]],
  [[3600, 2250], [3780, 2140], [3950, 2000]],
  [[3850, 900], [4000, 740], [4180, 560]],
  [[1250, 1920], [1500, 1750], [1750, 1600], [2050, 1500], [2350, 1450]],
];
TR.BRIDGES = [
  { x1: 1500, y1: 1750, x2: 2050, y2: 1500, name: 'Longbridge' },
  { x1: 3050, y1: 1750, x2: 3450, y2: 1950, name: 'Mistbridge' },
];

TR.PALETTE = {
  ink: '#20303c', parchment: '#f7ead0', parchment2: '#efdcb4',
  gold: '#e8a83e', goldLight: '#ffd98c', teal: '#2ea8a0', tealDark: '#1d6e6a',
  red: '#c84a4a', heart: '#e84a5e', water: '#2e7fa8', waterDeep: '#1d5a80',
};

TR.FEATURES = [
  '6 islands · 14 landmarks · one dotted route',
  'Ride a horse, sail a skiff, glide the peaks',
  '9-step quest: Relight the Tide Lanterns',
  'Day & night, rain, fireflies, storm sprites',
  'Minimap, compass and a full route map (M)',
];

TR.CONTROLS = [
  ['WASD / arrows', 'Walk, ride, sail, steer'],
  ['Shift', 'Run / gallop (stamina)'],
  ['E', 'Mount, board, relight, interact'],
  ['F', 'Talk to villagers'],
  ['Space', 'Jump — again in air to glide'],
  ['J / click foe', 'Lantern flare'],
  ['Click', 'Set waypoint on the route'],
  ['M', 'Full route map'],
  ['Q', 'Quest log'],
  ['N', 'Sound on / off'],
  ['P / Esc', 'Pause'],
];

})(window.TR);
