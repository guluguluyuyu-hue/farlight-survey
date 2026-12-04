// Farlight Survey — the name banks: star systems and planets are named from syllables,
// and every planet type carries its own flavour lines for scans, surveys and hazards,
// so a discovery log reads like a surveyor's notebook, not a spreadsheet.

const SYSTEM_HEAD = ['Ves', 'Kora', 'Thren', 'Alu', 'Mira', 'Ond', 'Sable', 'Ith', 'Rho', 'Cael', 'Nov', 'Astra', 'Kel', 'Orin', 'Zev', 'Tal'];
const SYSTEM_TAIL = ['ara', 'une', 'is', 'ora', 'eth', 'amar', 'ique', 'on', 'essa', 'il', 'ara', 'um'];
const PLANET_SUFFIX = ['I', 'II', 'III', 'IV', 'V', 'VI'];

/** A star system name such as "Vessara" or "Caelune". */
export function systemName(rng) {
  return rng.pick(SYSTEM_HEAD) + rng.pick(SYSTEM_TAIL);
}

/** A planet name: its system's name plus a roman numeral, e.g. "Vessara III". */
export function planetName(rng, system) {
  return `${system} ${PLANET_SUFFIX[rng.int(0, PLANET_SUFFIX.length - 1)]}`;
}

export const HOME_SYSTEM = 'Hearth';
export const SHIP_NAME = 'Kestrel';

/** One-line surface features a first scan reports, per planet type. */
export const FEATURES = {
  ocean: ['Endless shallow seas under a pearl sky', 'Archipelagos strung like beads', 'Bioluminescent tides that glow at dusk'],
  jungle: ['Canopy seas two kilometres deep', 'Rain that falls upward in the valleys', 'Ruined stone causeways under the green'],
  desert: ['Glass dunes that sing in the wind', 'A dry sea bed veined with salt', 'Obelisks half-buried in red sand'],
  ice: ['A frozen sea over a dark, warm ocean', 'Geysers of steam along the fracture lines', 'Cathedrals of blue ice, hollow inside'],
  barren: ['Craters inside craters, dust over all', 'A plain of black gravel to the horizon', 'One perfect, unexplained circle of stones'],
  lava: ['Rivers of fire between black shores', 'Islands of cooling crust, drifting', 'Ash falling like grey snow'],
  crystal: ['Fields of violet crystal, humming faintly', 'Spires that chime when the wind turns', 'A crystal forest, growing an inch a year'],
  gas: ['Bands of amber and cream, turning slowly', 'A storm older than the colony fleet', 'Rings of ice dust, thin as breath'],
  signal: ['A plain of grey regolith, utterly still', 'Something beneath the surface is transmitting'],
};

/** What a full survey finds, per planet type — the log's payoff lines. */
export const FINDINGS = {
  ocean: ['Charted the reef cities of the shallows', 'Catalogued 214 species of tide-life', 'Found a drowned observatory, still powered'],
  jungle: ['Mapped the causeways to a sleeping city', 'Recorded the dawn chorus of the canopy', 'Found seed vaults in a hollow hill'],
  desert: ['Read the obelisks: a calendar of eclipses', 'Found water, deep and sweet, under the salt', 'Charted the singing dunes and their notes'],
  ice: ['Sounded the under-ice ocean: it is alive', 'Found a frozen fleet from the first crossing', 'Catalogued the steam geyser fields'],
  barren: ['The stone circle is a landing marker, very old', 'Found a prospector’s cache and last log', 'Surveyed the crater fields, complete'],
  lava: ['Charted the fire rivers and their fords', 'Found forge ruins on a cooling island', 'Measured the ash fall: new land is rising'],
  crystal: ['The spires are a natural antenna array', 'Recorded the crystal hum: it is a chord', 'Found a listening post grown from crystal'],
  gas: ['Rode the great storm’s edge and lived', 'Charted the ring plane, shepherd moons and all', 'Found a drifting shrine in the upper clouds'],
  signal: ['Decoded the Pale Signal: a star map, and a welcome'],
};

/** Hazard events a survey can trip, per severity flavour. */
export const HAZARDS = [
  { id: 'storm', text: 'A storm cell bursts over the survey site', hull: [6, 14] },
  { id: 'quake', text: 'The ground shifts under the landing legs', hull: [5, 11] },
  { id: 'flare', text: 'A solar flare washes over the ship', hull: [4, 10] },
  { id: 'spores', text: 'Corrosive spores pit the hull plating', hull: [5, 12] },
  { id: 'surge', text: 'A magnetic surge scrambles the survey gear', hull: [3, 8] },
];

/** Ship upgrades the artifacts grant, in the order they are found. */
export const UPGRADES = [
  { id: 'sail', name: 'Ion Sail', text: 'Thrust burns 30% less fuel' },
  { id: 'scanner', name: 'Deep Scanner', text: 'Scans reveal full yields at once' },
  { id: 'plating', name: 'Ablative Plating', text: 'Hazards and impacts hurt half as much' },
  { id: 'tanks', name: 'Reserve Tanks', text: '+25 maximum fuel, filled' },
  { id: 'lens', name: 'Farlight Lens', text: 'Long-range scans are free' },
];

/** Expedition ranks by final data banked. */
export const RANKS = [
  { min: 400, name: 'Farlight Cartographer' },
  { min: 300, name: 'Master Surveyor' },
  { min: 220, name: 'Surveyor of the Reach' },
  { min: 150, name: 'Chart Keeper' },
  { min: 80, name: 'Void Walker' },
  { min: 0, name: 'Bright Beginner' },
];
