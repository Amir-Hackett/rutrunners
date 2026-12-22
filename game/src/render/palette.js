// One palette for the whole game: low winter sun on white powder, blue shadows in the ruts,
// dark pines, amber for everything you can pick up and the HUD's ink.

export const PALETTE = {
  deep: [246, 249, 255],
  groomed: [186, 198, 234],
  rut: [104, 122, 188],
  ice: [118, 186, 222],
  iceDeep: [74, 140, 190],
  shadow: 'rgba(38, 52, 110, 0.32)',
  pine: '#1f4a3c',
  pineDark: '#143328',
  pineSnow: '#e9f1fb',
  pole: '#ff6a1a',
  amber: '#ffb21e',
  ink: '#10193a',
  inkSoft: 'rgba(16, 25, 58, 0.72)',
  paper: '#f4f7ff',
  gate: '#e8323c',
  tierColors: ['#69c8ff', '#ffb21e', '#ff4fd0'],
};

export const FONT = '"Avenir Next", "Futura", "Trebuchet MS", "Segoe UI", sans-serif';

export function ordinal(n) {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

export function formatTime(t) {
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(2)}`;
}
