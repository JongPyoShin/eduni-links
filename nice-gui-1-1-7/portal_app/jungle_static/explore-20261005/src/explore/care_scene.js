import * as THREE from 'three';
import { createPokemonPreview } from './pokemon_preview.js?v=jungle-squirtle-pivot-20261204';

export function mountCareScene(host, entry) {
  const image = document.createElement('img');
  image.alt = entry.name;
  image.src = entry.portrait;
  const plate = document.createElement('span');
  plate.className = 'care-dish';
  plate.setAttribute('aria-hidden','true');
  plate.textContent = '🍓';
  const status = document.createElement('span');
  status.className = 'care-caption';
  status.setAttribute('role','status');
  host.replaceChildren(image,plate,status);
  host.hidden = false;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0, renderer, preview, previous = 0, fedAt = null, phase = '', disposed = false;
  const scene = new THREE.Scene();
  const rig = new THREE.Group();
  scene.add(rig);
  const root = new THREE.Group();
  let head, headTilt = 0;
  const camera = new THREE.OrthographicCamera(-2,2,2.25,-.35,.1,20);
  camera.position.set(.5,1.35,5);
  camera.lookAt(0,.15,0);
  try {
    renderer = new THREE.WebGLRenderer({alpha:true,antialias:true});
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1,2));
    renderer.domElement.setAttribute('aria-hidden','true');
    host.prepend(renderer.domElement);
    scene.add(new THREE.HemisphereLight(0xfffbeb,0xbac4ac,2));
    const sun = new THREE.DirectionalLight(0xfff1cf,2.1);
    sun.position.set(-3,5,4);
    scene.add(sun);
    preview = createPokemonPreview(entry.id,rig,root);
    preview?.ready.then(ok => {
      if (!disposed && ok) {
        image.hidden = true;
        host.dataset.renderer = preview.state.renderer;
        rig.traverse(part => {
          if (!head && part.isBone && /(^|_)head($|_)/i.test(part.name)) head = part;
        });
      }
    });
  } catch { /* The same meal sequence works with the local portrait. */ }
  function paintPhase(next) {
    if (host.dataset.phase === next) return;
    host.dataset.phase = next;
    status.textContent = ({start:'밥을 기다려요',question:'함께 생각해요',ready:'먹이 준비 완료',eating:'냠냠!',happy:'♥ 맛있어!',rest:'배가 불러요'})[next] || '';
  }
  function draw(now) {
    if (disposed) return;
    const elapsed = fedAt === null ? -1 : (now-fedAt)/1000;
    const eating = elapsed >= 0 && elapsed < 1.65;
    const happy = elapsed >= 1.65 && elapsed < 3.2;
    if (elapsed >= 3.2) fedAt = null;
    paintPhase(eating ? 'eating' : happy ? 'happy' : phase);
    const peck = eating && !reduced.matches ? Math.sin(elapsed/1.65*3*Math.PI)**2 : 0;
    const hop = happy && !reduced.matches ? Math.abs(Math.sin((elapsed-1.65)*5)) : 0;
    rig.rotation.x = peck*.38;
    rig.position.y = -peck*.12 + hop*.13;
    rig.rotation.z = happy && !reduced.matches ? Math.sin((elapsed-1.65)*8)*.10 : 0;
    if (renderer && preview) {
      const width = host.clientWidth, height = host.clientHeight;
      if (width && height && (renderer.domElement.clientWidth !== width || renderer.domElement.clientHeight !== height || renderer.domElement.width !== Math.floor(width*renderer.getPixelRatio()) || renderer.domElement.height !== Math.floor(height*renderer.getPixelRatio()))) {
        renderer.setSize(width,height,false);
        camera.left = -1.3*width/height; camera.right = -camera.left; camera.updateProjectionMatrix();
      }
      if (head) head.rotation.x -= headTilt;
      preview.update(Math.min((now-previous)/1000,.05),false,reduced.matches);
      headTilt = peck*.19;
      if (head) head.rotation.x += headTilt;
      if (width && height) renderer.render(scene,camera);
    }
    previous = now;
    frame = requestAnimationFrame(draw);
  }
  frame = requestAnimationFrame(draw);
  return { id:entry.id,
    show(next) { phase = next; if (fedAt === null) paintPhase(next); },
    feed() { fedAt = performance.now(); preview?.react(); paintPhase('eating'); },
    dispose() {
      disposed = true; cancelAnimationFrame(frame); preview?.dispose();
      renderer?.dispose(); renderer?.forceContextLoss();
      host.replaceChildren(); host.hidden = true; delete host.dataset.phase; delete host.dataset.renderer;
    }
  };
}
