// Keyboard + mouse input. Keys are tracked by code so WASD and arrows both
// work; mouse position/click is used by the menu and results screens.

export class Input {
  constructor() {
    this.keys = new Set();
    this.mouse = { x: 0, y: 0, clicked: false, down: false };
    this._pressed = new Set(); // edge-triggered keys, consumed once
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (!e.repeat) this._pressed.add(e.code);
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => { this.keys.clear(); });
    const cv = document.getElementById('game');
    cv.addEventListener('mousemove', (e) => {
      const r = cv.getBoundingClientRect();
      this.mouse.x = (e.clientX - r.left) * (cv.width / r.width);
      this.mouse.y = (e.clientY - r.top) * (cv.height / r.height);
    });
    cv.addEventListener('mousedown', (e) => {
      this.mouse.down = true; this.mouse.clicked = true;
      const r = cv.getBoundingClientRect();
      this.mouse.x = (e.clientX - r.left) * (cv.width / r.width);
      this.mouse.y = (e.clientY - r.top) * (cv.height / r.height);
    });
    window.addEventListener('mouseup', () => { this.mouse.down = false; });
  }

  down(...codes) { return codes.some((c) => this.keys.has(c)); }
  pressed(...codes) { return codes.some((c) => this._pressed.has(c)); }
  // Call once per frame after the game has read edges.
  endFrame() { this._pressed.clear(); this.mouse.clicked = false; }

  get up() { return this.down('ArrowUp', 'KeyW'); }
  get brake() { return this.down('ArrowDown', 'KeyS'); }
  get left() { return this.down('ArrowLeft', 'KeyA'); }
  get right() { return this.down('ArrowRight', 'KeyD'); }
  get drift() { return this.down('Space', 'ShiftLeft', 'ShiftRight'); }
}
