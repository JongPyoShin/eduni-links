import { pokemonMotionProfile } from './pokemon_motion_profiles.js?v=jungle-species-motion-20261203';
import { turnToward } from './pokemon_motion.js?v=jungle-facing-20261203';

const DEFAULT_BODY_RADIUS = .16;
const MAX_HOME_OFFSET = .45;
const MAX_PATROL_RADIUS = 1.1;
const FLYING_HEIGHT = .62;

const patrolRhythms = {
  planted: { kind: 'heavy', speed: .44, active: 2.4, rest: .25 },
  'quadruped-trot': { kind: 'trot', speed: 1.02, active: 1.65, rest: .48 },
  'two-foot-hop': { kind: 'bound', speed: 1.18, active: .53, rest: .30 },
  'serpent-undulation': { kind: 'slither', speed: .64, active: 2.8, rest: .20 },
  'fish-flop': { kind: 'bound', speed: .90, active: .57, rest: .35 },
  'flapping-bird': { kind: 'soar', speed: 1.02, active: Infinity, rest: 0 },
  'ghost-float': { kind: 'ghost', speed: .45, active: 2.7, rest: .44 },
  'biped-step': { kind: 'cautious', speed: .74, active: 1.55, rest: .50 },
};
export function speciesPatrolProfile(target = {}) {
  return patrolRhythms[pokemonMotionProfile(target.speciesId).gait]
    ?? { kind: 'steady', speed: target.locomotion === 'fly' ? 1.02 : .68, active: Infinity, rest: 0 };
}

const finite = (value, fallback = 0) => Number.isFinite(value) ? value : fallback;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function segmentIsClear(world, from, to, radius) {
  const distance = Math.hypot(to.x - from.x, to.z - from.z);
  const steps = Math.max(1, Math.ceil(distance / .25));
  for (let step = 0; step <= steps; step += 1) {
    const ratio = step / steps;
    if (!world.canStand(from.x + (to.x - from.x) * ratio, from.z + (to.z - from.z) * ratio, radius)) return false;
  }
  return true;
}

function searchWalkableHome(world, anchor, radius, phase) {
  if (world.canStand(anchor.x, anchor.z, radius)) return { ...anchor };
  for (const distance of [.15, .3, MAX_HOME_OFFSET]) {
    for (let step = 0; step < 16; step += 1) {
      const angle = phase + step * Math.PI / 8;
      const candidate = { x: anchor.x + Math.cos(angle) * distance, z: anchor.z + Math.sin(angle) * distance };
      if (world.canStand(candidate.x, candidate.z, radius)) return candidate;
    }
  }
  return null;
}

function walkRoute(world, home, radius, phase) {
  for (const patrolRadius of [MAX_PATROL_RADIUS, .9, .7, .5, .32]) {
    for (let offset = 0; offset < 16; offset += 1) {
      const start = phase + offset * Math.PI / 8;
      const points = Array.from({ length: 4 }, (_, index) => {
        const angle = start + index * Math.PI / 2;
        return { x: home.x + Math.cos(angle) * patrolRadius, z: home.z + Math.sin(angle) * patrolRadius };
      });
      const route = [home, ...points];
      if (route.every(point => world.canStand(point.x, point.z, radius)) &&
          route.every((point, index) => segmentIsClear(world, point, route[(index + 1) % route.length], radius))) return route;
    }
  }
  return [home];
}

function flightRoute(world, home, phase) {
  const { minX, maxX, minZ, maxZ } = world.region.bounds;
  for (const patrolRadius of [MAX_PATROL_RADIUS, .9, .7, .5, .32]) {
    const points = Array.from({ length: 6 }, (_, index) => {
      const angle = phase + index * Math.PI / 3;
      return { x: home.x + Math.cos(angle) * patrolRadius, z: home.z + Math.sin(angle) * patrolRadius };
    });
    if (points.every(point => point.x > minX + .25 && point.x < maxX - .25 && point.z > minZ + .25 && point.z < maxZ - .25 &&
        world.sampleSurface(point.x, point.z))) return [home, ...points];
  }
  return [home];
}

