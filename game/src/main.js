// FlightGame/GameManager/main.js - frame loop: PlaneController, world, plane/cockpit, HUD.
const cv = document.getElementById('c'), ctx = cv.getContext('2d');
let s = makeFlight(), w = makeWorld(), last = performance.now();
applyShot(s);
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (mode === 'play') stepFlight(s, dt);
  drawWorld(ctx, s, w, mode === 'landed' ? 'landed' : 'chase');
  if (view === 'cockpit' && mode === 'play') drawCockpit(ctx, s);
  else drawPlane(ctx, s, mode === 'landed');
  drawHUD(ctx, s, view);
  drawScreen(ctx, s, mode);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
