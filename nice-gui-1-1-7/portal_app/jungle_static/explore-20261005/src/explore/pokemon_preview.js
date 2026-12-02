import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { pokemonDexEntry } from './pokemon_dex.js?v=national-dex-1025';
import { POKEMON_3D_MODEL_IDS } from './pokemon_3d_models.js?v=jungle-roaming-patrol-20261203';
import { portraitMotion } from './pokemon_roaming.js?v=jungle-roaming-patrol-20261203';

const heights = { '1': 1.52, '2': 1.78, '3': 1.95, '4': 1.66, '5': 1.87, '6': 2.20, '7': 1.52, '8': 1.78, '9': 2.10 };
const hovering = new Set(['92', '93', '129', '130', '149', '333', '334', '349', '350', '468']);

function release(model) {
  const resources = new Set();
  model.traverse(part => {
    if (part.geometry) resources.add(part.geometry);
    if (part.skeleton) resources.add(part.skeleton);
    for (const material of [].concat(part.material || [])) {
      resources.add(material);
      for (const value of Object.values(material)) if (value?.isTexture) resources.add(value);
    }
  });
  for (const resource of resources) resource.dispose();
}

export function createPokemonPreview(id, scene, actorRoot, anisotropy = 1, locomotion = 'walk') {
  if (!/^\d+$/.test(id || '')) return null;
  const biped = ['4', '5', '6', '7', '8', '9'].includes(id);
  const holder = new THREE.Group();
  const motionRoot = new THREE.Group();
  holder.add(motionRoot);
  const clips = {};
  const joints = [];
  const rotation = new THREE.Quaternion();
  let model, mixer, active, fallbackSprite, disposed = false, phase = 0, reaction = 0, motionKind = 'upright';
  const state = { id, status: 'loading', renderer: null, locomotion, action: 'idle', yaw: 0 };
  let settle;
  const ready = new Promise(resolve => { settle = resolve; });
  scene.add(holder);
  function usePortraitFallback() {
    if (disposed || fallbackSprite) return;
    const entry = pokemonDexEntry(id);
    if (!entry) { state.status = 'missing'; settle(false); return; }
    state.status = 'fallback-loading'; state.renderer = 'portrait';
    const texture = new THREE.TextureLoader().load(new URL('../../assets/pokemon-dex/' + entry.portrait, import.meta.url).href,
      loaded => {
        if (disposed) { loaded.dispose(); return; }
        loaded.colorSpace = THREE.SRGBColorSpace; loaded.needsUpdate = true;
        fallbackSprite.visible = true;
        state.status = 'ready'; settle(true);
      },
      undefined,
      () => { if (fallbackSprite) fallbackSprite.visible = false; state.status = 'missing'; settle(false); });
    const material = new THREE.SpriteMaterial({ map: texture, transparent: true, alphaTest: .04, depthWrite: false });
    fallbackSprite = new THREE.Sprite(material);
    fallbackSprite.name = `pokemon-portrait-fallback-${id}`;
    fallbackSprite.visible = false;
    fallbackSprite.position.y = .76;
    fallbackSprite.scale.set(1.35, 1.35, 1);
    motionRoot.add(fallbackSprite);
  }
  if (!POKEMON_3D_MODEL_IDS.has(id)) {
    usePortraitFallback();
  } else new GLTFLoader().load(new URL('../../assets/pokemon/' + id + '.glb', import.meta.url).href, gltf => {
    if (disposed) { release(gltf.scene); settle(false); return; }
    model = gltf.scene;
    motionRoot.add(model);
    mixer = new THREE.AnimationMixer(model);
    for (const [key, suffix, pattern] of [
      ['idle', 'idle', /defaultwait\d*(?:_loop)?$/i],
      ['walk', 'walk', /walk\d*(?:_loop)?$/i],
      ['fly', 'fly', /(?:fly|wing).*?(?:_loop)?$/i],
      ['observe', 'fight_b', /battlewait\d*(?:_loop)?$/i],
    ]) {
      const clip = gltf.animations.find(animation => animation.name.endsWith(suffix))
        || gltf.animations.find(animation => pattern.test(animation.name));
      if (clip) clips[key] = mixer.clipAction(clip);
    }
    if (clips.idle) { active = clips.idle; active.play(); mixer.update(0); }
    model.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(model, true);
    const size = bounds.getSize(new THREE.Vector3());
    if (!Number.isFinite(size.y) || size.y <= 0) {
      motionRoot.remove(model);
      release(model);
      model = null;
      usePortraitFallback();
      return;
    }
    const scale = (heights[id] || 1.7) / Math.max(size.y, size.x / 1.3, size.z / 1.3);
    motionKind = locomotion === 'fly' || hovering.has(id) ? 'hover' : size.y < Math.max(size.x, size.z) * .8 ? 'low' : 'upright';
    model.scale.multiplyScalar(scale);
    model.position.y -= bounds.min.y * scale;
    model.updateMatrixWorld(true);
    const parts = {};
    model.traverse(part => {
      if (part.isMesh) {
        part.castShadow = true;
        for (const material of [].concat(part.material || [])) {
          if (material.map && anisotropy > 1) material.map.anisotropy = anisotropy;
        }
      }
      if (part.isBone) parts[part.name.replace(/_\d+$/, '')] = part;
    });
    const head = parts.Head;
    const pelvis = parts.Hips || parts.Waist;
    const rear = biped ? parts.Tail1 : pelvis;
    if (head && rear) {
      const direction = head.getWorldPosition(new THREE.Vector3()).sub(rear.getWorldPosition(new THREE.Vector3()));
      model.rotation.y -= Math.atan2(direction.x, direction.z);
      model.updateMatrixWorld(true);
    }
    if (biped && pelvis) {
      const center = pelvis.getWorldPosition(new THREE.Vector3());
      model.position.x -= center.x;
      model.position.z -= center.z;
      model.updateMatrixWorld(true);
    }
    // The models without locomotion clips use their original skeletons.
    if (!clips.walk) {
      for (const [name, sign] of Object.entries({ LArm: 1, RArm: -1, LThigh: -1, RThigh: 1, Head: 0 })) {
        const part = parts[name];
        if (!part) continue;
        const inverse = part.getWorldQuaternion(new THREE.Quaternion()).invert();
        joints.push({ part, sign, rest: part.quaternion.clone(), axis: new THREE.Vector3(1, 0, 0).applyQuaternion(inverse) });
      }
      if (biped && parts.Tail1) {
        const part = parts.Tail1;
        const inverse = part.getWorldQuaternion(new THREE.Quaternion()).invert();
        joints.push({ part, rest: part.quaternion.clone(), axis: new THREE.Vector3(0, 1, 0).applyQuaternion(inverse) });
      }
    }
    state.status = 'ready'; state.renderer = 'model';
    settle(true);
  }, undefined, () => {
    if (!disposed) usePortraitFallback(); else settle(false);
  });

  return {
    state, ready,
    react() { reaction = .65; },
    update(dt, walking, reduced) {
      if (!model) {
        if (fallbackSprite) {
          phase += reduced ? 0 : dt * (walking ? 9 : 1.8);
          const motion = portraitMotion(phase, walking, locomotion === 'fly', reduced);
          state.action = motion.action;
          fallbackSprite.position.y = .76 + motion.bob;
          fallbackSprite.material.rotation = motion.lean;
          holder.position.copy(actorRoot.position);
          holder.rotation.y = state.yaw = actorRoot.rotation.y;
          actorRoot.visible = false;
        }
        return;
      }
      reaction = Math.max(0, reaction - dt);
      state.action = reduced ? 'idle' : reaction > 0 ? 'observe' : walking ? (locomotion === 'fly' ? 'fly' : 'walk') : 'idle';
      const next = state.action === 'fly' ? (clips.fly || clips.idle) : clips[state.action] || clips.idle;
      if (next !== active) {
        if (next) {
          next.reset().play();
          if (active) active.crossFadeTo(next, .12, false);
        } else active?.stop();
        active = next;
      }
      mixer.update(reduced ? 0 : dt);
      if (!reduced) phase += dt * (walking ? 9 : 2.4);
      const gait = !reduced && walking ? Math.sin(phase) : 0;
      const nod = !reduced && reaction > 0 ? Math.sin(reaction / .65 * Math.PI) : 0;
      for (const { part, sign, rest, axis } of joints) {
        const angle = part.name.startsWith('Tail1')
          ? -.22 * gait + .14 * nod
          : sign ? gait * .26 * sign : nod * .22 + (reduced ? 0 : .03 * Math.sin(phase));
        part.quaternion.copy(rest).multiply(rotation.setFromAxisAngle(axis, angle));
      }
      // Whole-body motion covers models without usable clips or named joints.
      motionRoot.position.y = 0;
      motionRoot.rotation.set(0, 0, 0);
      if (!reduced && state.action === 'fly' && !clips.fly) {
        motionRoot.position.y = .09 * Math.sin(phase * .9);
        motionRoot.rotation.z = .045 * Math.sin(phase * .72);
        motionRoot.rotation.x = .04 * Math.cos(phase * .65);
      } else if (!reduced && !clips[state.action]) {
        if (state.action === 'walk') {
          const bounce = motionKind === 'hover' ? .035 * Math.sin(phase * .5)
            : (motionKind === 'low' ? .022 : .045) * Math.abs(gait) * (joints.length ? .5 : 1);
          motionRoot.position.y = bounce;
          motionRoot.rotation.z = (motionKind === 'low' ? .018 : .035) * gait;
          motionRoot.rotation.x = (motionKind === 'hover' ? .018 : .025) * Math.cos(phase);
        } else if (state.action === 'observe') {
          motionRoot.position.y = (motionKind === 'hover' ? .04 : .022) * nod;
          motionRoot.rotation.x = -.07 * nod;
          motionRoot.rotation.y = .06 * nod;
        } else {
          motionRoot.position.y = (motionKind === 'hover' ? .035 : motionKind === 'low' ? .008 : .015) * Math.sin(phase * .5);
          motionRoot.rotation.z = (motionKind === 'low' ? .008 : .018) * Math.sin(phase * .32);
        }
      }
      holder.position.copy(actorRoot.position);
      holder.scale.copy(actorRoot.scale);
      if (joints.length) holder.position.y += .045 * Math.abs(gait);
      holder.rotation.y = state.yaw = actorRoot.rotation.y;
      actorRoot.visible = false;
    },
    dispose() {
      disposed = true;
      settle(false);
      scene.remove(holder);
      mixer?.stopAllAction();
      if (model) { mixer.uncacheRoot(model); release(model); }
      if (fallbackSprite) release(fallbackSprite);
    },
  };
}