/** Deterministic short patrol whose ground route stays on walkable map cells. */
export function createPokemonPatrol(world, target, { seed = target?.speciesId || target?.id || '0', bodyRadius = DEFAULT_BODY_RADIUS } = {}) {
  const anchor = { x: finite(target?.x), z: finite(target?.z) };
  const phaseSeed = [...String(seed)].reduce((value, char) => (value * 31 + char.charCodeAt(0)) >>> 0, 7);
  const phase = (phaseSeed % 6283) / 1000;
  const radius = Math.max(0, finite(bodyRadius, DEFAULT_BODY_RADIUS));
  let flying = target?.locomotion === 'fly';
  let home = flying ? anchor : searchWalkableHome(world, anchor, radius, phase);
  if (!home) { flying = true; home = anchor; }
  const route = flying ? flightRoute(world, home, phase) : walkRoute(world, home, radius, phase);
  let position = { ...home };
  let waypoint = route.length > 1 ? 1 : 0;
  let yaw = route.length > 1 ? Math.atan2(route[1].x - home.x, route[1].z - home.z) : phase;
  let walking = false;
  let paused = null;
  const profile = speciesPatrolProfile(target);
  let gaitClock = 0;
  const pauseRadius = clamp(finite(target?.radius, 2.05) - .12, 1.7, 2.25);

  function update(dtSeconds, playerPosition, locked = false) {
    const playerX = finite(playerPosition?.x, NaN), playerZ = finite(playerPosition?.z, NaN);
    const nearPlayer = Number.isFinite(playerX) && Number.isFinite(playerZ) &&
      Math.hypot(playerX - position.x, playerZ - position.z) <= pauseRadius;
    if (locked || nearPlayer || route.length < 2) {
      walking = false;
      paused = locked ? 'throw' : nearPlayer ? 'player' : 'route-unavailable';
      if (nearPlayer && !locked) yaw = turnToward(yaw,
        Math.atan2(playerX - position.x, playerZ - position.z), clamp(finite(dtSeconds), 0, .08));
      return snapshot();
    }

    paused = null;
    gaitClock += clamp(finite(dtSeconds), 0, .08);
    const gaitCycle = profile.active + profile.rest;
    const gaitActive = profile.active >= 99 || (gaitClock % gaitCycle) < profile.active;
    if (!gaitActive) {
      walking = false;
      paused = 'gait';
      return snapshot();
    }
    const goal = route[waypoint];
    const dx = goal.x - position.x, dz = goal.z - position.z;
    const distance = Math.hypot(dx, dz);
    if (distance < .035) {
      waypoint = (waypoint + 1) % route.length;
      walking = false;
    } else {
      const heading = Math.atan2(dx, dz);
      const turned = turnToward(yaw, heading, clamp(finite(dtSeconds), 0, .08));
      const remaining = Math.atan2(Math.sin(heading - turned), Math.cos(heading - turned));
      yaw = turned;
      if (Math.abs(remaining) > .18) {
        walking = false;
        paused = 'turn';
        return snapshot();
      }
      const speed = profile.speed;
      const step = Math.min(distance, speed * clamp(finite(dtSeconds), 0, .08));
      const delta = { x: dx / distance * step, z: dz / distance * step };
      const previous = position;
      if (flying) {
        const bounds = world.region.bounds;
        const next = { x: clamp(position.x + delta.x, bounds.minX + .25, bounds.maxX - .25),
          z: clamp(position.z + delta.z, bounds.minZ + .25, bounds.maxZ - .25) };
        if (world.sampleSurface(next.x, next.z)) { position = next; walking = Math.hypot(next.x - previous.x, next.z - previous.z) > 1e-4; }
        else { waypoint = (waypoint + 1) % route.length; walking = false; }
      } else {
        const result = world.resolveMove(position, delta, radius);
        const moved = result.movedDistance || 0;
        position = { ...result.position };
        walking = moved > 1e-4;
        if (!walking) waypoint = (waypoint + 1) % route.length;
      }
      if (walking) {
        yaw = Math.atan2(position.x - previous.x, position.z - previous.z);
        // Ghosts drift with a gentle lateral sway; soaring species arc their
        // heading continuously while still following the validated route.
        if (profile.kind === 'ghost') yaw += .12 * Math.sin(gaitClock * 2.2);
        if (profile.kind === 'soar') yaw += .16 * Math.sin(gaitClock * .85);
      }
    }
    return snapshot();
  }

  function snapshot() {
    const surface = world.sampleSurface(position.x, position.z);
    return { x: position.x, z: position.z, groundY: surface?.height || 0, yaw, walking, flying,
      flightHeight: flying ? FLYING_HEIGHT : 0, paused, distanceFromAnchor: Math.hypot(position.x - anchor.x, position.z - anchor.z) };
  }

  return { update, snapshot, route: route.map(point => ({ ...point })), anchor: { ...anchor }, home: { ...home }, pauseRadius };
}

export function captureRadius(target) {
  return target.radius * 7.5;
}

export function livePokemonTarget(target, wildPokemon) {
  const actor = wildPokemon?.find(item => item.target.id === target.id);
  if (!actor?.position) return target;
  return { ...target, x: actor.position.x, z: actor.position.z };
}

export function portraitMotion(phase, walking, flying, reducedMotion = false) {
  if (reducedMotion) return { action: 'idle', bob: 0, lean: 0 };
  if (walking) return { action: flying ? 'fly' : 'walk',
    bob: flying ? .075 * Math.sin(phase * .9) : .105 * Math.abs(Math.sin(phase)),
    lean: flying ? .065 * Math.sin(phase * .7) : .18 * Math.sin(phase) };
  return { action: 'idle', bob: flying ? .055 * Math.sin(phase * .6) : .018 * Math.sin(phase * .5), lean: 0 };
}
