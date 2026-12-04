// Starfall Survey — keyboard state and clickable button hotspots.
// The game is playable with keys alone and with the mouse alone.
export function createInput() {
  return {
    keys: new Set(),
    pressed: new Set(),
    mouse: { x: 0, y: 0, clicked: false },
    buttons: [],
  };
}

const KEYMAP = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  KeyE: 'scan',
  KeyP: 'pause',
  KeyM: 'mute',
  KeyR: 'restart',
  Enter: 'confirm',
  Space: 'confirm',
};

export function attachInput(input, canvas) {
  window.addEventListener('keydown', (event) => {
    const action = KEYMAP[event.code];
    if (action) {
      if (!event.repeat) input.pressed.add(action);
      input.keys.add(action);
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => {
    const action = KEYMAP[event.code];
    if (action) input.keys.delete(action);
  });
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = (event.clientX - rect.left) * (canvas.width / rect.width);
    input.mouse.y = (event.clientY - rect.top) * (canvas.height / rect.height);
  });
  canvas.addEventListener('click', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = (event.clientX - rect.left) * (canvas.width / rect.width);
    input.mouse.y = (event.clientY - rect.top) * (canvas.height / rect.height);
    input.mouse.clicked = true;
  });
}

// Thrust direction from held keys, -1..1 per axis.
export function thrustVector(input) {
  let ax = 0;
  let ay = 0;
  if (input.keys.has('left')) ax -= 1;
  if (input.keys.has('right')) ax += 1;
  if (input.keys.has('up')) ay -= 1;
  if (input.keys.has('down')) ay += 1;
  return { ax, ay };
}

// Consume one-shot presses (confirm / pause / mute / restart / scan).
export function takePressed(input, action) {
  if (input.pressed.has(action)) {
    input.pressed.delete(action);
    return true;
  }
  return false;
}

export function clearPressed(input) {
  input.pressed.clear();
}

// Buttons registered each frame by the HUD; a click inside one fires it.
export function registerButton(input, id, x, y, w, h) {
  input.buttons.push({ id, x, y, w, h });
}

export function clickedButton(input) {
  if (!input.mouse.clicked) return null;
  input.mouse.clicked = false;
  for (const b of input.buttons) {
    if (input.mouse.x >= b.x && input.mouse.x <= b.x + b.w
      && input.mouse.y >= b.y && input.mouse.y <= b.y + b.h) {
      return b.id;
    }
  }
  return null;
}

export function resetButtons(input) {
  input.buttons.length = 0;
}
