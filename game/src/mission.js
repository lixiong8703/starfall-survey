// Starfall Survey — the mission state machine: title, flying, paused,
// debrief. The clock, the log and the final score all live here.
import { CONFIG } from './config.js';

export function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function formatMissionTime(elapsed) {
  const s = Math.floor(elapsed);
  const m = Math.floor(s / 60);
  return `T+${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function createMission() {
  return {
    phase: 'title',
    clock: CONFIG.missionSeconds,
    elapsed: 0,
    credits: 0,
    cargo: {},
    discoveries: [],
    log: [],
    relic: false,
    endReason: '',
    score: null,
    paused: false,
  };
}

export function addLog(mission, text) {
  mission.log.push({ t: formatMissionTime(mission.elapsed), text });
  if (mission.log.length > 40) mission.log.shift();
}

export function addCargo(mission, resource, units, value) {
  mission.cargo[resource] = (mission.cargo[resource] || 0) + units;
  mission.credits += units * value;
}

export function recordDiscovery(mission, entry) {
  mission.discoveries.push(entry);
}

export function missionTick(mission, dt) {
  if (mission.phase !== 'playing' || mission.paused) return;
  mission.elapsed += dt;
  mission.clock -= dt;
  if (mission.clock <= 0) {
    mission.clock = 0;
    endMission(mission, 'time up');
  }
}

export function gradeFor(total) {
  if (total >= CONFIG.gradeS) return 'S';
  if (total >= CONFIG.gradeA) return 'A';
  if (total >= CONFIG.gradeB) return 'B';
  return 'C';
}

export function endMission(mission, reason) {
  if (mission.phase === 'debrief') return;
  mission.phase = 'debrief';
  mission.endReason = reason;
  const surveyed = mission.discoveries.filter((d) => d.kind === 'planet').length;
  const surveyBonus = surveyed * CONFIG.surveyBonusPerPlanet;
  const salvageBonus = mission.relic ? CONFIG.relicBonus : 0;
  const hullBonus = mission.hullIntact ? CONFIG.hullIntactBonus : 0;
  const fuelBonus = Math.round((mission.fuelLeft || 0) * 0.5);
  const timeBonus = reason === 'returned early'
    ? Math.floor(mission.clock / 10) * CONFIG.timeBonusPerTenSeconds
    : 0;
  const total = mission.credits + surveyBonus + salvageBonus
    + hullBonus + fuelBonus + timeBonus;
  mission.score = {
    credits: mission.credits,
    surveyBonus,
    salvageBonus,
    hullBonus,
    fuelBonus,
    timeBonus,
    total,
    grade: gradeFor(total),
  };
}

export function resetMission(mission) {
  const fresh = createMission();
  Object.assign(mission, fresh);
}
