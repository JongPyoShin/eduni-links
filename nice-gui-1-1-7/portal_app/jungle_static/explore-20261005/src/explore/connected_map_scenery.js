import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Shapes in each small outcrop share one draw call. The battle camera can hide
// one nearby formation without removing the surrounding skyline.
export function createConnectedMapScenery(scene, world) {
  const r = world.region;
  const canyon = r.id === 'echo-canyon';
  const occluders = [];
  if (!canyon && r.id !== 'prism-depths') return { occluders, update() {} };
  const rock = new THREE.CylinderGeometry(.76,1,1,7);
  const beam = new THREE.BoxGeometry(1,1,1);
  const tube = new THREE.CylinderGeometry(.5,.5,1,8);
  const gem = new THREE.LatheGeometry([
    new THREE.Vector2(.36,0),new THREE.Vector2(.55,.17),
    new THREE.Vector2(.49,.68),new THREE.Vector2(.02,1),
  ],5);
  const paint = new THREE.MeshStandardMaterial({ vertexColors:true, flatShading:true, roughness:.73 });
  const matrix = new THREE.Object3D(), tint = new THREE.Color();
  const occupied = [];
  const beacons = [];
  const shoulders = [];
  const landmarks = Object.values(r.landmarks);
  const passages = r.passages || [];
  const anchors = [r.spawn,...landmarks,...passages,...passages.map(p=>p.arrival),r.bird,r.bonusEncounterAt,r.specialRoute?.destination,...(r.wildSpots || [])].filter(Boolean);
  const trails = [r.trail,...r.trails,...(r.passageTrails || []),r.specialRoute].filter(Boolean);
  const segments = trails.flatMap(trail => trail.points.slice(1).map((b,i) => {
    const a=trail.points[i], dx=b.x-a.x, dz=b.z-a.z;
    return {a,dx,dz,sq:dx*dx+dz*dz,half:(trail.width || 2.8)*.5};
  }));
  function clear(x,z,radius) {
    const b=r.bounds;
    if (x-radius < b.minX || x+radius > b.maxX || z-radius < b.minZ || z+radius > b.maxZ) return false;
    if (anchors.some(p => Math.hypot(x-p.x,z-p.z) < radius + Math.max(2.8,p.radius || 0))) return false;
    if (occupied.some(p => Math.hypot(x-p.x,z-p.z) < radius+p.radius+.45)) return false;
    return segments.every(({a,dx,dz,sq,half}) => {
      const t=sq ? Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/sq)) : 0;
      return Math.hypot(x-a.x-t*dx,z-a.z-t*dz) > radius+half+.4;
    });
  }
  // Prefer the far side of each stop from the normal exploration camera.
  function place(feature, anchor, radius, distance, phase, build) {
    if (!anchor) return;
    for (const ring of [distance,distance+2.7,distance+5.4]) {
      for (const step of [0,1,-1,2,-2,3,-3,4]) {
        const angle=phase+step*Math.PI/4, x=anchor.x+ring*Math.cos(angle), z=anchor.z+ring*Math.sin(angle);
        if (!clear(x,z,radius)) continue;
        const surface=world.sampleSurface(x,z);
        if (!surface) continue;
        const pieces=[];
        function part(shape,color,px,py,pz,sx,sy,sz,yaw=0,tilt=0,pitch=0) {
          const g=shape.toNonIndexed();
          g.deleteAttribute('uv');
          matrix.position.set(px,py,pz);
          matrix.rotation.set(pitch,yaw,tilt);
          matrix.scale.set(sx,sy,sz);
          matrix.updateMatrix();
          g.applyMatrix4(matrix.matrix);
          tint.setHex(color);
          const colors=new Float32Array(g.attributes.position.count*3);
          for (let i=0;i<colors.length;i+=3) tint.toArray(colors,i);
          g.setAttribute('color',new THREE.BufferAttribute(colors,3));
          pieces.push(g);
        }
        build(part);
        const geom=mergeGeometries(pieces);
        pieces.forEach(g=>g.dispose());
        const mesh=new THREE.Mesh(geom,paint);
        mesh.name=r.id+'-'+feature;
        mesh.position.set(x,surface.height,z);
        mesh.rotation.y=.35*Math.sin(x*.73+z);
        mesh.castShadow=true;
        mesh.receiveShadow=true;
        scene.add(mesh);
        world.addObstacle(x,z,radius*.82);
        occupied.push({x,z,radius});
        occluders.push(mesh);
        return mesh;
      }
    }
  }

  const umber=0x844933, rust=0xc0784f, buff=0xe2b984, bone=0xf2d6a4;
  const wood=0x795642, flax=0xf5cc7b, red=0xc54d3e;
  const shale=0x34425e, ledge=0x596885, mint=0x80edd8, glass=0x58aeba, violet=0x928bc5;
  function mesa(p,level) {
    const h=.8+level*.24;
    p(rock,umber,0,.38,0,1.86,.80,1.32,.22);
    p(rock,rust,-.10,.90,.04,1.66,.33,1.14,.23);
    p(rock,buff,-.14,1.13,.02,1.56,.13,1.03,.24);
    p(rock,rust,-.19,1.20+h/2,-.02,1.33,h,.91,.27);
    p(rock,bone,-.25,1.25+h,-.04,1.26,.13,.88,.27);
    p(rock,umber,1.35,.22,.75,.63,.48,.52,1.1);
  }
  function windsock(p) {
    p(rock,buff,0,.18,0,.71,.41,.63);
    p(tube,wood,0,1.05,0,.14,1.84,.14);
    p(beam,flax,.52,1.83,0,1.15,.23,.09,0,-.10);
    p(beam,red,.53,1.83,0,.28,.25,.10,0,-.10);
    p(beam,red,1.18,1.66,.04,.43,.12,.08,.12,-.34);
  }
  function lookout(p) {
    for(const x of [-.94,.94]) for(const z of [-.55,.55]) p(beam,wood,x,.36,z,.16,.72,.16);
    for(let j=-3;j<=3;j++) p(beam,buff,j*.33,.76,0,.31,.15,1.43);
    for(const x of [-1,1]) p(beam,wood,x,1.05,-.64,.13,.7,.13);
    p(beam,wood,0,1.31,-.64,2.10,.12,.13);
    p(tube,wood,-.38,1.22,.04,.15,.81,.15);
    p(tube,flax,-.38,1.68,.08,.32,.78,.32,-.66,0,1.12);
    p(rock,umber,.80,.16,.91,.55,.35,.42);
  }
  function strata(p,level) {
    const h=1.3+level*.27;
    p(rock,shale,0,.39,0,1.86,.83,1.28,.52);
    p(rock,ledge,-.18,.91,-.10,1.43,.32,.98,.56);
    p(rock,glass,-.22,1.13,-.09,1.18,.12,.79,.54);
    p(gem,mint,.05,1.16,-.1,.86,h,.78,.33,.14);
    p(gem,glass,.83,.55,.34,.64,h*.76,.58,.68,-.25);
    p(gem,violet,-.94,.43,.28,.49,h*.61,.39,.04,.32);
  }
  function bore(p) {
    p(rock,shale,0,.17,0,1.4,.38,1.04);
    p(beam,ledge,0,.45,0,1.87,.31,1.31);
    for(const x of [-.70,.70]) p(beam,glass,x,.97,-.27,.13,1.05,.13);
    p(beam,ledge,0,1.53,-.27,1.55,.19,.29);
    p(tube,bone,0,1.12,-.27,.19,.71,.19);
    p(gem,mint,0,.67,-.26,.32,.30,.32);
    p(beam,slateMetal,.55,.78,.44,.43,.34,.35,0,0,-.24);
    p(beam,mint,.55,.94,.45,.32,.05,.25,0,0,-.24);
  }
  const slateMetal=0x758a9a;
  function coreRack(p) {
    p(beam,shale,0,.29,0,1.85,.57,.78);
    for(let i=0;i<5;i++) {
      p(tube,i%2?glass:violet,-.70+i*.35,.68,0,.21,.64,.21);
      p(tube,mint,-.70+i*.35,1.02,0,.20,.05,.20);
    }
    p(beam,ledge,0,.80,-.32,1.86,.12,.12);
    p(rock,ledge,.98,.13,.28,.35,.28,.40);
  }

  function layeredWall(p) {
    p(rock,0x6d3b2c,0,.52,0,2.33,1.15,1.53,.36);
    p(rock,0xa9593d,-.08,1.34,.02,2.04,.68,1.44,.36);
    p(rock,0xe7b578,-.07,1.76,-.12,1.90,.16,1.31,.36);
    p(rock,0xbd7250,-.23,2.12,-.12,1.73,.56,1.18,.38);
    p(rock,0xf0bf84,-.23,2.43,-.13,1.55,.14,1.07,.40);
    p(rock,0x89503b,-.48,2.74,-.18,1.42,.48,.90,.42);
    p(rock,0x704433,1.46,.36,.52,.86,.73,.63,.59);
    p(rock,0xc78b65,-1.45,.26,.58,.57,.50,.55,.23);
  }
  function crystalShoulder(p) {
    p(rock,shale,0,.39,0,1.79,.90,1.12);
    p(rock,ledge,0,.86,0,1.51,.20,.98);
    p(gem,mint,-.21,1.67,-.23,.57,2.41,.60,.29,-.05);
    p(gem,glass,.53,.88,.09,.52,1.50,.49,.67,-.23);
    p(gem,violet,-.83,.83,.30,.44,1.34,.50,.25,.25);
  }
  function meadowFringe(p) {
    p(rock,0x647041,0,.28,0,1.96,.57,1.33,.3);
    p(rock,0x8e9754,-.17,.63,-.06,1.63,.28,1.12,.3);
    for (const [x,z,h] of [[-.9,0,1.4],[-.48,-.2,1.1],[.1,.36,.85],[.47,-.25,1.55],[.94,.18,1.22]]) {
      p(beam,0x67733a,x,.6,z,.15,1.12,.13,0,x*.25);
      p(rock,0xc4a457,x,h,z,.20,.44,.22,.24,x*.25);
    }
  }
  function caveFlank(p) {
    p(rock,0x4d414f,0,.88,0,1.72,1.86,1.31,.35);
    p(rock,0x776778,-.38,2.21,-.12,1.15,.92,.83,.26);
    p(rock,0xaf8c77,-.45,2.66,-.18,.90,.15,.73,.20);
    p(rock,0x352f47,.65,.54,.40,.74,1.0,.68,.57);
  }
  if (canyon) {
    for (const passage of passages) {
      const anchor = passage.arrival;
      const flank = Math.atan2(passage.z-anchor.z, passage.x-anchor.x) + Math.PI/2;
      const identity = passage.to === 'prism-depths' ? ['crystal-flank', crystalShoulder]
        : passage.to === 'sun-grassland' ? ['meadow-fringe', meadowFringe]
        : passage.to === 'cave' ? ['cave-flank', caveFlank] : ['stratified-wall', layeredWall];
      place(identity[0],anchor,2.15,4.5,flank,identity[1]);
      place('stratified-wall',anchor,2.55,5.7,flank+Math.PI,layeredWall);
    }
    for (const [index, path] of r.passageTrails.entries()) {
      const middle = Math.max(1, Math.floor(path.points.length / 2));
      const a = path.points[middle-1], b = path.points[middle];
      if (Math.hypot(b.x-a.x,b.z-a.z)<8) continue;
      const stop = { x:(a.x+b.x)/2, z:(a.z+b.z)/2 };
      const side = Math.atan2(b.z-a.z,b.x-a.x) + (index%2 ? 1 : -1)*Math.PI/2;
      place('route-wall',stop,2.50,4.5,side,layeredWall);
      place('route-shoulder',stop,1.80,4.4,side+Math.PI,p=>mesa(p,index%3));
    }
    for (const [i, landmark] of landmarks.entries()) {
      place('stratified-wall',landmark,2.55,6.4,-1.85-i*.21,layeredWall);
    }
  }

  const stops=[r.spawn,...landmarks,...passages];
  stops.forEach((stop,i) => {
    const phase=-2.36 + .41*(i%3), which=i%3;
    place(canyon?'wind-carved-mesa':'prism-shelf',stop,2.4,6.8,phase,p=>
      canyon ? mesa(p,i%4) : strata(p,i%4));
    if (canyon && which===2) place('survey-lookout',stop,1.56,5.3,phase+1.48,lookout);
    else if (!canyon && which===1) place('core-sampling-rig',stop,1.62,5.0,phase+1.48,bore);
    else if (!canyon) place('core-library',stop,1.46,4.8,phase+1.48,coreRack);
    else place('wind-signal',stop,1.58,5.0,phase+1.48,windsock);
  });
  if (r.specialRoute) {
    const end = r.specialRoute.destination;
    for (const angle of [-2.3,-.55,1.2]) place('sanctuary-crystal',end,2.3,6.1,angle,p=>strata(p,4));
  }

  // Small guides lead from one stop to the next. Keep them outside the path,
  // bank them onto the sampled ground, and share one emissive draw call.
  const lights=new THREE.MeshBasicMaterial({color:canyon?0xffce79:0x90f0d9});
  for(const {a,dx,dz,sq,half} of segments) {
    const length=Math.sqrt(sq);
    if(length<6) continue;
    const count=Math.floor(length/5);
    if (canyon && length >= 9) {
      for (const side of [-1,1]) for (let offset=2.9; offset<length-2; offset+=3.4) {
        const t=offset/length, width=half+1.12;
        const x=a.x+t*dx-side*dz/length*width, z=a.z+t*dz+side*dx/length*width;
        if (!clear(x,z,.55) || shoulders.some(rock=>Math.hypot(x-rock.x,z-rock.z)<1.9)) continue;
        const surface=world.sampleSurface(x,z);
        if (surface) shoulders.push({x,z,y:surface.height,angle:Math.atan2(dz,dx),side});
      }
    }
    for(let j=0;j<count;j++) {
      const t=(j+.5)/count, sign=j%2===0?1:-1, side=half+.89;
      const x=a.x+t*dx-sign*dz/length*side, z=a.z+t*dz+sign*dx/length*side;
      if (!clear(x,z,.20)) continue;
      const surface=world.sampleSurface(x,z);
      if(surface) beacons.push([x,surface.height+.09,z,Math.atan2(dx,dz)]);
    }
  }
  if(beacons.length) {
    const mesh=new THREE.InstancedMesh(beam.clone(),lights,beacons.length);
    mesh.name=canyon?'echo-canyon-waystones':'prism-depths-guide-lights';
    beacons.forEach(([x,y,z,yaw],index)=>{
      matrix.position.set(x,y,z);
      matrix.rotation.set(0,yaw,0);
      matrix.scale.set(.14,.15,.34);
      matrix.updateMatrix(); mesh.setMatrixAt(index,matrix.matrix);
    });
    mesh.instanceMatrix.needsUpdate=true;
    mesh.computeBoundingSphere();
    scene.add(mesh);
  }
  if (shoulders.length) {
    const curb = new THREE.InstancedMesh(rock.clone(), new THREE.MeshStandardMaterial({roughness:.92}), shoulders.length);
    curb.name='echo-canyon-path-shoulders';
    shoulders.forEach(({x,z,y,angle,side},i) => {
      const height = i%3 === 0 ? .43 : .24;
      matrix.position.set(x,y + height*.31,z);
      matrix.rotation.set(0,-angle + side*.21,0);
      matrix.scale.set(i%3 === 0 ? 1.06 : .76,height,.51);
      matrix.updateMatrix(); curb.setMatrixAt(i,matrix.matrix);
      curb.setColorAt(i,tint.setHex(i%3 === 0 ? 0xb27752 : 0x9a5c3d));
    });
    curb.instanceMatrix.needsUpdate=true; curb.computeBoundingSphere();
    curb.receiveShadow=true; scene.add(curb);
  }
  for(const shape of [rock,beam,tube,gem]) shape.dispose();
  return {occluders, update(time,reducedMotion) {
    if (!canyon && beacons.length) lights.color.setHex(0x90f0d9).multiplyScalar(reducedMotion ? .94 : .94+.06*Math.sin(time*1.7));
  }};
}
