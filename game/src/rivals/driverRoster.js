// The eight drivers on the grid: their kart colours and, for the seven rivals, how they race.
// skill: how close to the limit they corner. rutTaste: how hard they hunt for packed ruts.
// boldness: how readily they try an unploughed shortcut. mistakes: errors per minute.
// driftTaste: how early they commit to a drift. itemPatience: how long they hold an item for
// a good moment. The player's profile is only used when the screenshot autopilot drives.

export const DRIVERS = [
  { name: 'You', color: '#ff4a26', trim: '#ffe3cf', isPlayer: true, profile: { skill: 0.95, rutTaste: 0.8, boldness: 0.5, mistakes: 0.4, driftTaste: 0.9, itemPatience: 1.5 } },
  { name: 'Oda Varg', color: '#13b4d8', trim: '#d6f7ff', profile: { skill: 0.93, rutTaste: 0.5, boldness: 0.2, mistakes: 1.2, driftTaste: 0.7, itemPatience: 2.5 } },
  { name: 'Lumi Haska', color: '#f5c400', trim: '#3a2a00', profile: { skill: 0.88, rutTaste: 0.7, boldness: 0.35, mistakes: 1.8, driftTaste: 0.5, itemPatience: 0.6 } },
  { name: 'Pip Arkko', color: '#6fd037', trim: '#173d05', profile: { skill: 0.85, rutTaste: 0.9, boldness: 0.85, mistakes: 2.2, driftTaste: 0.4, itemPatience: 1.2 } },
  { name: 'Mara Tundel', color: '#e03aa8', trim: '#ffe0f4', profile: { skill: 0.9, rutTaste: 0.4, boldness: 0.4, mistakes: 1.6, driftTaste: 1.0, itemPatience: 1.8 } },
  { name: 'Bo Kallio', color: '#6c5cff', trim: '#e7e3ff', profile: { skill: 0.86, rutTaste: 0.6, boldness: 0.25, mistakes: 2.6, driftTaste: 0.6, itemPatience: 3 } },
  { name: 'Ilse Morrow', color: '#2b2d42', trim: '#f4d35e', profile: { skill: 0.91, rutTaste: 1.0, boldness: 0.15, mistakes: 1.4, driftTaste: 0.8, itemPatience: 2.2 } },
  { name: 'Teo Brann', color: '#9a5b2e', trim: '#ffd9a8', profile: { skill: 0.87, rutTaste: 0.3, boldness: 0.7, mistakes: 2.0, driftTaste: 0.55, itemPatience: 0.9 } },
];
