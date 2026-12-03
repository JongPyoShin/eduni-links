export function turnToward(current, target, dt, speed = 4.2) {
  const difference = Math.atan2(Math.sin(target - current), Math.cos(target - current));
  const step = Math.max(0, Math.min(Math.abs(difference), Math.max(0, dt) * speed));
  return current + Math.sign(difference) * step;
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
