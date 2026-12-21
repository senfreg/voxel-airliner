// FlightGame/Input/controls.js - keyboard state for the PlaneController.
// W/S throttle, A/D roll, ArrowUp/Down pitch, Q/E yaw, C camera, G gear, Enter start.
const keys = new Set();
addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  keys.add(k);
  if (e.key === 'Enter') mode = 'play';
  if (k === 'c') view = view === 'cockpit' ? 'chase' : 'cockpit';
  if (k === 'v') view = 'chase';
  if (k === 'g' && mode === 'play') plane.state.gearDown = !plane.state.gearDown;
  if (e.key.startsWith('Arrow')) e.preventDefault();
});
addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
