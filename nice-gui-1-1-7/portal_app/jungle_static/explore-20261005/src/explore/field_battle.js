import * as THREE from 'three';
import { createPokemonPreview } from './pokemon_preview.js?v=mega-evolution-1';
import { pokemonDexEntry } from './pokemon_dex.js?v=dex-wooper-1';
import { battlePartnerEntry } from './pokemon_battle.js?v=mega-evolution-1';

const smooth = value => THREE.MathUtils.smoothstep(value, 0, 1);
const opponents = { partner: 'wild', wild: 'partner' };
const distanceOnGround = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

function findBattlePositions(world, origin, target, yaw) {
  const direction = distanceOnGround(target, origin) > .35
    ? Math.atan2(target.x - origin.x, target.z - origin.z) : yaw;
  let fallback, clearGround = origin;
  for (const length of [1, .75, .55]) {
    for (const turn of [0, 1, -1, 2, -2, 3, -3, 4]) {
      const angle = direction + turn * Math.PI / 4;
      const forward = new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle));
      const right = new THREE.Vector3(-forward.z, 0, forward.x);
      const partner = origin.clone().addScaledVector(forward, 2.7 * length).addScaledVector(right, 1.17 * length);
      const wild = origin.clone().addScaledVector(forward, 6.3 * length).addScaledVector(right, 2.7 * length);
      if (length === .55) {
        const endpoint = world.resolveMove(origin, { x: forward.x * 4.1, z: forward.z * 4.1 }, .28).position;
        if (distanceOnGround(origin, endpoint) > distanceOnGround(origin, clearGround)) clearGround = endpoint;
      }
      if (!world.canStand(partner.x, partner.z, .32) || !world.canStand(wild.x, wild.z, .32)) continue;
      const movement = world.resolveMove(partner, { x: wild.x - partner.x, z: wild.z - partner.z }, .32);
      const clearLane = distanceOnGround(movement.position, wild) < .1;
      const frame = { origin, forward, length, partner, wild, clearLane };
      if (clearLane) return frame;
      // On broken ground a ranged effect can still connect the two positions.
      fallback ??= frame;
    }
  }
  if (fallback) return fallback;
  // Use the longest reachable approach on narrow ledges and keep attacks in place.
  const wild = new THREE.Vector3(clearGround.x, origin.y, clearGround.z);
  if (distanceOnGround(wild, origin) < 1.6) wild.set(target.x, origin.y, target.z);
  const forward = wild.clone().sub(origin).normalize();
  if (!forward.lengthSq()) forward.set(Math.sin(direction), 0, Math.cos(direction));
  const step = world.resolveMove(origin, { x: forward.x * 1.7, z: forward.z * 1.7 }, .28).position;
  const partner = new THREE.Vector3(step.x, origin.y, step.z);
  return { origin, forward, length: .55, partner, wild, clearLane: false };
}

