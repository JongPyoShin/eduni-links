import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as THREE from '../portal_app/jungle_static/explore-20261005/node_modules/three/build/three.module.js';
import { facingYawFromVector, POKEMON_FACING_OVERRIDES } from '../portal_app/jungle_static/explore-20261005/src/explore/pokemon_motion.js';
import { createPokemonPatrol } from '../portal_app/jungle_static/explore-20261005/src/explore/pokemon_roaming.js';
import { createWorld } from '../portal_app/jungle_static/explore-20261005/src/explore/world.js';
import { MAPS } from '../portal_app/jungle_static/explore-20261005/src/explore/region.js';

const TAU = Math.PI * 2;
const closeAngle = (actual, expected, message) => {
  const difference = Math.atan2(Math.sin(actual - expected), Math.cos(actual - expected));
  assert.ok(Math.abs(difference) < 1e-10, `${message}: ${actual} != ${expected}`);
};

function readGlb(id) {
  const path = fileURLToPath(new URL(`../portal_app/jungle_static/explore-20261005/assets/pokemon/${id}.glb`, import.meta.url));
  const bytes = fs.readFileSync(path);
  assert.equal(bytes.toString('ascii', 0, 4), 'glTF', `${id} GLB magic`);
  const jsonLength = bytes.readUInt32LE(12);
  return JSON.parse(bytes.subarray(20, 20 + jsonLength).toString());
}

function boneVector(glb, fromName, toName) {
  const nodes = glb.nodes.map(node => {
    const object = new THREE.Object3D();
    if (node.translation) object.position.fromArray(node.translation);
    if (node.rotation) object.quaternion.fromArray(node.rotation);
    if (node.scale) object.scale.fromArray(node.scale);
    return object;
  });
  glb.nodes.forEach((node, index) => (node.children || []).forEach(child => nodes[index].add(nodes[child])));
  const scene = new THREE.Group();
  glb.scenes[glb.scene || 0].nodes.forEach(index => scene.add(nodes[index]));
  scene.updateMatrixWorld(true);
  const find = name => {
    const index = glb.nodes.findIndex(node => node.name === name);
    assert.notEqual(index, -1, `GLB has ${name} bone`);
    return nodes[index].getWorldPosition(new THREE.Vector3());
  };
  return find(fromName).sub(find(toName));
}

const rotateForward = (forward, yaw) => forward.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);

test('model-frame forward vectors map to +Z from every cardinal and diagonal direction', () => {
  const diagonal = Math.SQRT1_2;
  const cases = [
    { vector: [0, 1], yaw: 0 },
    { vector: [1, 0], yaw: -Math.PI / 2 },
    { vector: [0, -1], yaw: Math.PI },
    { vector: [-1, 0], yaw: Math.PI / 2 },
    { vector: [diagonal, diagonal], yaw: -Math.PI / 4 },
    { vector: [diagonal, -diagonal], yaw: -3 * Math.PI / 4 },
    { vector: [-diagonal, -diagonal], yaw: 3 * Math.PI / 4 },
    { vector: [-diagonal, diagonal], yaw: Math.PI / 4 },
  ];

  for (const { vector: [x, z], yaw } of cases) {
    closeAngle(facingYawFromVector(x, z), yaw, `forward vector (${x}, ${z})`);
    // Three.js Y rotation: positive model-forward must point toward world +Z.
    const rotatedX = Math.cos(yaw) * x + Math.sin(yaw) * z;
    const rotatedZ = -Math.sin(yaw) * x + Math.cos(yaw) * z;
    assert.ok(Math.abs(rotatedX) < 1e-10, `rotated x should be zero for (${x}, ${z})`);
    assert.ok(rotatedZ > 0.9999999999, `rotated z should face +Z for (${x}, ${z})`);
  }
});

