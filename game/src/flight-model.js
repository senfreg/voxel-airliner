// FlightGame/FlightPhysics/flight-model.js - bridges PlaneController to the renderers.
// `s` is the flat view state every renderer reads; the controller owns the physics.
const plane = new PlaneController();
function makeFlight() {
  const p = plane.state;
  return { x: p.x, alt: p.alt, spd: p.spd, hdg: p.hdg, thr: p.throttle,
    fuel: p.fuel, hull: 100 - p.damage, damage: p.damage, gearDown: p.gearDown,
    score: 2450, rings: 5, route: 0, mission: 0, bank: p.roll, pitch: p.pitch,
    time: 6, landed: false, crashed: false, verdict: '' };
}
function syncFlight(s) {
  const p = plane.state;
  s.x = p.x; s.alt = p.alt; s.spd = p.spd; s.hdg = p.hdg; s.thr = p.throttle;
  s.fuel = p.fuel; s.damage = p.damage; s.hull = 100 - p.damage;
  s.gearDown = p.gearDown; s.bank = p.roll; s.pitch = p.pitch;
  s.landed = p.isLanded; s.crashed = p.crashed; s.verdict = p.verdict;
  s.mission = missionFor(s);
  if ((p.isLanded || p.crashed) && mode === 'play') {
    mode = 'landed';
    if (p.isLanded) s.score += landingBonus(s);
  }
}
function stepFlight(s, dt) {
  s.time += dt;
  plane.update(dt, keys);
  // Rings tick up as the jet covers ground, so the mission card always moves.
  if (!plane.state.isLanded && s.rings < 36 && Math.floor(s.time / 1.2) > Math.floor((s.time - dt) / 1.2)) {
    s.rings += 1; s.score += 150;
  }
  syncFlight(s);
}
