// Ember Drift — keyboard and mouse input.
// One job: turn key presses and clicks into a plain keys object and a
// click-to-fly target the simulation can steer toward.

export function createInput(canvas) {
  const keys = {
    thrust: false,
    left: false,
    right: false,
    brake: false,
    target: null,
  };
  const pressed = new Set();

  const map = {
    KeyW: 'thrust',
    ArrowUp: 'thrust',
    KeyA: 'left',
    ArrowLeft: 'left',
    KeyD: 'right',
    ArrowRight: 'right',
    KeyS: 'brake',
    ArrowDown: 'brake',
  };

  function onKeyDown(e) {
    if (e.repeat) return;
    const action = map[e.code];
    if (action) {
      keys[action] = true;
      e.preventDefault();
    }
    pressed.add(e.code);
  }

  function onKeyUp(e) {
    const action = map[e.code];
    if (action) keys[action] = false;
  }

  function onBlur() {
    keys.thrust = false;
    keys.left = false;
    keys.right = false;
    keys.brake = false;
  }

  // A click sets a fly-to point in canvas pixels; main.js converts it
  // to world coordinates with the current camera.
  function onClick(e) {
    const rect = canvas.getBoundingClientRect();
    keys.target = {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      at: performance.now(),
    };
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('click', onClick);

  // True once for the frame after the key went down, then clears.
  function wasPressed(code) {
    if (!pressed.has(code)) return false;
    pressed.delete(code);
    return true;
  }

  function clearPressed() {
    pressed.clear();
  }

  return { keys, wasPressed, clearPressed };
}
