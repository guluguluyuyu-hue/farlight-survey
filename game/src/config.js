// Farlight Survey — every tuning number in one place: the galaxy's size, the ship's
// physics, what each action costs and pays, and the colours the renderer paints with.

export const WORLD = { width: 3000, height: 2100, systems: 15, homeSystem: 0 };

export const SHIP = {
  radius: 11,
  accel: 165,          // units / s^2 of main thrust
  boostAccel: 330,     // with Shift held
  turnRate: 3.4,       // rad / s
  drag: 0.10,          // gentle space drag so drift settles
  brakeDrag: 2.6,      // retro-thruster braking (S / Down)
  startFuel: 100,
  maxFuel: 100,
  startHull: 100,
  thrustFuelPerSecond: 1.55,
  boostFuelPerSecond: 3.9,
};

export const COSTS = {
  scan: 2,             // fuel for a surface scan (F)
  survey: 4,           // fuel for a full survey (E)
  longScan: 5,         // fuel for a long-range pulse (Q)
  longScanCooldown: 6, // seconds
  siphonFuel: 34,      // fuel drawn from one gas giant
  siphonSeconds: 2.5,  // hold time in orbit to finish a siphon
};

export const REWARDS = {
  signalData: 120,     // surveying the Pale Signal planet
  signalBonus: 150,    // expedition-complete bonus
  artifactData: 25,
  surveysToRevealSignal: 5,
};

export const PLANET_TYPES = [
  { id: 'ocean',   label: 'Ocean world',  weight: 16, data: [14, 30], fuel: 0,        hazard: 0.10 },
  { id: 'jungle',  label: 'Jungle world', weight: 13, data: [12, 26], fuel: 0,        hazard: 0.22 },
  { id: 'desert',  label: 'Desert world', weight: 14, data: [8, 20],  fuel: [4, 10],  hazard: 0.12 },
  { id: 'ice',     label: 'Ice world',    weight: 13, data: [10, 22], fuel: [6, 14],  hazard: 0.10 },
  { id: 'barren',  label: 'Barren rock',  weight: 15, data: [5, 14],  fuel: 0,        hazard: 0.05 },
  { id: 'lava',    label: 'Lava world',   weight: 8,  data: [16, 32], fuel: [8, 16],  hazard: 0.34 },
  { id: 'crystal', label: 'Crystal world', weight: 8, data: [20, 38], fuel: 0,        hazard: 0.14 },
  { id: 'gas',     label: 'Gas giant',    weight: 13, data: [6, 14],  fuel: 0,        hazard: 0.08 },
];

export const PALETTE = {
  space: '#04060f',
  ink: '#dbe7ff',
  dim: '#8fa3c8',
  accent: '#6ee7ff',
  amber: '#ffc857',
  good: '#7dffb0',
  bad: '#ff7d6e',
  violet: '#c792ff',
};
