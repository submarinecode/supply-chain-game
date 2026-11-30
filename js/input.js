const KEYS = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  z: 'a',
  Z: 'a',
  x: 'b',
  X: 'b',
  a: 'y',
  A: 'y',
  s: 'x',
  S: 'x',
  q: 'l',
  Q: 'l',
  w: 'r',
  W: 'r',
  Enter: 'start',
  Shift: 'select',
  Escape: 'b',
};

const REPEAT = new Set(['up', 'down', 'left', 'right', 'l', 'r']);

const GP = {
  0: 'a',
  1: 'b',
  2: 'y',
  3: 'x',
  4: 'l',
  5: 'r',
  8: 'select',
  9: 'start',
  12: 'up',
  13: 'down',
  14: 'left',
  15: 'right',
};

export function createInput(target = window) {
  const queue = [];
  const clicks = [];
  const hold = new Map();

  function pushKey(event) {
    const button = KEYS[event.key];
    if (!button) return;
    if (event.repeat && !REPEAT.has(button)) return;
    event.preventDefault();
    queue.push(button);
  }

  target.addEventListener('keydown', pushKey);

  function poll() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const down = new Set();
    for (const pad of pads) {
      if (!pad) continue;
      pad.buttons.forEach((button, index) => {
        const name = GP[index];
        if (name && button.pressed) down.add(name);
      });
      const ax = pad.axes[0] || 0;
      const ay = pad.axes[1] || 0;
      if (ax < -0.55) down.add('left');
      if (ax > 0.55) down.add('right');
      if (ay < -0.55) down.add('up');
      if (ay > 0.55) down.add('down');
    }
    for (const [name, frames] of hold) {
      if (!down.has(name)) hold.delete(name);
      else hold.set(name, frames + 1);
    }
    for (const name of down) {
      if (!hold.has(name)) hold.set(name, 1);
      const frames = hold.get(name);
      if (frames === 1 || (REPEAT.has(name) && frames > 14 && (frames - 14) % 4 === 0)) {
        queue.push(name);
      }
    }
  }

  return {
    poll,
    click(name, x, y) {
      clicks.push({ name, x, y });
    },
    consume() {
      const buttons = queue.splice(0, queue.length);
      const pointer = clicks.splice(0, clicks.length);
      return { buttons, clicks: pointer };
    },
  };
}
