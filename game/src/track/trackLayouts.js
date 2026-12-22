// The circuits, as control points (x, y, half width). The main road is a closed loop driven in
// point order from the first point. Each shortcut is an open run through deep powder that leaves
// and rejoins the road. It is slower than the road until someone ploughs it open.

export const TRACKS = [
  {
    id: 'kettle',
    name: 'Kettle Hollow',
    blurb: 'A frozen tarn, a pine gap and a long white cut through the birches',
    world: { w: 2440, h: 1640 },
    sky: { sunX: -0.62, sunY: -0.78 },
    road: [
      { x: 560, y: 280, w: 64 },
      { x: 1100, y: 250, w: 66 },
      { x: 1650, y: 272, w: 64 },
      { x: 2020, y: 400, w: 60 },
      { x: 2200, y: 690, w: 58 },
      { x: 2010, y: 985, w: 60 },
      { x: 1700, y: 1045, w: 60 },
      { x: 1450, y: 905, w: 58 },
      { x: 1185, y: 965, w: 60 },
      { x: 1085, y: 1205, w: 62 },
      { x: 860, y: 1395, w: 62 },
      { x: 520, y: 1405, w: 62 },
      { x: 290, y: 1235, w: 64 },
      { x: 215, y: 900, w: 70 },
      { x: 300, y: 520, w: 66 },
    ],
    shortcuts: [
      {
        name: 'Pine Gap',
        powder: 0.8,
        points: [
          { x: 2045, y: 440, w: 30 },
          { x: 1950, y: 600, w: 32 },
          { x: 1945, y: 790, w: 32 },
          { x: 2005, y: 945, w: 30 },
        ],
      },
      {
        name: 'Birch Cut',
        powder: 0.95,
        points: [
          { x: 1170, y: 1000, w: 30 },
          { x: 930, y: 1095, w: 34 },
          { x: 640, y: 1140, w: 34 },
          { x: 335, y: 1205, w: 30 },
        ],
      },
    ],
    lake: { x: 250, y: 760, rx: 175, ry: 250 },
    // Item caches: distance along the lap (0..1), and on the shortcuts (index, 0..1).
    caches: [0.1, 0.43, 0.8],
    shortcutCaches: [0.5, 0.45],
  },
  {
    id: 'ridgeback',
    name: 'Ridgeback Pass',
    blurb: 'A frozen river across the home straight and an avalanche chute that skips the whole north loop',
    world: { w: 2720, h: 1700 },
    sky: { sunX: -0.7, sunY: -0.71 },
    road: [
      { x: 520, y: 1360, w: 64 },
      { x: 1100, y: 1410, w: 64 },
      { x: 1700, y: 1385, w: 62 },
      { x: 2150, y: 1250, w: 60 },
      { x: 2470, y: 960, w: 58 },
      { x: 2300, y: 610, w: 58 },
      { x: 1960, y: 520, w: 58 },
      { x: 1760, y: 700, w: 58 },
      { x: 1500, y: 810, w: 60 },
      { x: 1250, y: 660, w: 60 },
      { x: 1240, y: 390, w: 60 },
      { x: 1000, y: 230, w: 62 },
      { x: 640, y: 255, w: 62 },
      { x: 370, y: 450, w: 62 },
      { x: 290, y: 800, w: 64 },
      { x: 330, y: 1150, w: 64 },
    ],
    shortcuts: [
      {
        name: 'Avalanche Chute',
        powder: 1.55,
        points: [
          { x: 1215, y: 690, w: 32 },
          { x: 950, y: 720, w: 34 },
          { x: 640, y: 760, w: 34 },
          { x: 335, y: 800, w: 32 },
        ],
      },
      {
        name: 'Ridge Line',
        powder: 1.05,
        points: [
          { x: 2175, y: 1215, w: 30 },
          { x: 2170, y: 1020, w: 32 },
          { x: 2175, y: 830, w: 32 },
          { x: 2250, y: 680, w: 30 },
        ],
      },
    ],
    lake: { x: 1400, y: 1420, rx: 120, ry: 330 },
    caches: [0.08, 0.37, 0.72],
    shortcutCaches: [0.5, 0.5],
  },
];
