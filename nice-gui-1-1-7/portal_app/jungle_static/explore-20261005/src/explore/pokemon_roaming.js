const DEFAULT_BODY_RADIUS = .16;
const MAX_HOME_OFFSET = .45;
const MAX_PATROL_RADIUS = 1.1;
const FLYING_HEIGHT = .62;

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
  let yaw = phase;
  let walking = false;
  let paused = null;
  const pauseRadius = clamp(finite(target?.radius, 2.05) - .12, 1.7, 2.25);

  function update(dtSeconds, playerPosition, locked = false) {
    const playerX = finite(playerPosition?.x, NaN), playerZ = finite(playerPosition?.z, NaN);
    const nearPlayer = Number.isFinite(playerX) && Number.isFinite(playerZ) &&
      Math.hypot(playerX - position.x, playerZ - position.z) <= pauseRadius;
    if (locked || nearPlayer || route.length < 2) {
      walking = false;
      paused = locked ? 'throw' : nearPlayer ? 'player' : 'route-unavailable';
      if (nearPlayer) yaw = Math.atan2(playerX - position.x, playerZ - position.z);
      return snapshot();
    }

    paused = null;
    const goal = route[waypoint];
    const dx = goal.x - position.x, dz = goal.z - position.z;
    const distance = Math.hypot(dx, dz);
    if (distance < .035) {
      position = { ...goal };
      waypoint = (waypoint + 1) % route.length;
      walking = false;
    } else {
      const speed = flying ? 1.02 : .68;
      const step = Math.min(distance, speed * clamp(finite(dtSeconds), 0, .08));
      const delta = { x: dx / distance * step, z: dz / distance * step };
      if (flying) {
        const bounds = world.region.bounds;
        const next = { x: clamp(position.x + delta.x, bounds.minX + .25, bounds.maxX - .25),
          z: clamp(position.z + delta.z, bounds.minZ + .25, bounds.maxZ - .25) };
        if (world.sampleSurface(next.x, next.z)) { position = next; walking = step > 1e-4; }
        else { waypoint = (waypoint + 1) % route.length; walking = false; }
      } else {
        const result = world.resolveMove(position, delta, radius);
        const moved = result.movedDistance || 0;
        position = { ...result.position };
        walking = moved > 1e-4;
        if (!walking) waypoint = (waypoint + 1) % route.length;
      }
      if (walking) yaw = Math.atan2(delta.x, delta.z);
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
