// scan.js — 扫描/采集逻辑。
// 靠近目标按 E（或点 SCAN 按钮）开始扫描：先扣 5 点燃料，
// 进度环转满 1.2 秒后结算产量、写日志、触发发现事件。
// 每种目标一生只能扫一次。

import { CONFIG } from './config.js';
import { distance, maybeRevealWreck } from './system.js';

export function createScan() {
  return {
    active: false,
    target: null,
    targetKind: 'planet',
    progress: 0,
    seconds: 0,
  };
}

// 产量公式：基础 8–14 个单位，再按富集星级打五折到全额。
export function scanYield(target, randValue) {
  const base = 8 + Math.floor(randValue * 7);
  return Math.round(base * (0.5 + 0.5 * target.stars));
}

// 在扫描范围内找最近的可扫目标。
// 距离按"表面距"算：中心距减目标半径再减船半径，<= scanRange 才算够得着。
export function findScanTarget(ship, system) {
  let best = null;
  let bestGap = Infinity;
  const consider = (kind, ref, radius) => {
    const gap = distance(ship.x, ship.y, ref.x, ref.y) - radius - CONFIG.shipRadius;
    if (gap <= CONFIG.scanRange && gap < bestGap) {
      bestGap = gap;
      best = { kind, ref };
    }
  };
  for (const planet of system.planets) {
    if (!planet.surveyed && !planet.swallowed) consider('planet', planet, planet.radius);
  }
  const wreck = system.wreck;
  if (wreck.revealed && !wreck.surveyed) consider('wreck', wreck, wreck.radius);
  const comet = system.comet;
  if (!comet.surveyed) consider('comet', comet, comet.radius);
  const probe = system.probe;
  if (!probe.surveyed) consider('probe', probe, probe.radius);
  const storm = system.storm;
  if (!storm.surveyed) consider('storm', storm, storm.nexusRadius);
  return best;
}

// 尝试开始扫描：正在扫、燃料不够、附近没目标都会被拒。
export function tryStartScan(scan, ship, system) {
  if (scan.active) return false;
  if (ship.fuel < CONFIG.scanFuelCost) return false;
  const found = findScanTarget(ship, system);
  if (!found) return false;
  scan.active = true;
  scan.target = found.ref;
  scan.targetKind = found.kind;
  scan.progress = 0;
  scan.seconds = 0;
  ship.fuel -= CONFIG.scanFuelCost;
  return true;
}

// 推进扫描计时；到点先把扫描状态清干净，再按目标种类结算。
export function updateScan(scan, ship, system, dt, randValue, hooks) {
  if (!scan.active) return;
  scan.seconds += dt;
  scan.progress = Math.min(1, scan.seconds / CONFIG.scanSeconds);
  if (scan.progress < 1) return;

  const target = scan.target;
  const kind = scan.targetKind;
  scan.active = false;
  scan.target = null;
  scan.targetKind = 'planet';
  scan.progress = 0;
  scan.seconds = 0;
  if (!target) return;

  if (kind === 'planet') {
    const units = scanYield(target, randValue);
    target.surveyed = true;
    system.surveyedCount += 1;
    if (hooks && typeof hooks.onSurveyed === 'function') hooks.onSurveyed(target, units);
    maybeRevealWreck(system, hooks ? hooks.log : null);
  } else if (kind === 'wreck') {
    target.surveyed = true;
    if (hooks && typeof hooks.onSalvage === 'function') hooks.onSalvage(target);
  } else {
    const units = scanYield(target, randValue);
    target.surveyed = true;
    if (hooks && typeof hooks.onEvent === 'function') hooks.onEvent(target, kind, units);
  }
}

// 中断扫描（船毁、进风暴结算等场合），四个字段一起清零。
export function cancelScan(scan) {
  scan.active = false;
  scan.target = null;
  scan.targetKind = 'planet';
  scan.progress = 0;
  scan.seconds = 0;
}
