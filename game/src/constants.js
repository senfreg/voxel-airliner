// FlightGame/constants.js - world palette and airliner tuning in one place.
const WORLD = {
  sky: '#87c8ff', grass: '#72b968', sea: '#348ede', runway: '#444444',
  voxel: 4, ringGold: '#ffcf2e', cloud: '#ffffff', pine: '#2e7d46'
};
const PLANE = {
  maxSpeed: 320, idleThrottle: 0.02, maxThrottle: 1,
  fuelMax: 100, damageMax: 100,
  lift: 0.003, drag: 0.0012, gravity: 9.8,
  cruiseAlt: 320, runwayAlt: 24, safeSink: 6, hardSink: 14
};
const KEYS_HELP = 'W/S THROTTLE · A/D ROLL · ↑↓ PITCH · Q/E YAW · C CAMERA · G GEAR';