test('GLB rig metadata and independently annotated fronts produce a +Z rendered face', () => {
  const machop = readGlb('66');
  const gastly = readGlb('92');
  const feebas = readGlb('349');
  assert.ok(machop.skins?.length, '#66 is the rigged representative');
  assert.equal(gastly.skins?.length || 0, 0, '#92 is a static asset');
  assert.equal(feebas.skins?.length || 0, 0, '#349 is a static asset');
  assert.ok(gastly.meshes?.length && feebas.meshes?.length, 'static samples contain real GLB geometry');

  // Baseline 3-view sheet annotations: #66's visible front is local +Z;
  // #92 and #349 show the rear at the +Z camera, so their faces point local -Z.
  const annotations = {
    '66': { glb: machop, front: new THREE.Vector3(0, 0, 1), bones: ['Head', 'Hips'] },
    '92': { glb: gastly, front: new THREE.Vector3(0, 0, -1) },
    '349': { glb: feebas, front: new THREE.Vector3(0, 0, -1) },
  };
  for (const [id, sample] of Object.entries(annotations)) {
    const correction = POKEMON_FACING_OVERRIDES[id];
    assert.ok(correction, `missing atlas correction for ${id}`);
    let alignmentYaw = 0;
    if (sample.bones) {
      const direction = boneVector(sample.glb, ...sample.bones);
      alignmentYaw = facingYawFromVector(direction.x, direction.z);
      const alignedBones = rotateForward(new THREE.Vector3(direction.x, 0, direction.z).normalize(), alignmentYaw);
      assert.ok(alignedBones.z > 0.99, `#${id} head-to-hip axis aligns toward +Z`);
    }
    const renderedFront = rotateForward(sample.front, alignmentYaw + (correction.yaw || 0));
    assert.ok(renderedFront.z > 0.99, `#${id} annotated model front points to +Z after runtime yaw`);
  }
});

test('rendered forward direction follows actual patrol deltas through turns', () => {
  const world = createWorld(MAPS.camp.region);
  for (const [id, localFace] of [
    ['66', new THREE.Vector3(0, 0, 1)],
    ['92', new THREE.Vector3(0, 0, -1)],
    ['349', new THREE.Vector3(0, 0, -1)],
  ]) {
    const target = { ...MAPS.camp.region.spawn, speciesId: id, locomotion: 'fly' };
    const patrol = createPokemonPatrol(world, target);
    const actorRoot = new THREE.Group();
    const holder = new THREE.Group();
    const model = new THREE.Group();
    const glb = readGlb(id);
    let alignmentYaw = 0;
    if (id === '66') {
      const direction = boneVector(glb, 'Head', 'Hips');
      alignmentYaw = facingYawFromVector(direction.x, direction.z);
    }
    model.rotation.y = alignmentYaw + (POKEMON_FACING_OVERRIDES[id].yaw || 0);
    holder.add(model);
    let previous = patrol.snapshot();
    let moved = 0, turns = 0, smallestDot = 1;
    for (let frame = 0; frame < 900; frame += 1) {
      const state = patrol.update(1 / 45, { x: 999, z: 999 });
      if (state.paused === 'turn') turns += 1;
      actorRoot.position.set(state.x, state.groundY, state.z);
      actorRoot.rotation.y = state.yaw;
      holder.position.copy(actorRoot.position);
      holder.rotation.y = actorRoot.rotation.y;
      holder.updateMatrixWorld(true);
      const dx = state.x - previous.x, dz = state.z - previous.z;
      const distance = Math.hypot(dx, dz);
      if (distance > 1e-4) {
        const worldFront = localFace.clone().transformDirection(model.matrixWorld);
        smallestDot = Math.min(smallestDot, (worldFront.x * dx + worldFront.z * dz) / distance);
        moved += 1;
      }
      previous = state;
    }
    assert.ok(moved > 20, `#${id} exercised actual patrol movement steps`);
    assert.ok(turns > 0, `#${id} exercised turn-before-step frames`);
    assert.ok(smallestDot > 0.99, `#${id} rendered face follows movement delta (min dot ${smallestDot})`);
  }
});

test('facing corrections contain finite angles and do not introduce extra revolutions', () => {
  for (const [id, correction] of Object.entries(POKEMON_FACING_OVERRIDES)) {
    for (const [axis, value] of Object.entries(correction)) {
      assert.ok(Number.isFinite(value), `${id} ${axis} must be finite`);
      assert.ok(Math.abs(value) <= TAU, `${id} ${axis} should be a bounded correction`);
    }
  }
});
