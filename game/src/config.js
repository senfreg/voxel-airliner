// FlightGame/config.js - title, routes and source structure shown in game.
const CFG = {
  title: 'VOXEL AIRLINER',
  subtitle: 'COCKPIT  |  CHASE VIEW  |  TERRAIN  |  RUNWAY TARGET  |  FLIGHT GAUGES',
  tagline: '3 ROUTES · 36 RINGS · 12 ISLANDS · 3 MISSIONS',
  routes: [
    { name: 'COASTAL RING RUN', rings: 8, task: 'Thread 8 gold rings over the bay', reward: 'CENTRED +150' },
    { name: 'FOREST EXPRESS', rings: 12, task: 'Fast low pass through pine valley', reward: 'SPEED BONUS +200' },
    { name: 'RUNWAY FINALE', rings: 16, task: 'Centre every ring, then land', reward: 'SMOOTH LANDING +500' }
  ],
  structure: ['constants.js', 'plane-controller.js', 'camera.js', 'hud.js', 'world.js', 'controls.js', 'mission.js', 'renderers/']
};
