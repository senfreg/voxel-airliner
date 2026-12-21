// FlightGame/Player/plane-controller.js - PlaneController: the flight model.
// Owns position, velocity, attitude, throttle, fuel, damage and gear state.
// Controls are independent axes: W/S throttle, A/D roll, arrows pitch, Q/E yaw.
class PlaneController {
  constructor() {
    this.state = {
      x: 0, y: PLANE.cruiseAlt, z: 0,
      vx: 0, vy: 0, vz: 58,
      pitch: 0, yaw: 0, roll: 0,
      throttle: 0.78, fuel: 62, damage: 18,
      alt: PLANE.cruiseAlt, spd: 210, hdg: 47,
      gearDown: true, isLanded: false, crashed: false, verdict: ''
    };
  }
  update(dt, keys) {
    const s = this.state;
    if (s.crashed || s.isLanded) { s.vx *= 0.9; s.vz *= 0.9; s.spd *= 0.9; return; }
    // Fuel burn follows throttle; empty tanks kill thrust and force a glide.
    if (s.fuel > 0) s.fuel = Math.max(0, s.fuel - s.throttle * dt * 1.8);
    else s.throttle = 0;
    // Independent control axes, smoothed so the jet never snaps.
    if (keys.has('w')) s.throttle = Math.min(PLANE.maxThrottle, s.throttle + dt * 0.3);
    if (keys.has('s')) s.throttle = Math.max(PLANE.idleThrottle, s.throttle - dt * 0.3);
    if (keys.has('a')) s.roll = Math.max(-1, s.roll - dt * 2.4);
    else if (keys.has('d')) s.roll = Math.min(1, s.roll + dt * 2.4);
    else s.roll *= Math.pow(0.25, dt);
    if (keys.has('arrowup')) s.pitch = Math.min(1, s.pitch + dt * 2.6);
    else if (keys.has('arrowdown')) s.pitch = Math.max(-1, s.pitch - dt * 2.6);
    else s.pitch *= Math.pow(0.35, dt);
    if (keys.has('q')) s.yaw -= dt * 14;
    if (keys.has('e')) s.yaw += dt * 14;
    // Thrust along heading, lift from speed, drag and gravity settle the rest.
    const thrust = s.throttle * 5.4;
    s.vz += (thrust - s.vz * PLANE.drag * 60) * dt;
    s.vx += s.roll * thrust * dt * 1.4;
    s.vx *= Math.pow(0.55, dt);
    const lift = Math.max(0, s.vz - 34) * PLANE.lift * 40;
    s.vy += (s.pitch * 18 + lift - PLANE.gravity * 0.45 - s.vy * 1.4) * dt;
    s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
    s.alt = Math.max(0, s.y);
    s.spd = Math.round(Math.hypot(s.vx, s.vy, s.vz) * 3.6);
    s.hdg = ((47 + s.yaw + s.roll * 18) % 360 + 360) % 360;
    this.touchdown(dt);
  }
  touchdown(dt) {
    const s = this.state;
    if (s.y > PLANE.runwayAlt + 2) return;
    const sink = -s.vy;
    if (!s.gearDown) { // Belly landing: the airframe takes it all.
      s.damage = PLANE.damageMax; s.crashed = true; s.verdict = 'CRASHED — NO GEAR';
    } else if (sink > PLANE.hardSink || Math.abs(s.roll) > 0.75) {
      s.damage = Math.min(PLANE.damageMax, s.damage + 55);
      s.crashed = s.damage >= PLANE.damageMax;
      s.verdict = s.crashed ? 'CRASHED — HARD IMPACT' : 'HARD LANDING';
      s.isLanded = !s.crashed;
    } else {
      s.damage = Math.min(PLANE.damageMax, s.damage + Math.max(0, sink - PLANE.safeSink) * 2);
      s.isLanded = true;
      s.verdict = sink <= PLANE.safeSink ? 'SMOOTH LANDING' : 'FIRM LANDING';
    }
    s.y = PLANE.runwayAlt; s.vy = 0;
  }
}
