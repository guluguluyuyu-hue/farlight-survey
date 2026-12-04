// Farlight Survey — player input: the held-key set, one-shot key presses, and mouse
// clicks translated to world coordinates for setting a nav marker. The game reads
// this state each frame; the screenshot autopilot writes the same shape directly.

export class Input {
  constructor(canvas, camera) {
    this.keys = new Set();
    this.pressed = new Set(); // one-shot, drained by the game each frame
    this.camera = camera;
    this.navClick = null;     // { x, y } in world units, drained by the game
    this.anyGesture = false;  // first key/click, for waking audio
    addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.keys.add(e.code);
      this.anyGesture = true;
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    canvas.addEventListener('pointerdown', (e) => {
      this.anyGesture = true;
      const rect = canvas.getBoundingClientRect();
      const sx = (e.clientX - rect.left) * (canvas.width / rect.width);
      const sy = (e.clientY - rect.top) * (canvas.height / rect.height);
      this.navClick = { x: this.camera.x + sx, y: this.camera.y + sy };
    });
  }

  /** The flight input shape physics.js consumes, from the held keys. */
  flight() {
    const k = this.keys;
    return {
      turn: (k.has('KeyA') || k.has('ArrowLeft') ? -1 : 0) + (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0),
      thrust: k.has('KeyW') || k.has('ArrowUp'),
      boost: k.has('ShiftLeft') || k.has('ShiftRight'),
      brake: k.has('KeyS') || k.has('ArrowDown'),
    };
  }

  held(code) { return this.keys.has(code); }

  /** True once per physical press of a code; drains the one-shot set. */
  take(code) {
    if (!this.pressed.has(code)) return false;
    this.pressed.delete(code);
    return true;
  }

  drainPresses() { this.pressed.clear(); }
}
