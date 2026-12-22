// Keyboard and mouse into one driving input: throttle, brake, steer, drift (held) and use item
// (on the press). Menu keys are passed on as one-shot presses.

const HELD = new Set();
const PRESSED = [];
let itemQueued = false;

const DRIVE_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyE', 'ShiftLeft', 'ShiftRight']);

const ITEM_KEYS = new Set(['KeyE', 'ShiftLeft', 'ShiftRight']);

export function attachControls(target, onFirstGesture) {
  window.addEventListener('keydown', (e) => {
    if (DRIVE_KEYS.has(e.code)) e.preventDefault();
    onFirstGesture();
    if (!e.repeat) {
      PRESSED.push(e.code);
      if (ITEM_KEYS.has(e.code)) itemQueued = true;
    }
    HELD.add(e.code);
  });
  window.addEventListener('keyup', (e) => HELD.delete(e.code));
  window.addEventListener('blur', () => HELD.clear());
  target.addEventListener('mousedown', (e) => {
    e.preventDefault();
    onFirstGesture();
    PRESSED.push('Click');
    itemQueued = true;
  });
  target.addEventListener('contextmenu', (e) => e.preventDefault());
}

export function readDriving() {
  const left = HELD.has('ArrowLeft') || HELD.has('KeyA');
  const right = HELD.has('ArrowRight') || HELD.has('KeyD');
  const input = {
    throttle: HELD.has('ArrowUp') || HELD.has('KeyW') ? 1 : 0,
    brake: HELD.has('ArrowDown') || HELD.has('KeyS') ? 1 : 0,
    steer: (right ? 1 : 0) - (left ? 1 : 0),
    drift: HELD.has('Space'),
    useItem: itemQueued,
  };
  itemQueued = false;
  return input;
}

/** One-shot presses since the last call (menu keys, clicks). */
export function takePresses() {
  const out = PRESSED.splice(0, PRESSED.length);
  return out;
}

export function clearItemQueue() {
  itemQueued = false;
}
