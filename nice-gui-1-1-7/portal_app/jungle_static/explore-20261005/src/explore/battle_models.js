// Independent battle camera. Both combatants share a scene, floor, light and depth buffer.
import * as THREE from 'three';
import { createPokemonPreview } from './pokemon_preview.js?v=jungle-squirtle-pivot-20261204';
import { POKEMON_3D_MODEL_IDS } from './pokemon_3d_models.js?v=jungle-roaming-patrol-20261203';

const Y = new THREE.Vector3(0, 1, 0);
const X = new THREE.Vector3(1, 0, 0);
const Z = new THREE.Vector3(0, 0, 1);
const SIDES = ['partner', 'wild'];


function rigFor(group) {
  group.updateWorldMatrix(true, true);
  const joints = [];
  group.traverse(bone => {
    if (!bone.isBone) return;
    const name = bone.name.toLowerCase().replace(/^\d+[ _-]*/, '').replace(/_\d+$/, '').replaceAll('_', '');
    const sign = /^(r(?!oot)|right)/.test(name) ? -1 : 1;
    let kind;
    if (/^(spine0?[12]|spine|chest)$/.test(name)) kind = 'spine';
    else if (/^neck0?1?$/.test(name)) kind = 'neck';
    else if (name === 'head') kind = 'head';
    else if (/^(jaw|lowerbeak)$/.test(name)) kind = 'jaw';
    else if (/^(l|r|left|right)(arm0?1?|upperarm|wing0?1?)$/.test(name)) kind = 'arm';
    else if (/^(l|r|left|right)(forearm|arm0?2|hand)$/.test(name)) kind = 'hand';
    else if (/^tail0?[1-4]$/.test(name)) kind = 'tail';
    if (!kind) return;
    const inverse = bone.getWorldQuaternion(new THREE.Quaternion()).invert();
    let relaxed = null;
    if (kind === 'arm' && !name.includes('wing')) {
      const elbow = bone.children.find(part => part.isBone && !/^end/i.test(part.name));
      if (elbow) {
        const direction = elbow.getWorldPosition(new THREE.Vector3()).sub(bone.getWorldPosition(new THREE.Vector3())).normalize();
        if (Math.abs(direction.x) > .76 && Math.abs(direction.y) < .40) {
          relaxed = direction.cross(new THREE.Vector3(0,-1,0)).normalize().applyQuaternion(inverse);
        }
      }
    }
    joints.push({bone,kind,sign, relaxed, before:bone.quaternion.clone(),pitch:X.clone().applyQuaternion(inverse),
      yaw:Y.clone().applyQuaternion(inverse),roll:Z.clone().applyQuaternion(inverse)});
  });
  return joints;
}

// Some local GLBs are single rigid meshes. Give those a grounded, height-weighted
// bend and twist using two GPU morph targets; the feet remain planted at weight zero.
function flexFor(group,box) {
  const meshes=[];
  const size=box.getSize(new THREE.Vector3()), center=box.getCenter(new THREE.Vector3());
  const local=new THREE.Vector3(), v=new THREE.Vector3(), result=new THREE.Vector3();
  group.traverse(mesh=>{
    if(!mesh.isMesh || mesh.geometry.morphAttributes.position?.length) return;
    const geom=mesh.geometry, pos=geom.attributes.position;
    const bend=new Float32Array(pos.count*3), twist=new Float32Array(pos.count*3);
    const inverse=mesh.matrixWorld.clone().invert();
    for(let i=0;i<pos.count;i++){
      local.fromBufferAttribute(pos,i); v.copy(local).applyMatrix4(mesh.matrixWorld);
      const weight=Math.min(1,Math.max(0,(v.y-box.min.y)/Math.max(.001,size.y)));
      const t=weight*weight;
      result.set(v.x,v.y-.12*size.y*t,v.z+.26*size.y*t).applyMatrix4(inverse).sub(local).toArray(bend,i*3);
      const angle=.34*t,dx=v.x-center.x,dz=v.z-center.z;
      result.set(center.x+dx*Math.cos(angle)+dz*Math.sin(angle),v.y,center.z+dz*Math.cos(angle)-dx*Math.sin(angle))
        .applyMatrix4(inverse).sub(local).toArray(twist,i*3);
    }
    geom.morphTargetsRelative=true;
    geom.morphAttributes.position=[new THREE.BufferAttribute(bend,3),new THREE.BufferAttribute(twist,3)];
    mesh.updateMorphTargets(); mesh.frustumCulled=false; meshes.push(mesh);
  });
  return meshes;
}

