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
];
