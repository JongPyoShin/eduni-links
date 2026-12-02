import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const heights = { '1': 1.52, '2': 1.78, '3': 1.95 };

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
  if (!Object.hasOwn(heights, id)) return null;
  const holder = new THREE.Group();
  const clips = {};
  const joints = [];
  const rotation = new THREE.Quaternion();
  let model, mixer, active, disposed = false, phase = 0, reaction = 0;
  const state = { id, status: 'loading', action: 'idle', yaw: 0 };
  scene.add(holder);
  new GLTFLoader().load(new URL('../../assets/pokemon/' + id + '.glb', import.meta.url).href, gltf => {
    if (disposed) { release(gltf.scene); return; }
    model = gltf.scene;
    holder.add(model);
    mixer = new THREE.AnimationMixer(model);
    for (const [key, suffix] of Object.entries({ idle: 'idle', walk: 'walk', observe: 'fight_b' })) {
      const clip = gltf.animations.find(animation => animation.name.endsWith(suffix));
      if (clip) clips[key] = mixer.clipAction(clip);
    }
    if (clips.idle) { active = clips.idle; active.play(); mixer.update(0); }
    model.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(model, true);
    const scale = heights[id] / (bounds.max.y - bounds.min.y);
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
    const head = parts.Head, hips = parts.Hips;
    if (head && hips) {
      const direction = head.getWorldPosition(new THREE.Vector3()).sub(hips.getWorldPosition(new THREE.Vector3()));
      model.rotation.y -= Math.atan2(direction.x, direction.z);
      model.updateMatrixWorld(true);
    }
    // The two larger forms have a rig but no locomotion clips.
    if (!clips.walk) {
      for (const [name, sign] of Object.entries({ LArm: 1, RArm: -1, LThigh: -1, RThigh: 1, Head: 0 })) {
        const part = parts[name];
        if (!part) continue;
        const inverse = part.getWorldQuaternion(new THREE.Quaternion()).invert();
        joints.push({ part, sign, rest: part.quaternion.clone(), axis: new THREE.Vector3(1,0,0).applyQuaternion(inverse) });
      }
    }
    state.status = 'ready';
  }, undefined, () => { if (!disposed) state.status = 'fallback'; });

  return {
    state,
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
        const angle = sign ? gait * .26 * sign : nod * .22 + (reduced ? 0 : .03 * Math.sin(phase));
        part.quaternion.copy(rest).multiply(rotation.setFromAxisAngle(axis, angle));
      }
      holder.position.copy(actorRoot.position);
      if (joints.length) holder.position.y += .045 * Math.abs(gait);
      holder.rotation.y = state.yaw = actorRoot.rotation.y;
      actorRoot.visible = false;
    },
    dispose() {
      disposed = true;
      scene.remove(holder);
      mixer?.stopAllAction();
      if (model) { mixer.uncacheRoot(model); release(model); }
    },
  };
}
