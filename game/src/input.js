// Keyboard and mouse state for the cockpit. The world reads a plain control object each step:
// sideways (-1..1), pitch (-1..1), throttleDelta (-1..1) and the one-shot buttons, so the
// screenshot autopilot can drive the very same shape.

export function createInput(target) {
  const keys = new Set();
  const state = {
    /** Set by the game when a screen wants the next Enter/click (title, debrief). */
    confirmPressed: false,
    dropPressed: false,
    /** Mouse steering: -1..1 across the window, or null when the mouse has not moved. */
    mouseSteer: null,
    muted: false,
  };

  target.addEventListener('keydown', (event) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(event.code)) event.preventDefault();
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'Enter') state.confirmPressed = true;
    if (event.code === 'Space') state.dropPressed = true;
    if (event.code === 'KeyM') state.muted = !state.muted;
  });
  target.addEventListener('keyup', (event) => keys.delete(event.code));
  target.addEventListener('blur', () => keys.clear());
  target.addEventListener('mousemove', (event) => {
    state.mouseSteer = Math.max(-1, Math.min(1, (event.clientX / target.innerWidth - 0.5) * 2));
  });
  target.addEventListener('mousedown', () => {
    state.confirmPressed = true;
  });

  /** The control object for one step; keyboard wins over the mouse when both speak. */
  function read() {
    let sideways = 0;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) sideways -= 1;
    if (keys.has('ArrowRight') || keys.has('KeyD')) sideways += 1;
    if (sideways === 0 && state.mouseSteer !== null && Math.abs(state.mouseSteer) > 0.18) sideways = state.mouseSteer;
    // Pitch is the arrow keys alone (up = climb, down = descend); W/S work the throttle.
    let pitch = 0;
    if (keys.has('ArrowUp')) pitch += 1;
    if (keys.has('ArrowDown')) pitch -= 1;
    let throttleDelta = 0;
    if (keys.has('KeyW') || keys.has('ShiftLeft') || keys.has('ShiftRight')) throttleDelta += 1;
    if (keys.has('KeyS') || keys.has('ControlLeft')) throttleDelta -= 1;
    const drop = state.dropPressed;
    const confirm = state.confirmPressed;
    state.dropPressed = false;
    state.confirmPressed = false;
    return { sideways, pitch, throttleDelta, drop, confirm };
  }

  return { read, state };
}
