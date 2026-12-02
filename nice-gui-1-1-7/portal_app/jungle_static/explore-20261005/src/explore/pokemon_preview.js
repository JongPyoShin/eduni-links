import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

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

export function createPokemonPreview(id, scene, actorRoot, anisotropy = 1) {
  if (!/^\d+$/.test(id || '')) return null;
  const biped = ['4', '5', '6', '7', '8', '9'].includes(id);
  const holder = new THREE.Group();
  const clips = {};
  const joints = [];
  const rotation = new THREE.Quaternion();
  let model, mixer, active, disposed = false, phase = 0, reaction = 0;
  const state = { id, status: 'loading', action: 'idle', yaw: 0 };
  let settle;
  const ready = new Promise(resolve => { settle = resolve; });
  scene.add(holder);
  new GLTFLoader().load(new URL('../../assets/pokemon/' + id + '.glb', import.meta.url).href, gltf => {
    if (disposed) { release(gltf.scene); return; }
    model = gltf.scene;
    holder.add(model);
    mixer = new THREE.AnimationMixer(model);
    for (const [key, suffix, pattern] of [
      ['idle', 'idle', /defaultwait\d*(?:_loop)?$/i],
      ['walk', 'walk', /walk\d*(?:_loop)?$/i],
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
      holder.remove(model);
      release(model);
      model = null;
      state.status = 'fallback';
      settle(false);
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
    state.status = 'ready';
    settle(true);
  }, undefined, () => {
    if (!disposed) state.status = 'fallback';
    settle(false);
  });

  return {
    state, ready,
    react() { reaction = .65; },
    update(dt, walking, reduced) {
      if (!model) return;
      reaction = Math.max(0, reaction - dt);
      state.action = reduced ? 'idle' : reaction > 0 ? 'observe' : walking ? 'walk' : 'idle';
      const next = clips[state.action] || clips.idle;
      if (next && next !== active) {
        next.reset().play();
        if (active) active.crossFadeTo(next, .12, false);
        active = next;
      }
      mixer.update(reduced ? 0 : dt);
      phase += dt * (walking ? 9 : 2.4);
      const gait = !reduced && walking ? Math.sin(phase) : 0;
      const nod = !reduced && reaction > 0 ? Math.sin(reaction / .65 * Math.PI) : 0;
      for (const { part, sign, rest, axis } of joints) {
        const angle = part.name.startsWith('Tail1')
          ? -.22 * gait + .14 * nod
          : sign ? gait * .26 * sign : nod * .22 + (reduced ? 0 : .03 * Math.sin(phase));
        part.quaternion.copy(rest).multiply(rotation.setFromAxisAngle(axis, angle));
      }
      holder.position.copy(actorRoot.position);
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
    },
  };
}