function makeShadow() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const radial = ctx.createRadialGradient(32,32,2,32,32,31);
  radial.addColorStop(0,'rgba(12,38,37,0.45)'); radial.addColorStop(1,'rgba(12,38,37,0)');
  ctx.fillStyle = radial; ctx.fillRect(0,0,64,64);
  const texture = new THREE.CanvasTexture(canvas);
  return new THREE.Mesh(new THREE.PlaneGeometry(1.6,1.25),new THREE.MeshBasicMaterial({
    map:texture, transparent:true, depthWrite:false, toneMapped:false,
  }));
}

function addForestClearing(scene) {
  const floor = new THREE.PlaneGeometry(32, 20, 40, 32);
  floor.rotateX(-Math.PI / 2);
  floor.translate(0, -.015, 2);
  const vertices = floor.attributes.position;
  const colors = new Float32Array(vertices.count * 3);
  const grass = new THREE.Color(0x69864a), earth = new THREE.Color(0xbba16e), color = new THREE.Color();
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i), z = vertices.getZ(i);
    const path = Math.abs(x + z * .26) + Math.sin(z * 1.6) * .28;
    const fleck = Math.sin(x * 15 + z * 11) * Math.cos(z * 14 - x * 3);
    color.copy(earth).lerp(grass, THREE.MathUtils.smoothstep(path, 1.75, 3.4))
      .multiplyScalar(.92 + fleck * .095);
    color.toArray(colors, i * 3);
  }
  floor.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  scene.add(new THREE.Mesh(floor, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })));

  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(.10, .21, 1.4, 6),
    new THREE.MeshStandardMaterial({ color: 0x685339 }), 20);
  const crowns = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1),
    new THREE.MeshStandardMaterial({ roughness: .92, flatShading: true }), 40);
  const treeColors = [0x5d793c, 0x486d44, 0x638752, 0x41644a];
  const placement = new THREE.Object3D();
  for (let i = 0; i < trunks.count; i++) {
    const row = Math.floor(i / 10);
    const x = (i % 10 - 4.5) * 1.55 + row * .67;
    const z = -5.8 - row * 1.45 + Math.sin(i * 4.7) * .53;
    const size = .66 + (i * 19 % 11) * .038;
    placement.position.set(x, .68 * size, z);
    placement.scale.setScalar(size);
    placement.updateMatrix();
    trunks.setMatrixAt(i, placement.matrix);
    for (let layer = 0; layer < 2; layer++) {
      placement.position.set(x + layer * .35, (1.95 + layer * .39) * size, z);
      placement.scale.set(size * (1.1 - layer * .29), size * .85, size * .88);
      placement.updateMatrix();
      crowns.setMatrixAt(i * 2 + layer, placement.matrix);
      crowns.setColorAt(i * 2 + layer, color.setHex(treeColors[(i + row + layer) % treeColors.length]));
    }
  }
  scene.add(trunks, crowns);
}

