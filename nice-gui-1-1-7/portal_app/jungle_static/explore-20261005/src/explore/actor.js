import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export function createActor() {
  const root = new THREE.Group();
  const fallback = new THREE.Group(); fallback.name = 'procedural-fallback'; root.add(fallback);
  fallback.scale.setScalar(1.12);
  const materials = new Map();
  const material = color => {
    if (!materials.has(color)) materials.set(color, new THREE.MeshStandardMaterial({ color, roughness: .82 }));
    return materials.get(color);
  };
  const sphere = new THREE.SphereGeometry(1, 24, 16);
  const part = (parent, color, scale, position, name = '') => {
    const mesh = new THREE.Mesh(sphere, material(color));
    mesh.name = name; mesh.scale.set(...scale); mesh.position.set(...position); mesh.castShadow = true;
    parent.add(mesh); return mesh;
  };
  const block = (parent, color, scale, position, angle, name) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), material(color));
    mesh.name = name; mesh.scale.set(...scale); mesh.position.set(...position);
    mesh.rotation.z = angle; mesh.castShadow = true; parent.add(mesh); return mesh;
  };
  const skin = 0xf6c695, shirt = 0xf2c35f, hair = 0x402c27;
  const body = new THREE.Group(); body.name = 'human-body'; fallback.add(body);
  part(body, shirt, [.37, .37, .29], [0, .72, 0], 'round-scout-shirt');
  part(body, 0x80573b, [.30, .15, .24], [0, .42, 0], 'shorts');
  part(body, 0xee8740, [.22, .065, .17], [0, 1.01, .12], 'scarf');
  part(body, 0xf7a74a, [.075, .07, .065], [0, .98, .28], 'scarf-knot');
  part(body, 0x8a6341, [.31, .39, .25], [0, .76, -.32], 'round-backpack');
  part(body, 0xb98c5b, [.27, .12, .22], [0, 1.05, -.34], 'backpack-flap');
  for (const sign of [-1, 1]) part(body, 0x9b734e, [.055, .32, .055], [sign * .23, .76, -.15], 'backpack-strap');
  block(body, 0x966c43, [.105, .55, .045], [0, .74, .29], -.48, 'badge-sash');
  for (const [x, y, color] of [[-.13, .94, 0x5b9b72], [-.04, .77, 0xf2d263], [.05, .60, 0x639fc0]]) {
    part(body, 0xffe2a6, [.053, .053, .023], [x, y, .326], 'badge-rim');
    part(body, color, [.039, .039, .024], [x, y, .347], 'scout-badge');
  }
  const flagpole = new THREE.Mesh(new THREE.CylinderGeometry(.013, .013, .58, 6), material(0x715741));
  flagpole.name = 'flagpole'; flagpole.position.set(-.36, 1.28, -.35); body.add(flagpole);
  const flagShape = new THREE.Shape();
  flagShape.moveTo(0, 0); flagShape.lineTo(.25, .08); flagShape.lineTo(0, .16);
  const flag = new THREE.Mesh(new THREE.ShapeGeometry(flagShape),
    new THREE.MeshStandardMaterial({ color: 0xf37d37, roughness: 1, side: THREE.DoubleSide }));
  flag.name = 'scout-flag'; flag.position.set(-.36, 1.43, -.35); body.add(flag);

  // The raised face stays readable from the game's high, diagonal camera.
  const head = new THREE.Group(); head.name = 'upturned-face'; head.position.set(0, 1.22, .045);
  head.rotation.x = -.65; head.scale.setScalar(1.18); body.add(head);
  part(head, skin, [.34, .335, .30], [0, 0, 0], 'round-face');
  for (const sign of [-1, 1]) {
    part(head, skin, [.075, .10, .065], [sign * .32, -.01, 0], 'ear');
    part(head, 0xf5a69a, [.095, .063, .035], [sign * .235, -.09, .224], 'soft-cheek');
  }
  const eyes = [];
  for (const sign of [-1, 1]) {
    const eye = new THREE.Group(); eye.position.set(sign * .125, .065, .272); head.add(eye); eyes.push(eye);
    part(eye, 0xfffcf4, [.092, .125, .045], [0, 0, .018], 'eye-white');
    part(eye, 0x3b2a26, [.051, .077, .028], [sign * -.008, -.006, .062], 'eye-pupil');
    part(eye, 0xffffff, [.021, .026, .012], [-.014, .032, .085], 'eye-highlight');
    const brow = part(head, hair, [.09, .019, .025], [sign * .125, .205, .247], 'brow');
    brow.rotation.z = sign * .12;
  }
  part(head, 0xe9aa7f, [.06, .055, .058], [0, -.07, .292], 'button-nose');
  const smile = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-.13, -.15, .265), new THREE.Vector3(-.07, -.19, .284),
    new THREE.Vector3(0, -.205, .291), new THREE.Vector3(.07, -.19, .284),
    new THREE.Vector3(.13, -.15, .265),
  ]);
  const mouth = new THREE.Mesh(new THREE.TubeGeometry(smile, 16, .014, 6, false), material(0x8c4b42));
  mouth.name = 'curved-smile'; head.add(mouth);
  part(head, hair, [.31, .13, .25], [0, .265, -.07], 'soft-hair');
  part(head, 0xf2d262, [.32, .115, .24], [0, .34, -.075], 'scout-cap');
  part(head, 0xddaa45, [.27, .025, .105], [0, .265, .14], 'short-cap-brim');
  part(head, 0xffedb8, [.065, .045, .02], [0, .36, .159], 'cap-patch');

  const legs = [], arms = [];
  for (const sign of [-1, 1]) {
    const leg = new THREE.Group(); leg.name = sign < 0 ? 'scout-leg-left' : 'scout-leg-right';
    leg.position.set(sign * .16, .34, 0); fallback.add(leg);
    part(leg, skin, [.115, .15, .115], [0, -.10, 0], 'leg');
    part(leg, 0xfff3dc, [.12, .05, .12], [0, -.20, 0], 'sock');
    part(leg, 0x594337, [.155, .10, .20], [0, -.26, .055], 'boot'); legs.push(leg);
    const arm = new THREE.Group(); arm.position.set(sign * .37, .82, 0); arm.scale.setScalar(.86); body.add(arm);
    part(arm, shirt, [.14, .145, .14], [0, -.03, 0], 'shirt-sleeve');
    part(arm, skin, [.105, .17, .105], [sign * .025, -.19, .025], 'arm');
    part(arm, skin, [.11, .10, .11], [sign * .035, -.33, .04], 'hand'); arms.push(arm);
  }

  let yaw = 0, phase = 0, disposed = false, animationState = 'idle';
  let assetStatus = 'loading', model = null, mixer = null, actions = {}, currentAction = null, throwTime = 0, throwDuration = 1.1, throwHand = null;
  const disposeResources = object => {
    const resources = new Set();
    object.traverse(part => {
      if (part.geometry) resources.add(part.geometry);
      for (const mat of [].concat(part.material || [])) {
        resources.add(mat);
        for (const value of Object.values(mat)) if (value?.isTexture) resources.add(value);
      }
    });
    for (const resource of resources) resource.dispose();
  };
  const playAction = name => {
    if (!mixer || currentAction === name) return;
    const next = actions[name];
    if (!next) return;
    actions[currentAction]?.fadeOut(.12);
    next.reset().fadeIn(.12).play();
    currentAction = name;
  };
  try {
    new GLTFLoader().load(new URL('../../assets/explorer/scout-animated.glb', import.meta.url).href, gltf => {
      if (disposed) { disposeResources(gltf.scene); return; }
      const clips = Object.fromEntries(gltf.animations.map(clip => [clip.name, clip]));
      if (!['Idle', 'Walk', 'Throw'].every(name => clips[name])) {
        disposeResources(gltf.scene); assetStatus = 'fallback'; return;
      }
      model = gltf.scene; model.name = 'scout-glb';
      const bounds = new THREE.Box3().setFromObject(model, true);
      const scale = 1.65 / (bounds.max.y-bounds.min.y);
      model.scale.setScalar(scale);
      model.position.y = -bounds.min.y*scale;
      model.traverse(part => { if (part.isMesh) part.castShadow = true; });
      throwHand = model.getObjectByName('ThrowHandAnchor');
      throwDuration = clips.Throw.duration;
      root.add(model); fallback.visible = false;
      mixer = new THREE.AnimationMixer(model);
      actions = Object.fromEntries(['Idle', 'Walk', 'Throw'].map(name => [name, mixer.clipAction(clips[name])]));
      actions.Throw.setLoop(THREE.LoopOnce, 1); actions.Throw.clampWhenFinished = true;
      assetStatus = 'ready';
      playAction(throwTime > 0 ? 'Throw' : animationState === 'walk' ? 'Walk' : 'Idle');
      if (throwTime > 0) actions.Throw.time = Math.max(0, throwDuration - throwTime);
    }, undefined, () => { if (!disposed) assetStatus = 'fallback'; });
  } catch { assetStatus = 'fallback'; }
  return {
    root,
    get assetStatus() { return assetStatus; },
    get selectedCharacterId() { return 'human'; },
    get effectiveCharacterId() { return 'human'; },
    get artStatus() { return assetStatus === 'ready' ? 'explorer-glb' : 'explorer-3d'; },
    get animationState() { return animationState; },
    get throwReleaseAt() { return throwDuration * .5; },
    throwHandPosition() {
      root.updateMatrixWorld(true);
      return throwHand ? throwHand.getWorldPosition(new THREE.Vector3()) : root.localToWorld(new THREE.Vector3(.38, .62, .14));
    },
    faceDirection(x, z) {
      if (Number.isFinite(x) && Number.isFinite(z) && (x || z)) {
        yaw = Math.atan2(x, z);
        root.rotation.y = yaw;
      }
    },
    playThrow(target) {
      if (disposed) return;
      this.faceDirection(target?.x - root.position.x, target?.z - root.position.z);
      throwTime = throwDuration;
      if (currentAction === 'Throw') actions.Throw?.reset().play(); else playAction('Throw');
    },
    update(position, groundY, velocity, dt, time) {
      if (disposed) return;
      root.position.set(position.x, groundY + .01, position.z);
      const speed = Math.hypot(velocity.x, velocity.z);
      if (speed > .02 && throwTime <= 0) {
        const target = Math.atan2(velocity.x, velocity.z);
        const difference = Math.atan2(Math.sin(target - yaw), Math.cos(target - yaw));
        yaw += difference * (1 - Math.exp(-14 * dt));
        phase += speed * dt * 7;
      }
      root.rotation.y = yaw;
      throwTime = Math.max(0, throwTime - dt);
      animationState = throwTime > 0 ? 'throw' : speed > .02 ? 'walk' : 'idle';
      playAction(animationState === 'throw' ? 'Throw' : animationState === 'walk' ? 'Walk' : 'Idle');
      if (animationState === 'walk') actions.Walk?.setEffectiveTimeScale(THREE.MathUtils.clamp(speed / 3.2,.68,1.25));
      mixer?.update(dt);
      if (assetStatus !== 'ready') {
        const gait = speed > .02 ? Math.sin(phase) * .55 : 0;
        legs[0].rotation.x = gait; legs[1].rotation.x = -gait;
        arms[0].rotation.x = -gait * .8; arms[1].rotation.x = gait * .8;
        if (animationState === 'throw') { arms[0].rotation.x = -1.35; arms[1].rotation.x = -.7; }
        body.position.y = speed > .02 ? Math.abs(Math.sin(phase)) * .055 : Math.sin(time * 2.3) * .012;
        body.rotation.z = speed > .02 ? Math.sin(phase) * .045 : 0;
        body.rotation.x = speed > .02 ? .04 : 0;
        const blink = Math.abs(Math.sin(time * 1.7)) > .997 ? .12 : 1;
        for (const eye of eyes) eye.scale.y = blink;
      }
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      mixer?.stopAllAction();
      if (model) mixer.uncacheRoot(model);
      disposeResources(root);
    },
  };
}
