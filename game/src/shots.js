// FlightGame/GameManager/shots.js - deterministic scenes for screenshots.
// cover = chase runway coast, title = routes + structure, cockpit = big gauges, landed = runway finale.
const q = new URLSearchParams(location.search);
const shotName = q.get('shot') || 'cover';
let mode = shotName === 'title' ? 'start' : shotName === 'landed' ? 'landed' : 'play';
let view = shotName === 'cockpit' ? 'cockpit' : 'chase';
function applyShot(s) {
  if (shotName === 'cockpit') { s.alt = 320; s.spd = 210; s.hdg = 47; s.thr = 0.78; s.fuel = 62; s.hull = 82; s.time = 6; }
  if (shotName === 'landed') { s.alt = 24; s.spd = 168; s.hdg = 47; s.rings = 36; s.score = 6850; s.route = 2; s.time = 14; s.mission = 2; s.verdict = 'SMOOTH LANDING'; s.gearDown = true; }
  if (shotName === 'title') { s.time = 3; s.rings = 0; s.score = 0; }
  if (shotName === 'cover') { s.time = 6; s.rings = 5; s.score = 2450; s.gearDown = true; s.ringAim = true; }
}
