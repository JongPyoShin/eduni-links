import * as THREE from 'three';

// Horizontal center and bottom edge of the visible pixels in each 96 px frame.
const species = new Map([
  ['1', ['bulbasaur', [45.5, 63], [47, 63]]],
  ['2', ['ivysaur', [48, 74], [47.5, 72]]],
  ['3', ['venusaur', [47.5, 81], [46.5, 80]]],
]);

export function createPokemonPreview(id, scene, actorRoot) {
  const entry = species.get(id);
  if (!entry) return null;
  const [name, frontAnchor, backAnchor] = entry;
  const loader = new THREE.TextureLoader();
  let loaded = 0;
  const loadFrame = direction => {
    const url = new URL(`../../assets/pokemon/${name}-${direction}.png`, import.meta.url);
    const texture = loader.load(url.href, () => { loaded++; }, undefined, () => {});
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.magFilter = THREE.NearestFilter;
    texture.minFilter = THREE.NearestFilter;
    texture.generateMipmaps = false;
    return texture;
  };
  const front = loadFrame('front');
  const back = loadFrame('back');
  const material = new THREE.SpriteMaterial({ map: front, alphaTest: .5, toneMapped: false });
  const sprite = new THREE.Sprite(material);
  sprite.name = `pokemon-preview-${name}`;
  sprite.scale.set(96 / 34, 96 / 34, 1);
  sprite.visible = false;
  scene.add(sprite);

  return {
    render(camera) {
      if (loaded !== 2) return;
      const yaw = actorRoot.rotation.y;
      const cameraBack = camera.matrixWorld.elements;
      const facingCamera = Math.sin(yaw) * cameraBack[8] + Math.cos(yaw) * cameraBack[10] >= 0;
      const [centerX, bottomY] = facingCamera ? frontAnchor : backAnchor;
      sprite.center.set(centerX / 96, 1 - bottomY / 96);
      sprite.position.copy(actorRoot.position);
      material.map = facingCamera ? front : back;
      sprite.visible = true;
      actorRoot.visible = false;
    },
    dispose() {
      scene.remove(sprite);
      material.dispose();
      front.dispose();
      back.dispose();
    },
  };
}
