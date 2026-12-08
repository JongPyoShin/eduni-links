import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { pokemonDexEntry } from './pokemon_dex.js?v=national-dex-1025';
import { POKEMON_3D_MODEL_IDS } from './pokemon_3d_models.js?v=jungle-roaming-patrol-20261203';
import { portraitMotion } from './pokemon_roaming.js?v=jungle-roaming-patrol-20261203';
import { approach, facingYawFromVector, POKEMON_FACING_OVERRIDES, selectPokemonClips } from './pokemon_motion.js?v=jungle-facing-20261203';
import { pokemonMotionPose, pokemonMotionProfile } from './pokemon_motion_profiles.js?v=jungle-squirtle-20261204';

const heights = { '1': 1.52, '2': 1.78, '3': 1.95, '4': 1.66, '5': 1.87, '6': 2.20, '7': 1.52, '8': 1.78, '9': 2.10 };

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

export function createPokemonPreview(id, scene, actorRoot, anisotropy = 1, locomotion = 'walk', formArt = '') {
  if (!/^\d+$/.test(id || '')) return null;
  const showsForm = /^\d+-\d+\.webp$/.test(formArt);
  const biped = ['4', '5', '6', '7', '8', '9'].includes(id);
  const holder = new THREE.Group();
  const motionRoot = new THREE.Group();
  holder.add(motionRoot);
  const clips = {};
  const joints = [];
  const squirtleJoints = [];
  const appendages = [];
  const rotation = new THREE.Quaternion();
  let model, mixer, active, fallbackSprite, disposed = false, phase = 0, reaction = 0, reactionKind = '', activity = 0;
  let contactReach = .58;
  const state = { id, status: 'loading', renderer: null, locomotion, action: 'idle', yaw: 0 };
  const motionProfile = pokemonMotionProfile(id);
  let settle;
  const ready = new Promise(resolve => { settle = resolve; });
  scene.add(holder);
  function usePortraitFallback() {
    if (disposed || fallbackSprite) return;
    const entry = pokemonDexEntry(id);
    if (!entry) { state.status = 'missing'; settle(false); return; }
    state.status = 'fallback-loading'; state.renderer = showsForm ? 'mega-portrait' : 'portrait';
    const artwork = showsForm ? 'pokemon-forms/' + formArt : 'pokemon-dex/' + entry.portrait;
    const texture = new THREE.TextureLoader().load(new URL('../../assets/' + artwork, import.meta.url).href,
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
    const side = showsForm ? 2 : 1.35;
    fallbackSprite.scale.set(side, side, 1);
    motionRoot.add(fallbackSprite);
  }
  if (showsForm || !POKEMON_3D_MODEL_IDS.has(id)) {
    usePortraitFallback();
  } else new GLTFLoader().load(new URL('../../assets/pokemon/' + id + '.glb', import.meta.url).href, gltf => {
    if (disposed) { release(gltf.scene); settle(false); return; }
    model = gltf.scene;
    mixer = new THREE.AnimationMixer(model);
    for (const [key, clip] of Object.entries(selectPokemonClips(gltf.animations))) {
      if (clip) clips[key] = mixer.clipAction(clip);
    }
    if (clips.idle) { active = clips.idle; active.play(); mixer.update(0); }
    model.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(model, true);
    const size = bounds.getSize(new THREE.Vector3());
    if (!Number.isFinite(size.y) || size.y <= 0) {
      release(model);
      model = null;
      usePortraitFallback();
      return;
    }
    const scale = (heights[id] || 1.7) / Math.max(size.y, size.x / 1.3, size.z / 1.3);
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
      model.rotation.y += facingYawFromVector(direction.x, direction.z);
      model.updateMatrixWorld(true);
    }
    const facing = POKEMON_FACING_OVERRIDES[id];
    if (facing) {
      model.rotation.y += facing.yaw || 0;
      model.rotation.x += facing.pitch || 0;
      model.updateMatrixWorld(true);
      if (facing.pitch) {
        const aligned = new THREE.Box3().setFromObject(model, true);
        const alignedHeight = aligned.max.y - aligned.min.y;
        if (alignedHeight > 0) model.scale.multiplyScalar((heights[id] || 1.7) / alignedHeight);
        model.updateMatrixWorld(true);
        const fitted = new THREE.Box3().setFromObject(model, true);
        model.position.x -= (fitted.min.x + fitted.max.x) / 2;
        model.position.y -= fitted.min.y;
        model.position.z -= (fitted.min.z + fitted.max.z) / 2;
        model.updateMatrixWorld(true);
      }
    }
    if (biped && pelvis) {
      const center = pelvis.getWorldPosition(new THREE.Vector3());
      model.position.x -= center.x;
      model.position.z -= center.z;
      model.updateMatrixWorld(true);
    }
    // Additive appendage accents are only used when no authored walk clip exists.
    // This keeps GLB-authored animation authoritative while giving static rigs life.
    if (!clips.walk) model.traverse(part => {
      if (!part.isBone || !/(wing|flipper|fin|tail)/i.test(part.name)
        || (id === '7' && /tail/i.test(part.name))) return;
      const inverse = part.getWorldQuaternion(new THREE.Quaternion()).invert();
      appendages.push({ part, rest: part.quaternion.clone(), axis: new THREE.Vector3(0, 0, 1).applyQuaternion(inverse), sign: /left|l_/i.test(part.name) ? 1 : -1 });
    });
    // The models without locomotion clips use their original skeletons.
    if (!clips.walk && id === '7') {
      const lowerArm = { LArm: -.50, RArm: .50 };
      for (const name of ['LArm', 'RArm', 'LThigh', 'RThigh', 'LLeg', 'RLeg', 'LFoot', 'RFoot', 'Tail1', 'Tail2', 'Tail3']) {
        const part = parts[name];
        if (!part) continue;
        const inverse = part.getWorldQuaternion(new THREE.Quaternion()).invert();
        const rest = part.quaternion.clone();
        if (lowerArm[name]) {
          const down = new THREE.Vector3(0, 0, 1).applyQuaternion(inverse);
          rest.multiply(rotation.setFromAxisAngle(down, lowerArm[name]));
        }
        const axis = name.startsWith('Tail') ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
        squirtleJoints.push({ part, name, rest, axis: axis.applyQuaternion(inverse) });
      }
    } else if (!clips.walk) {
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
    // Normalize the GLB before applying the patrol's world position or heading.
    contactReach = THREE.MathUtils.clamp(Math.max(size.x, size.z) * model.scale.x * .36, .45, .92);
    motionRoot.add(model);
    state.status = 'ready'; state.renderer = 'model';
    settle(true);
  }, undefined, () => {
    if (!disposed) usePortraitFallback(); else settle(false);
  });

  return {
    state, ready,
    get contactReach() { return contactReach; },
    get visible() { return holder.visible; },
    setVisible(visible) { holder.visible = visible; },
    react(kind = 'observe') { reactionKind = kind; reaction = kind === 'ball' ? 1.7 : kind === 'pet' ? 1.15 : .65; },
    update(dt, walking, reduced) {
      holder.rotation.copy(actorRoot.rotation);
      state.yaw = holder.rotation.y;
      holder.position.copy(actorRoot.position);
      holder.scale.copy(actorRoot.scale);
      if (!model) {
        if (fallbackSprite) {
          phase += reduced ? 0 : dt * (walking ? 9 : 1.8);
          reaction = Math.max(0,reaction-dt);
          const motion = portraitMotion(phase, walking, locomotion === 'fly', reduced);
          state.action = motion.action;
          const responding = !reduced && reaction > 0;
          const beat = responding ? Math.sin((1-reaction/(reactionKind === 'ball' ? 1.7 : reactionKind === 'pet' ? 1.15 : .65))*Math.PI) : 0;
          fallbackSprite.position.y = (showsForm ? 1 : .76) + motion.bob + (reactionKind === 'ball' ? Math.max(0,beat)*.14 : 0);
          fallbackSprite.material.rotation = motion.lean + (reactionKind === 'pet' ? beat*.08 : 0);
          actorRoot.visible = false;
        }
        return;
      }
      reaction = Math.max(0, reaction - dt);
      state.action = reduced ? 'idle' : reaction > 0 ? 'observe' : walking ? (locomotion === 'fly' ? 'fly' : 'walk') : 'idle';
      const next = state.action === 'fly' ? (clips.fly || clips.idle) : clips[state.action] || clips.idle;
      if (reduced) {
        if (active !== clips.idle) {
          mixer.stopAllAction();
          active = clips.idle;
          active?.reset().play();
        }
        mixer.setTime(0);
      } else if (next !== active) {
        if (next) {
          next.reset().play();
          if (active) active.crossFadeTo(next, .12, false);
        } else active?.stop();
        active = next;
      }
      mixer.update(reduced ? 0 : dt);
      activity = reduced ? 0 : approach(activity, walking ? 1 : 0, dt);
      // phase is elapsed seconds; the species profile owns its own cycle frequency.
      if (!reduced) phase += Math.max(0, dt);
      const pose = pokemonMotionPose(motionProfile, phase, activity, reduced);
      const gait = pose.stride;
      const duration = reactionKind === 'ball' ? 1.7 : reactionKind === 'pet' ? 1.15 : .65;
      const response = !reduced && reaction > 0 ? Math.sin((1-reaction/duration)*Math.PI) : 0;
      const nod = reactionKind === 'pet' ? response : reactionKind === 'ball' ? response*.35 : response;
      if (!clips.walk && id === '7') {
        for (const { part, name, rest, axis } of squirtleJoints) {
          const angle = pose.squirtle?.[name] ?? 0;
          part.quaternion.copy(rest).multiply(rotation.setFromAxisAngle(axis, angle));
        }
      } else {
        for (const { part, sign, rest, axis } of joints) {
          const angle = part.name.startsWith('Tail1')
            ? -.22 * gait + .14 * nod
            : sign ? gait * .26 * sign : nod * .22 + (reduced ? 0 : .03 * Math.sin(phase));
          part.quaternion.copy(rest).multiply(rotation.setFromAxisAngle(axis, angle));
        }
      }
      if (!clips.walk && id !== '7') {
        const fin = pose.fin || 0;
        for (const { part, rest, axis, sign } of appendages) {
          part.quaternion.copy(rest).multiply(rotation.setFromAxisAngle(axis, fin * sign));
        }
      }
      // An authored action already contains its own body mechanics.
      motionRoot.position.set(0, 0, 0);
      motionRoot.rotation.set(0, 0, 0);
      if (!reduced && !clips[state.action]) {
        motionRoot.position.set(pose.sway, pose.bob + (reactionKind === 'ball' ? Math.max(0,response)*.16 : 0), 0);
        motionRoot.rotation.set(pose.pitch - .07 * nod, .06 * nod, pose.roll + (reactionKind === 'pet' ? response*.08 : 0));
      }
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
