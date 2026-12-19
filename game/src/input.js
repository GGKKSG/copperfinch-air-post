// Keyboard and mouse stick. Mouse position from screen centre banks and
// pitches the plane; keys add on top. One-shot keys are queued as actions
// for the main loop (camera, pause, cargo, mission picks, menu clicks).

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.mouse = { x: 0, y: 0, seen: false };
    this.actions = [];
    this.clicks = [];

    addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
      if (!e.repeat) {
        if (k === 'c') this.actions.push('camera');
        if (k === 'p' || k === 'escape') this.actions.push('pause');
        if (k === 'r') this.actions.push('restart');
        if (k === 'm') this.actions.push('mute');
        if (k === 'enter') this.actions.push('confirm');
        if (k === ' ') this.actions.push('cargo');
        if (k === '1' || k === '2' || k === '3') this.actions.push('mission-' + k);
      }
      this.keys.add(k);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    canvas.addEventListener('pointermove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      this.mouse.y = ((e.clientY - r.top) / r.height) * 2 - 1;
      this.mouse.seen = true;
    });
    canvas.addEventListener('pointerdown', (e) => {
      const r = canvas.getBoundingClientRect();
      this.clicks.push({
        x: (e.clientX - r.left) / r.width,
        y: (e.clientY - r.top) / r.height,
      });
      this.actions.push('pointer');
    });
  }

  // Continuous stick for the flight model, each axis -1..1.
  stick() {
    let roll = 0;
    let pitch = 0;
    let throttle = 0;
    if (this.keys.has('arrowleft') || this.keys.has('a')) roll -= 1;
    if (this.keys.has('arrowright') || this.keys.has('d')) roll += 1;
    if (this.keys.has('arrowup')) pitch += 1;
    if (this.keys.has('arrowdown')) pitch -= 1;
    if (this.keys.has('w')) throttle += 1;
    if (this.keys.has('s')) throttle -= 1;
    if (this.mouse.seen && Math.abs(this.mouse.x) > 0.14) roll += this.mouse.x * 0.9;
    if (this.mouse.seen && Math.abs(this.mouse.y) > 0.16) pitch += -this.mouse.y * 0.75;
    const clamp = (v) => Math.max(-1, Math.min(1, v));
    return {
      roll: clamp(roll),
      pitch: clamp(pitch),
      throttle,
      brake: this.keys.has(' '),
    };
  }

  takeActions() {
    const out = this.actions;
    this.actions = [];
    return out;
  }

  takeClicks() {
    const out = this.clicks;
    this.clicks = [];
    return out;
  }
}
