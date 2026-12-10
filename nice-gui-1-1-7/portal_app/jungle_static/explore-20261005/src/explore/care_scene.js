import * as THREE from 'three';
import { createPokemonPreview } from './pokemon_preview.js?v=jungle-care-reactions-20261208';
import { POKEMON_3D_MODEL_IDS } from './pokemon_3d_models.js';

export function mountCareScene(host, entry) {
  const image = document.createElement('img');
  image.alt = entry.name;
  image.src = new URL('../../assets/pokemon-dex/' + entry.portrait, import.meta.url).href;
  const plate = document.createElement('span');
  plate.className = 'care-dish';
  plate.setAttribute('aria-hidden','true');
  plate.textContent = '🍓';
  const toy = document.createElement('span');
  toy.className = 'care-toy';
  toy.setAttribute('aria-hidden', 'true');
  const status = document.createElement('span');
  status.className = 'care-caption';
  status.setAttribute('role','status');
  host.replaceChildren(image,plate,toy,status);
  host.hidden = false;
  host.dataset.renderer = 'portrait';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0, renderer, preview, previous = 0, fedAt = null, phase = '', disposed = false;
  let turn = 0, zoom = 1, drag = null, interaction = '', interactionAt = 0;
  const scene = new THREE.Scene();
  const rig = new THREE.Group();
  scene.add(rig);
  const root = new THREE.Group();
  let head, headTilt = 0;
  const camera = new THREE.OrthographicCamera(-2,2,2.25,-.35,.1,20);
  camera.position.set(.5,1.35,5);
  camera.lookAt(0,.15,0);
  if (POKEMON_3D_MODEL_IDS.has(String(entry.id))) try {
    renderer = new THREE.WebGLRenderer({alpha:true,antialias:true});
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1,2));
    renderer.domElement.setAttribute('aria-hidden','true');
    host.prepend(renderer.domElement);
    scene.add(new THREE.HemisphereLight(0xfffbeb,0x8d8b75,1.55));
    const sun = new THREE.DirectionalLight(0xfff1cf,2.35);
    sun.position.set(-3,5,4);
    scene.add(sun);
    // Soft procedural contact shadow keeps the model grounded without external assets.
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = shadowCanvas.height = 128;
    const ctx = shadowCanvas.getContext('2d');
    const gradient = ctx.createRadialGradient(64,64,5,64,64,62);
    gradient.addColorStop(0,'rgba(45,38,25,.32)'); gradient.addColorStop(1,'rgba(45,38,25,0)');
    ctx.fillStyle = gradient; ctx.fillRect(0,0,128,128);
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.85,1.15),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(shadowCanvas),transparent:true,depthWrite:false,toneMapped:false}));
    shadow.rotation.x = -Math.PI/2; shadow.position.set(0,.012,0); scene.add(shadow);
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
    status.textContent = ({start:'밥을 기다려요',question:'함께 생각해요',ready:'먹이 준비 완료',eating:'냠냠!',happy:'♥ 맛있어!',rest:'배가 불러요',observe:'천천히 살펴봐요',ball:'공을 따라가요!',pet:'♥ 기분이 좋아요!'})[next] || '';
  }
  function draw(now) {
    if (disposed) return;
    const elapsed = fedAt === null ? -1 : (now-fedAt)/1000;
    const eating = elapsed >= 0 && elapsed < 1.65;
    const happy = elapsed >= 1.65 && elapsed < 3.2;
    if (elapsed >= 3.2) fedAt = null;
    const peck = eating && !reduced.matches ? Math.sin(elapsed/1.65*3*Math.PI)**2 : 0;
    const hop = happy && !reduced.matches ? Math.abs(Math.sin((elapsed-1.65)*5)) : 0;
    const interactionTime = (now-interactionAt)/1000;
    if (interactionTime >= (interaction === 'ball' ? 1.7 : 1.15)) interaction = '';
    paintPhase(eating ? 'eating' : happy ? 'happy' : interaction || phase);
    const chase = interaction === 'ball' && !reduced.matches ? Math.sin(Math.PI * Math.min(1, interactionTime/1.7)) : 0;
    const pet = interaction === 'pet' && !reduced.matches ? Math.sin(Math.PI * Math.min(1, interactionTime/1.15)) : 0;
    const play = chase * Math.abs(Math.sin(interactionTime*10));
    rig.rotation.y = turn;
    rig.rotation.x = peck*.38 + play*.075;
    rig.position.x = chase*.56;
    rig.position.y = -peck*.12 + hop*.13 + play*.19;
    rig.rotation.z = (happy && !reduced.matches ? Math.sin((elapsed-1.65)*8)*.10 : 0) + pet*.19;
    if (renderer && preview) {
      const width = host.clientWidth, height = host.clientHeight;
      if (width && height && (renderer.domElement.clientWidth !== width || renderer.domElement.clientHeight !== height || renderer.domElement.width !== Math.floor(width*renderer.getPixelRatio()) || renderer.domElement.height !== Math.floor(height*renderer.getPixelRatio()))) {
        renderer.setSize(width,height,false);
        camera.left = -1.3*width/height; camera.right = -camera.left;
      }
      camera.zoom = zoom; camera.updateProjectionMatrix();
      if (head) head.rotation.x -= headTilt;
      preview.update(Math.min((now-previous)/1000,.05),false,reduced.matches);
      headTilt = peck*.19;
      if (head) head.rotation.x += headTilt;
      if (width && height) renderer.render(scene,camera);
    }
    previous = now;
    frame = requestAnimationFrame(draw);
  }
  function onPointerDown(event) { drag = {x:event.clientX,y:event.clientY,id:event.pointerId}; host.setPointerCapture?.(event.pointerId); }
  function onPointerMove(event) { if (drag?.id === event.pointerId) turn += (event.clientX-drag.x)*.012; if (drag?.id === event.pointerId) drag.x = event.clientX; }
  function onPointerUp(event) { if (drag?.id === event.pointerId) drag = null; }
  function onWheel(event) { event.preventDefault(); zoom = THREE.MathUtils.clamp(zoom*Math.exp(-event.deltaY*.001),.78,1.8); }
  host.addEventListener('pointerdown',onPointerDown); host.addEventListener('pointermove',onPointerMove);
  host.addEventListener('pointerup',onPointerUp); host.addEventListener('pointercancel',onPointerUp);
  host.addEventListener('wheel',onWheel,{passive:false});
  frame = requestAnimationFrame(draw);
  return { id:entry.id,
    show(next) { phase = next; if (fedAt === null) paintPhase(next); },
    feed() { fedAt = performance.now(); preview?.react('feed'); paintPhase('eating'); },
    ball() { interaction='ball'; interactionAt=performance.now(); preview?.react('ball'); },
    pet() { interaction='pet'; interactionAt=performance.now(); preview?.react('pet'); },
    rotate(radians) { turn += Number(radians) || 0; },
    zoomBy(amount) { zoom = THREE.MathUtils.clamp(zoom*(Number(amount) || 1),.78,1.8); },
    dispose() {
      disposed = true; cancelAnimationFrame(frame); preview?.dispose();
      scene.children.filter(child => child.isMesh).forEach(child => { child.geometry.dispose(); child.material.map?.dispose(); child.material.dispose(); });
      host.removeEventListener('pointerdown',onPointerDown); host.removeEventListener('pointermove',onPointerMove);
      host.removeEventListener('pointerup',onPointerUp); host.removeEventListener('pointercancel',onPointerUp); host.removeEventListener('wheel',onWheel);
      renderer?.dispose(); renderer?.forceContextLoss();
      host.replaceChildren(); host.hidden = true; delete host.dataset.phase; delete host.dataset.renderer;
    }
  };
}
