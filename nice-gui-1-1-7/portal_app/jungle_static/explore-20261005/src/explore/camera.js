import * as THREE from 'three';

function fieldView({ origin, forward, length }, eye, aim) {
  const scale = THREE.MathUtils.clamp(length, .55, 1);
  const distanceScale = Math.max(.78, scale);
  eye.copy(origin).addScaledVector(forward, -5.8 * distanceScale);
  eye.x -= forward.z * 2.08 * distanceScale;
  eye.z += forward.x * 2.08 * distanceScale;
  eye.y += 2.64 * distanceScale;
  aim.copy(origin).addScaledVector(forward, 3.35 * scale);
  aim.x -= forward.z * .93 * scale;
  aim.z += forward.x * .93 * scale;
  aim.y += 1.03 * scale;
}

export function createCamera(entryView = null) {
  const camera = new THREE.OrthographicCamera(-8, 8, 8, -8, .1, 100);
  const shoulder = new THREE.PerspectiveCamera(48, 1, .1, 100);
  const explorationOffset = new THREE.Vector3(9, 14, 9);
  const eye = new THREE.Vector3(), aim = new THREE.Vector3(), blendedAim = new THREE.Vector3();
  const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  let blend = 0;
  const target = new THREE.Vector3();
  const right = { x: Math.SQRT1_2, z: -Math.SQRT1_2 };
  const forward = { x: -Math.SQRT1_2, z: -Math.SQRT1_2 };
  let initialized = false;
  let focusTarget = null;
  return {
    get camera() { return blend > 0 ? shoulder : camera; }, basis: { right, forward },
    resize(width, height) {
      const span = height > width ? 8 : 6.4;
      const aspect = width / Math.max(1, height);
      shoulder.aspect = Math.max(.01, aspect);
      camera.left = -span * aspect; camera.right = span * aspect;
      camera.top = span; camera.bottom = -span;
      camera.updateProjectionMatrix(); initialized = false;
    },
    setFocus(point, zoom = 2.4) {
      if (!point || ![point.x, point.y, point.z, zoom].every(Number.isFinite) || zoom < 1 || zoom > 4) return false;
      focusTarget = point; camera.zoom = zoom; camera.updateProjectionMatrix(); initialized = false; return true;
    },
    clearFocus() { focusTarget = null; camera.zoom = 1; camera.updateProjectionMatrix(); initialized = false; },
    update(position, groundY, dt, battleFrame = null) {
      const entry = entryView && !battleFrame
        ? Math.max(0, 1-Math.hypot(position.x-entryView.x,position.z-entryView.z)/7) : 0;
      const focus = focusTarget && [focusTarget.x, focusTarget.y, focusTarget.z].every(Number.isFinite) ? focusTarget : null;
      const desired = focus
        ? new THREE.Vector3(focus.x, focus.y, focus.z)
        : new THREE.Vector3(position.x + forward.x * .9 + (entryView?.lookX ?? 0)*entry, groundY + .1,
          position.z + forward.z * .9 + (entryView?.lookZ ?? 0)*entry);
      if (!initialized) { target.copy(desired); initialized = true; }
      else target.lerp(desired, 1 - Math.exp(-7 * dt));
      camera.position.copy(target).add(explorationOffset);
      camera.lookAt(target); camera.updateMatrixWorld(true);
      if (battleFrame) fieldView(battleFrame, eye, aim);
      const goal = battleFrame ? 1 : 0;
      blend = reduced?.matches ? goal : THREE.MathUtils.damp(blend, goal, 7, dt);
      if (Math.abs(blend-goal) < .001) blend = goal;
      if (!blend) return;
      shoulder.position.lerpVectors(camera.position, eye, blend);
      shoulder.lookAt(blendedAim.lerpVectors(target, aim, blend));
      shoulder.updateMatrixWorld(true);
      // Match the visible height at the exploration target before easing into perspective.
      const distance = explorationOffset.length();
      const matchingFov = THREE.MathUtils.radToDeg(2 * Math.atan(camera.top / (camera.zoom * distance)));
      const fieldFov = THREE.MathUtils.clamp(47 / Math.min(1, shoulder.aspect), 47, 68);
      shoulder.fov = THREE.MathUtils.lerp(matchingFov, fieldFov, blend);
      shoulder.updateProjectionMatrix();
      // Lift the action above the bottom controls. Blend homogeneous projections
      // at equal clip W on the focus plane so distant scenery never jumps on entry.
      const projection = shoulder.projectionMatrix.elements;
      projection[9] -= .23;
      for (let i = 0; i < 16; i++) {
        projection[i] = THREE.MathUtils.lerp(camera.projectionMatrix.elements[i] * distance, projection[i], blend);
      }
      shoulder.projectionMatrixInverse.copy(shoulder.projectionMatrix).invert();
    },
  };
}
