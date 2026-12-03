export function turnToward(current, target, dt, speed = 4.2) {
  const difference = Math.atan2(Math.sin(target - current), Math.cos(target - current));
  const step = Math.max(0, Math.min(Math.abs(difference), Math.max(0, dt) * speed));
  return current + Math.sign(difference) * step;
}

// Corrections are measured against the three-view GLB atlas (camera at +Z, +X, -Z).
// They are added after the skeletal head/rear alignment, where that alignment exists.
export const POKEMON_FACING_OVERRIDES = Object.freeze({
  '25': { pitch: -Math.PI / 2 },
  '63': { yaw: Math.PI },
  '66': { yaw: Math.PI },
  '92': { yaw: Math.PI },
  '94': { yaw: -Math.PI / 2 },
  '136': { yaw: -Math.PI / 4 },
  '159': { yaw: Math.PI },
  '181': { yaw: -Math.PI / 2 },
  '259': { yaw: Math.PI },
  '280': { yaw: Math.PI / 2 },
  '281': { yaw: -Math.PI / 2 },
  '349': { yaw: Math.PI },
});

export function facingYawFromVector(x, z) {
  return -Math.atan2(x, z);
}

export function approach(current, target, dt, speed = 9) {
  return current + (target - current) * (1 - Math.exp(-Math.max(0, dt) * speed));
}

export function selectPokemonClips(animations) {
  const find = (suffix, pattern) => animations.find(clip => clip.name.endsWith(suffix))
    || animations.find(clip => pattern.test(clip.name));
  return {
    idle: find('idle', /(?:defaultwait\d*(?:_loop)?|bd_wait\d*)$/i),
    walk: find('walk', /(?:walk\d*(?:_loop)?|bd_walk)$/i),
    fly: find('fly', /(?:fly|wing).*?(?:_loop)?$/i),
    observe: find('fight_b', /battlewait\d*(?:_loop)?$/i),
  };
}

export { pokemonMotionProfile, pokemonMotionPose } from './pokemon_motion_profiles.js';
