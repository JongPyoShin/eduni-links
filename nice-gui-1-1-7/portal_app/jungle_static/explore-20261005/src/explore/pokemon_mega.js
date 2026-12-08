import * as THREE from 'three';
import { OFFICIAL_FORMS } from './official_form_index.js';
import { POKEMON_3D_MODEL_IDS } from './pokemon_3d_models.js?v=jungle-roaming-patrol-20261203';
import { createPokemonPreview } from './pokemon_preview.js?v=jungle-squirtle-pivot-20261204';
import { ownsMegaPartner } from './mega_progress.js';

export function megaForms(save, id) {
  if (!ownsMegaPartner(save, id) || !POKEMON_3D_MODEL_IDS.has(id)) return [];
  return (OFFICIAL_FORMS[id] || []).filter(([name]) => name.startsWith('메가'));
}

export function mountMegaPreview(container, id, [name, artId]) {
  const gallery = document.createElement('div');
  gallery.className = 'mega-preview';
  const frame = document.createElement('figure');
  const reference = document.createElement('figure');
  const caption = document.createElement('figcaption');
  caption.textContent = '3D 에너지 연출 · 기본 형태';
  const artCaption = document.createElement('figcaption');
  artCaption.textContent = name + ' 도감 그림';
  const image = document.createElement('img');
  image.alt = name;
  image.src = new URL('../../assets/pokemon-forms/' + id + '-' + artId + '.webp', import.meta.url).href;
  reference.append(image, artCaption);
  gallery.append(frame, reference);
  container.append(gallery);

  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-label', caption.textContent);
  canvas.setAttribute('role', 'img');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  } catch {
    frame.remove();
    return () => {};
  }
  frame.append(canvas, caption);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(240, 212, false);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(43, 240 / 212, .1, 30);
  camera.position.set(2.25, 1.9, 3.6);
  camera.lookAt(0, .92, 0);
  scene.add(new THREE.HemisphereLight(0xecfbff, 0x4d325e, 2.3));
  const light = new THREE.DirectionalLight(0xffffff, 2.6);
  light.position.set(2, 4, 3);
  scene.add(light);

  const actor = new THREE.Group();
  actor.scale.setScalar(1.06);
  const preview = createPokemonPreview(id, scene, actor);
  const aura = new THREE.Group();
  const ring = new THREE.TorusGeometry(1.04, .025, 8, 64);
  const crystal = new THREE.OctahedronGeometry(.07);
  const glow = new THREE.MeshBasicMaterial({ color: artId % 2 ? 0xffa45e : 0x63f9ed });
  const halo = new THREE.MeshBasicMaterial({ color: 0xe793ff, transparent: true, opacity: .7 });
  const outer = new THREE.Mesh(ring, glow);
  outer.rotation.x = -Math.PI / 2;
  outer.position.y = .05;
  const inner = new THREE.Mesh(ring, halo);
  inner.rotation.set(1.02, .34, 0);
  inner.scale.setScalar(1.16);
  aura.add(outer, inner);
  for (let index = 0; index < 9; index++) {
    const spark = new THREE.Mesh(crystal, index % 2 ? glow : halo);
    const angle = index * Math.PI * 2 / 9;
    spark.position.set(1.2 * Math.cos(angle), .35 + (index % 3) * .42, 1.2 * Math.sin(angle));
    spark.rotation.z = angle;
    aura.add(spark);
  }
  scene.add(aura);

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let previous = 0;
  renderer.setAnimationLoop(time => {
    const dt = previous ? Math.min(.05, (time - previous) / 1000) : 0;
    previous = time;
    if (!reduced.matches) {
      actor.rotation.y += dt * .58;
      aura.rotation.y -= dt * .72;
      inner.rotation.z += dt * .38;
    }
    preview.update(dt, false, reduced.matches);
    renderer.render(scene, camera);
  });
  preview.ready.then(ready => {
    if (!frame.isConnected) return;
    if (ready && preview.state.renderer === 'model') canvas.dataset.modelReady = 'true';
    else caption.textContent = '에너지 연출 · 도감 이미지';
  });
  return () => {
    renderer.setAnimationLoop(null);
    preview.dispose();
    ring.dispose(); crystal.dispose(); glow.dispose(); halo.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  };
}