export function createBattleModels(field) {
  let renderer, scene, camera, previousTime = 0, width = 0, height = 0, failed = false;
  const actors = new Map();
  const media = window.matchMedia('(prefers-reduced-motion: reduce)');
  const q = new THREE.Quaternion(), projected = new THREE.Vector3(), ray = new THREE.Raycaster();
  const floor = new THREE.Plane(Y, 0), point = new THREE.Vector2();
  const socket = side => field.querySelector('[data-fighter="' +side+ '"]');

  function init() {
    if (renderer || failed) return !!renderer;
    try { renderer = new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'}); }
    catch { failed = true; return false; }
    renderer.domElement.className = 'arena-models';
    renderer.domElement.setAttribute('aria-hidden','true');
    renderer.domElement.addEventListener('webglcontextlost',onLost);
    field.prepend(renderer.domElement);
    renderer.setClearColor(0,0); renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
    scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xfffaf1,0xc5d7cb,2.1));
    const sun = new THREE.DirectionalLight(0xfff4de,2.15);
    sun.position.set(-3,6,5); scene.add(sun);
    addForestClearing(scene);
    camera = new THREE.OrthographicCamera(-2,2,2,-2,.1,120);
    camera.position.set(0,3.4,9.2); camera.lookAt(0,.85,0); camera.updateMatrixWorld();
    previousTime = 0; width = height = 0;
    renderer.setAnimationLoop(frame);
    return true;
  }

  function layout() {
    const w = field.clientWidth, h = field.clientHeight;
    if (!w || !h) return false;
    if (w === width && h === height) return true;
    width=w; height=h;
    const aspect=w/h, half=Math.max(1.88,1.65/aspect);
    camera.top=half; camera.bottom=-half; camera.left=-half*aspect; camera.right=half*aspect;
    camera.updateProjectionMatrix(); renderer.setSize(w,h,false);
    return true;
  }
  function home(side,position) {
    const spread = width < height ? .42 : .30;
    point.set(side==='partner'?-spread:spread, side==='partner'?-.50:-.01);
    ray.setFromCamera(point,camera); ray.ray.intersectPlane(floor,position);
  }
  function remove(side) {
    const a=actors.get(side);
    if (!a) return;
    actors.delete(side); a.preview?.dispose(); scene?.remove(a.group,a.shadow);
    a.shadow.material.map.dispose(); a.shadow.material.dispose(); a.shadow.geometry.dispose();
    delete socket(side).dataset.model;
  }
  function load(side,id) {
    const group=new THREE.Group(); group.name='battle-'+side; scene.add(group);
    const anchor=new THREE.Group(), shadow=makeShadow();
    shadow.rotation.x=-Math.PI/2; scene.add(shadow);
    const preview=createPokemonPreview(id,group,anchor,1);
    const a={id,group,anchor,shadow,preview,joints:[],mode:'idle',elapsed:0,time:0,
      tilt:0,twist:0,reach:0,brace:0,recoil:0,delta:0,lift:0, applied:false,
      home:new THREE.Vector3(),opposite:new THREE.Vector3(),ready:false};
    actors.set(side,a); shadow.visible=false;
    preview.ready.then(ok=>{
      if (actors.get(side)!==a) return;
      if (!ok || preview.state.renderer!=='model') {remove(side);return;}
      // Capture the anatomical axes after asset normalization and before turning the fighter.
      preview.update(0,false,false);
      const box = new THREE.Box3().setFromObject(group,true);
      const size = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3());
      a.extent = Math.max(size.x,size.z);
      a.anchor.position.set(-center.x,-box.min.y,-center.z);
      a.joints=rigFor(group); a.flex=a.joints.length ? [] : flexFor(group,box); a.ready=true; shadow.visible=true;
      group.userData.articulatedJointCount=a.joints.length;
      socket(side).dataset.model='ready';
    });
  }
  function sync(active) {
    const ids=[String(active.battle.partnerId),String(active.target.speciesId)];
    if (!ids.some(id=>POKEMON_3D_MODEL_IDS.has(id)) || !init()) { clear(); return; }
    SIDES.forEach((side,i)=>{
      if (actors.get(side)?.id===ids[i]) return;
      remove(side);
      if (POKEMON_3D_MODEL_IDS.has(ids[i])) load(side,ids[i]);
    });
  }
  function pose(side,action) {
    const a=actors.get(side); if (!a) return;
    a.mode=action; a.elapsed=0;
  }
  function animate(a,side,dt) {
    if (!a.ready) return;
    a.elapsed+=dt; a.time+=dt;
    const reduced=media.matches;
    const blend=reduced?1:1-Math.exp(-dt*(a.mode==='hit'?26:16));
    const mode=a.mode;
    const wind=Number(mode==='windup'), fire=Number(mode==='cast'), dash=Number(mode==='lunge');
    const shield=Number(mode==='guard'), hit=Number(mode==='hit'), down=Number(mode==='down');
    const impact=hit*Math.max(.20,1-a.elapsed*2.6);
    const move=(key,to)=>a[key]+=(to-a[key])*blend;
    // Windup is a counter-rotation. An arm follows the sternum; the tail follows later.
    move('tilt',-.21*wind+.25*fire+.28*dash+.20*shield-.30*impact+.25*down);
    move('twist',-.27*wind+.32*dash+.11*fire-.18*impact);
    move('reach',-.24*wind+.90*dash+.57*fire);
    move('brace',shield); move('recoil',impact);
    move('delta',reduced?0:(-.045*wind+.11*fire+.60*dash-.085*impact));
    move('lift',reduced?0:dash*.14*Math.sin(Math.PI*Math.min(1,a.elapsed/.24)));
    home(side,a.home); home(side==='partner'?'wild':'partner',a.opposite);
    a.group.position.lerpVectors(a.home,a.opposite,a.delta); a.group.position.y+=a.lift;
    const dx=a.opposite.x-a.home.x,dz=a.opposite.z-a.home.z;
    a.group.rotation.y=Math.atan2(dx,dz);
    // Keep broad wings and tails visible even in a narrow portrait field.
    const allowedWidth=(camera.right-camera.left)*(width<height?.47:.33);
    const fit=Math.min(side==='partner'?1.02:.82,allowedWidth/Math.max(.1,a.extent));
    a.group.scale.setScalar(fit);
    a.shadow.position.copy(a.group.position); a.shadow.position.y=.005;
    // Restore the mixer frame before sampling the next authored idle and overlaying the attack.
    if (a.applied) for(const j of a.joints) j.bone.quaternion.copy(j.before);
    a.preview.update(dt,false,reduced);
    const breath=reduced?0:Math.sin(a.time*2.8+.25);
    for(const j of a.joints){
      const {bone,kind,sign}=j; j.before.copy(bone.quaternion);
      let pitch=0,yaw=0,roll=0;
      if(kind==='spine'){pitch=a.tilt*.55+breath*.018; yaw=a.twist*.65;}
      if(kind==='neck'){pitch=a.tilt*.45; yaw=-a.twist*.25;}
      if(kind==='head'){pitch=a.tilt*.56+a.recoil*.17+breath*.02; yaw=-a.twist*.33;}
      if(kind==='jaw'){pitch=.34*fire+.18*dash+.12*impact;}
      if(kind==='arm'){pitch=-a.reach*(sign===1?1:.46)-.50*a.brace+a.recoil*.28;roll=sign*(a.brace*.56+.16*fire-.1*wind);}
      if(kind==='hand'){pitch=-.22*a.reach-.28*a.brace;}
      if(kind==='tail'){yaw=-a.twist*.48+(reduced?0:.075*Math.sin(a.time*2.3));}
      if(j.relaxed) bone.quaternion.multiply(q.setFromAxisAngle(j.relaxed,.68-.38*Math.max(0,a.reach)-.24*a.brace));
      bone.quaternion.multiply(q.setFromAxisAngle(j.pitch,pitch)).multiply(q.setFromAxisAngle(j.yaw,yaw)).multiply(q.setFromAxisAngle(j.roll,roll));
    }
    for(const mesh of a.flex) {
      mesh.morphTargetInfluences[0]=wind*-.55+fire*.85+dash+shield*.5-a.recoil*.8+breath*.065+down*.65;
      mesh.morphTargetInfluences[1]=a.twist*2.7+breath*.08;
    }
    a.applied=true;
    a.group.rotation.z=side==='partner'?-down*.16:down*.16;
    a.group.updateMatrixWorld(true);
  }
  function frame(now){
    if(!renderer || !layout()) return;
    const dt=previousTime?Math.min(.06,(now-previousTime)/1000):0;
    previousTime=now;
    for(const [side,a] of actors)animate(a,side,dt);
    renderer.render(scene,camera);
  }
  function anchor(side){
    const a=actors.get(side); if(!a?.ready || !width) return null;
    const part=a.joints.find(j=>j.kind==='head');
    if(part)part.bone.getWorldPosition(projected);
    else {projected.copy(a.group.position);projected.y+=.8;}
    projected.project(camera);
    return {x:(projected.x+1)/2,y:(1-projected.y)/2};
  }
  function onLost(){failed=true;clear();}
  function clear(){
    for(const side of SIDES)remove(side);
    scene?.traverse(object => {
      if (!object.isMesh) return;
      object.geometry.dispose();
      object.material.dispose();
      if (object.isInstancedMesh) object.dispose();
    });
    if(renderer){
      renderer.domElement.removeEventListener('webglcontextlost',onLost);
      renderer.setAnimationLoop(null); renderer.domElement.remove();
      renderer.dispose(); renderer.forceContextLoss(); renderer=null;
    }
    scene=null;
  }
  return {sync,pose,clear,anchor,loading:()=>[...actors.values()].some(a=>!a.ready)};
}
