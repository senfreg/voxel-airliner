# Voxel Airliner

![best-flight-game](https://make.fun/badge/best-flight-game-20261220-1200.svg) ![rank](https://make.fun/badge/best-flight-game-20261220-1200/senfreg/voxel-airliner/rank.svg) ![reward](https://make.fun/badge/best-flight-game-20261220-1200/senfreg/voxel-airliner/reward.svg) [![make.fun](https://img.shields.io/badge/make.fun-bounty-blue)](https://make.fun/bounty/best-flight-game-20261220-1200)

Original zero-dependency voxel flight game: white voxel airliner, gold navigation ring,
coast, forest and runway, chase view and pilot-seat cockpit view. Everything is generated
in code — no external textures or libraries. `game/` runs offline: open `game/index.html`.

## Play

W/S throttle · A/D roll · ArrowUp/Down pitch · Q/E rudder · C chase/cockpit camera ·
G landing gear (must be down to touch down) · R restart · P pause.

Mission: thread the gold ring (+250), line up on runway heading 000, gear down, land
softly (perfect +1000). Fuel burns with throttle; hard, belly or off-runway touchdowns
damage the hull and raise stall speed.

## Source structure (src/, one responsibility each)

- `constants.ts` palette, aircraft, runway and world parameters
- `math.ts` vectors, matrices, interpolation, seeded random
- `renderer.ts` Canvas2D voxel renderer (perspective, near-plane clip, painter sort, fog)
- `world.ts` sea, beach, fields, runway, lights, terminal, forest, hills, clouds, gold ring
- `plane.ts` flight model: aero, fuel, damage, touchdown grading, airframe boxes
- `camera.ts` chase / cockpit cameras with damping and shake
- `controls.ts` keyboard input to normalized control amounts
- `mission.ts` mission state machine NAV -> APPROACH -> LANDED / CRASHED
- `hud.ts` heading tape, mission card, airspeed/attitude/altitude gauges, terrain screen
- `main.ts` assembly, main loop, vendor host binding
- `vendor-shim.ts` minimal canvas host used by the offline build

Root `main.ts` hands the entry in (copies `game/` + `screenshots/`, writes dossier via
`vendor/makefun-game.ts`, the kit copy unchanged). Build: `tsc -p tsconfig.json`
outputs `game/game.js` (committed, so the game runs as-is).
