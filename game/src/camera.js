// FlightGame/camera.js - chase camera behind the jet, cockpit camera in the seat.
// The renderers read `view`; C toggles it in controls.js, V returns to chase.
function cameraLabel() { return view === 'cockpit' ? 'COCKPIT' : 'CHASE'; }
