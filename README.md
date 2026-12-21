# Voxel Airliner

![make.fun bounty](https://make.fun/badge/best-flight-game-20261220-1200.svg) ![rank](https://make.fun/badge/best-flight-game-20261220-1200/senfreg/voxel-airliner/rank.svg) ![reward](https://make.fun/badge/best-flight-game-20261220-1200/senfreg/voxel-airliner/reward.svg)

Original voxel flight game: chase view and pilot-seat cockpit, stepped mountains, coast and sea, pine forest, twin runways, gold target ring ahead, big lit gauges and giant ALT/SPD/HDG readouts. Three routes, 36 rings, 12 islands, fuel and hull decisions, landing finale.

Source structure: constants.js, plane-controller.js (PlaneController flight model), camera.js, hud.js, world.js, controls.js, mission.js, plus terrain/plane/cockpit renderers.

Play: open `game/index.html`, Enter start. W/S throttle, A/D roll, ArrowUp/Down pitch, Q/E yaw, C camera (chase/cockpit), G landing gear — touchdown with gear up crashes. Missions: ring run, approach, touchdown; fuel burns with throttle, hard sink rates damage the hull.
