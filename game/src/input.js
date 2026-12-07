// The keyboard and the mouse. Movement is read every frame from the keys held; a pass and a
// tackle are edges (one press, one action); the shot is held: the longer the button is down, the
// harder the strike, which is the whole reason a shot has a power meter.

const MOVE_KEYS = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  KeyW: 'up',
  KeyS: 'down',
  KeyA: 'left',
  KeyD: 'right',
};

export function createInput(target) {
  const held = { up: false, down: false, left: false, right: false };
  const state = {
    moveX: 0,
    moveY: 0,
    sprint: false,
    aimX: 640,
    aimY: 380,
    charging: false,
    charge: 0,
    passPressed: false,
    tacklePressed: false,
    startPressed: false,
    restartPressed: false,
    shotReleased: false,
  };

  const onKey = (event, down) => {
    const axis = MOVE_KEYS[event.code];
    if (axis) {
      held[axis] = down;
      event.preventDefault();
      return;
    }
    if (event.code === 'Space') {
      if (down && !event.repeat) state.passPressed = true;
      event.preventDefault();
    } else if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') {
      state.sprint = down;
    } else if (event.code === 'KeyE' || event.code === 'KeyK') {
      if (down && !event.repeat) state.tacklePressed = true;
    } else if (event.code === 'Enter') {
      if (down && !event.repeat) state.startPressed = true;
    } else if (event.code === 'KeyR') {
      if (down && !event.repeat) state.restartPressed = true;
    }
  };

  window.addEventListener('keydown', (event) => onKey(event, true));
  window.addEventListener('keyup', (event) => onKey(event, false));

  target.addEventListener('mousemove', (event) => {
    const point = toWorld(event);
    state.aimX = point.x;
    state.aimY = point.y;
  });
  target.addEventListener('mousedown', (event) => {
    if (event.button !== 0) return;
    state.charging = true;
    state.charge = 0;
    event.preventDefault();
  });
  target.addEventListener('mouseup', (event) => {
    if (event.button !== 0) return;
    if (state.charging) {
      state.shotReleased = true;
      state.charge = 0;
      state.charging = false;
    }
  });
  target.addEventListener('contextmenu', (event) => event.preventDefault());

  let viewport = null;
  function toWorld(event) {
    const canvas = target.getBoundingClientRect ? target.getBoundingClientRect() : null;
    if (viewport && canvas && canvas.width > 0) {
      return {
        x: ((event.clientX - canvas.left) / canvas.width) * 1280,
        y: ((event.clientY - canvas.top) / canvas.height) * 720,
      };
    }
    return { x: event.clientX, y: event.clientY };
  }

  return {
    state,
    setViewport(fn) {
      viewport = fn;
    },
    /** Called once a step: folds the held keys into a direction, and winds the shot charge up. */
    update(dt) {
      state.moveX = (held.right ? 1 : 0) - (held.left ? 1 : 0);
      state.moveY = (held.down ? 1 : 0) - (held.up ? 1 : 0);
      if (state.charging) state.charge = Math.min(1, state.charge + dt * 1.45);
    },
    /** Clears the one-shot flags after a match step has read them. */
    settle() {
      state.passPressed = false;
      state.tacklePressed = false;
      state.startPressed = false;
      state.restartPressed = false;
      state.shotReleased = false;
    },
  };
}
