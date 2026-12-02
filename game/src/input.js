// Keyboard and mouse input: held keys and the pointer are polled every frame, while
// one-shot actions (confirm, pause, mute) are latched as bits and taken once by the loop.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

const MOVE_KEYS = {
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  beam: ['Space', 'ArrowUp', 'KeyW'],
};

export function createInput(canvas) {
  const held = new Set();
  let actions = 0;
  let pointerX = null;
  let pointerDown = false;
  let pointerSeen = false;

  function latch(code) {
    if (code === 'Space' || code === 'Enter') actions |= ACTION_CONFIRM;
    if (code === 'KeyP' || code === 'Escape') actions |= ACTION_PAUSE;
    if (code === 'KeyM') actions |= ACTION_MUTE;
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    held.add(event.code);
    latch(event.code);
    if (MOVE_KEYS.left.includes(event.code) || MOVE_KEYS.right.includes(event.code) || MOVE_KEYS.beam.includes(event.code)) {
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  window.addEventListener('blur', () => {
    held.clear();
    pointerDown = false;
  });

  function trackPointer(event) {
    const rect = canvas.getBoundingClientRect();
    if (rect.width > 0) {
      pointerX = (event.clientX - rect.left) / rect.width;
      pointerSeen = true;
    }
  }
  canvas.addEventListener('pointermove', trackPointer);
  canvas.addEventListener('pointerdown', (event) => {
    trackPointer(event);
    pointerDown = true;
    actions |= ACTION_CONFIRM;
  });
  window.addEventListener('pointerup', () => {
    pointerDown = false;
  });

  return {
    /** -1, 0 or 1 from the movement keys. */
    direction() {
      const left = MOVE_KEYS.left.some((code) => held.has(code));
      const right = MOVE_KEYS.right.some((code) => held.has(code));
      return (right ? 1 : 0) - (left ? 1 : 0);
    },
    /** True while the beam key or the mouse button is held. */
    beamHeld() {
      return pointerDown || MOVE_KEYS.beam.some((code) => held.has(code));
    },
    /** Pointer position as a fraction of the canvas width, or null before the mouse is seen. */
    pointerFraction() {
      return pointerSeen ? pointerX : null;
    },
    /** The latched one-shot actions since the last call; taking them clears them. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
