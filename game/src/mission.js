// FlightGame/Mission/mission.js - three beats: ring run, approach, touchdown.
const MISSIONS = [
  { name: 'RING RUN', task: 'Thread the gold rings over the coast', goal: 36 },
  { name: 'APPROACH', task: 'Slow down, gear down with G, line up', goal: 36 },
  { name: 'TOUCHDOWN', task: 'Gentle sink rate onto the runway', goal: 36 }
];
function missionFor(s) {
  if (s.isLanded || s.crashed) return 2;
  return s.rings >= 30 || s.alt < 140 ? 1 : 0;
}
function landingBonus(s) {
  if (s.crashed) return 0;
  return s.verdict.startsWith('SMOOTH') ? 500 : s.verdict.startsWith('FIRM') ? 250 : 100;
}