export function createFieldBattle(scene, world, actor, scenery) {
  let stage = null;
  const projected = new THREE.Vector3();
  const ground = position => world.sampleSurface(position.x, position.z)?.height ?? stage.frame.origin.y;

  function clear() {
    if (!stage) return;
    for (const { preview } of Object.values(stage.fighters)) preview.dispose();
    if (scenery) scenery.visible = stage.signWasVisible;
    stage = null;
  }

  function sync(active, liveTarget, position, groundY) {
    const key = active.target.id + ':' + active.battle.partnerId + ':' + (active.battle.megaFormId ?? '');
    if (stage?.key === key) return;
    clear();
    const origin = new THREE.Vector3(position.x, groundY, position.z);
    const frame = findBattlePositions(world, origin, liveTarget, actor.root.rotation.y);
    stage = { key, frame, targetId: active.target.id, signWasVisible: scenery?.visible, fighters: {} };
    if (scenery) scenery.visible = false;
    for (const [side, id] of [['partner', active.battle.partnerId], ['wild', active.target.speciesId]]) {
      const root = new THREE.Group();
      const home = frame[side];
      home.y = ground(home);
      const entry = side === 'partner' ? battlePartnerEntry(active.battle) : pokemonDexEntry(id);
      const locomotion = entry?.types.includes('비행') ? 'fly' : 'walk';
      const preview = createPokemonPreview(String(id), scene, root, 1, locomotion, entry?.mega?.art);
      root.position.copy(home);
      root.scale.setScalar(THREE.MathUtils.lerp(.88, 1.12, (frame.length - .55) / .45));
      stage.fighters[side] = { root, home, preview, locomotion, pose: 'idle', poseAt: 0, strike: null };
    }
    actor.faceDirection(frame.forward.x, frame.forward.z);
    update(0, false);
  }

  function pose(side, mode) {
    const fighter = stage?.fighters[side];
    if (!fighter || fighter.pose === mode) return;
    fighter.pose = mode;
    fighter.poseAt = performance.now();
    if (mode === 'idle' || mode === 'down') fighter.strike = null;
  }

  function strike(side, profile, timing, reduced) {
    const fighter = stage?.fighters[side];
    if (!fighter) return;
    const other = stage.fighters[opponents[side]];
    const distance = distanceOnGround(fighter.home, other.home);
    const bodyGap = fighter.preview.contactReach * fighter.root.scale.z +
      other.preview.contactReach * other.root.scale.z + .17;
    const maxTravel = stage.frame.clearLane && distance > bodyGap ? (distance - bodyGap) / distance : 0;
    const travel = Math.min(maxTravel, reduced ? .26 : profile.style === 'dash' ? .83 : .59);
    fighter.strike = { start: performance.now(), timing, travel };
  }

  function update(dt, reduced) {
    if (!stage) return;
    const now = performance.now();
    for (const [side, fighter] of Object.entries(stage.fighters)) {
      const { root, home, preview, locomotion, strike: motion } = fighter;
      const other = stage.fighters[opponents[side]].home;
      root.position.copy(home);
      const angle = Math.atan2(other.x - home.x, other.z - home.z);
      root.rotation.set(0, angle, 0);
      let walking = false, lift = 0;
      if (motion) {
        const time = now - motion.start;
        const { wind, fly, settle } = motion.timing;
        const contact = wind + fly;
        if (time < contact + settle) {
          const pass = time < wind ? 0 : time < contact
            ? smooth((time - wind) / fly) : 1 - smooth((time - contact) / settle);
          root.position.lerp(other, pass * motion.travel);
          root.rotation.x = reduced ? 0 : -.19 * pass;
          walking = motion.travel > 0 && time >= wind && time < contact + settle * .8;
          lift = reduced ? 0 : Math.sin(Math.PI * pass) * .15;
        } else fighter.strike = null;
      }
      if (fighter.pose === 'hit' && !reduced) {
        const recoil = Math.max(0, 1 - (now - fighter.poseAt) / 280);
        root.position.lerp(other, -.09 * recoil);
        root.rotation.z = .22 * recoil;
      } else if (fighter.pose === 'guard') root.rotation.x = .22;
      if (fighter.pose === 'down') root.rotation.z = .78;
      root.position.y = ground(root.position) + lift + (locomotion === 'fly' && fighter.pose !== 'down' ? .32 : 0);
      preview.update(dt, walking, reduced);
    }
  }

  function screenPoint(position, camera, height) {
    projected.copy(position);
    projected.y += height;
    projected.project(camera);
    return { x: (projected.x + 1) / 2, y: (1 - projected.y) / 2 };
  }

  return {
    sync, clear, pose, strike, update,
    get frame() { return stage?.frame || null; },
    get targetId() { return stage?.targetId; },
    get wildRoot() { return stage?.fighters.wild.root; },
    loading() {
      return !!stage && Object.values(stage.fighters).some(({ preview }) => ['loading', 'fallback-loading'].includes(preview.state.status));
    },
    anchor(side, camera) {
      const fighter = stage?.fighters[side];
      if (!fighter) return null;
      return screenPoint(fighter.root.position, camera, .63);
    },
    snapshot(camera) {
      if (!stage) return null;
      return { camera: camera.type, cameraPosition: camera.position.toArray(),
        explorerScreen: screenPoint(actor.root.position, camera, .94),
        fighters: Object.fromEntries(Object.entries(stage.fighters).map(([side, fighter]) => [
          side, { position: fighter.root.position.toArray(), pose: fighter.pose, model: fighter.preview.state.renderer,
            reach: fighter.preview.contactReach * fighter.root.scale.z,
            screen: this.anchor(side, camera) },
        ])) };
    },
  };
}
