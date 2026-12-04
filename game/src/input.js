// input.js — keyboard and mouse in one place. One readInput() per frame.

const keys = new Set();
const pressed = new Set();     // keys that went down since the last read
let mouseX = 0;
let mouseY = 0;
let click = null;              // { x, y } in stage pixels, consumed each frame

export function initInput(canvas) {
  window.addEventListener('keydown', (event) => {
    // The page must not scroll or move focus out of the game.
    if (event.key === 'Tab' || event.key === ' ') event.preventDefault();
    const key = normalise(event.key);
    if (!keys.has(key)) pressed.add(key);
    keys.add(key);
  });

  window.addEventListener('keyup', (event) => {
    keys.delete(normalise(event.key));
  });

  // Losing the window releases every key, so the ship stops thrusting.
  window.addEventListener('blur', () => {
    keys.clear();
    pressed.clear();
  });

  const toStage = (event) => {
    const box = canvas.getBoundingClientRect();
    const scaleX = canvas.clientWidth > 0 ? STAGE_W / box.width : 1;
    const scaleY = canvas.clientHeight > 0 ? STAGE_H / box.height : 1;
    return {
      x: (event.clientX - box.left) * scaleX,
      y: (event.clientY - box.top) * scaleY,
    };
  };

  canvas.addEventListener('mousemove', (event) => {
    const p = toStage(event);
    mouseX = p.x;
    mouseY = p.y;
  });

  canvas.addEventListener('mousedown', (event) => {
    click = toStage(event);
  });

  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
}

// The stage is always 1280x720 in design pixels.
const STAGE_W = 1280;
const STAGE_H = 720;

function normalise(key) {
  if (key === ' ' || key === 'Spacebar') return 'space';
  if (key === 'Tab') return 'tab';
  if (key === 'Enter') return 'enter';
  if (key === 'Escape') return 'escape';
  if (key === 'ArrowUp') return 'arrowup';
  if (key === 'ArrowDown') return 'arrowdown';
  if (key === 'ArrowLeft') return 'arrowleft';
  if (key === 'ArrowRight') return 'arrowright';
  return key.length === 1 ? key.toLowerCase() : key.toLowerCase();
}

// Snapshot of the frame's input. Consumes the click and the edge presses.
export function readInput() {
  const held = (...names) => names.some((n) => keys.has(n)) ? 1 : 0;

  const thrust = held('w', 'arrowup') - held('s', 'arrowdown');
  const turn = held('d', 'arrowright') - held('a', 'arrowleft');

  // Digits 1-9 pick the site at that index of the sector list.
  let targetIndex = -1;
  for (let i = 1; i <= 9; i += 1) {
    if (pressed.has(String(i))) {
      targetIndex = i - 1;
      break;
    }
  }

  const snapshot = {
    thrust,
    turn,
    mouseX,
    mouseY,
    click,
    targetIndex,
    scan: pressed.has('space'),
    action: pressed.has('e'),
    tab: pressed.has('tab'),
    enter: pressed.has('enter'),
    restart: pressed.has('r'),
  };

  click = null;
  pressed.clear();
  return snapshot;
}
